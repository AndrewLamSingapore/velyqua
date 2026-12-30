import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { Session } from '@supabase/supabase-js';
import { AccountSheet } from './src/auth/AccountSheet';
import { AuthScreen } from './src/auth/AuthScreen';
import { CloudSetupScreen } from './src/auth/CloudSetupScreen';
import { createSessionFromUrl } from './src/auth/deepLink';
import { RecoverySheet } from './src/auth/RecoverySheet';
import { cloudConfiguration, requireSupabase, supabase, updateRecoveryPassword } from './src/cloud/supabase';
import { Button } from './src/components';
import { Activity, Reading, Tank, WaterParameter, SampleSource, sampleSourceLabel } from './src/domain/types';
import {
  LocalTankRecord,
  markTankChanged
} from './src/storage/tankStore';
import {
  loadTankRecordSqlite,
  markTankSyncFailureSqlite,
  saveTankRecordSqlite
} from './src/storage/sqliteTankStore';
import { mergeTankSnapshots } from './src/sync/merge';
import { syncTankRecordWithRetry } from './src/sync/tankSync';
import { changedSince, createCommitQueue } from './src/sync/commitQueue';
import { colors } from './src/theme';
import { ProductDashboard } from './src/product/Dashboard';
import { profileLabels } from './src/product/tankDisplay';
import { updateTankDetails } from './src/domain/tankSetup';
import { registerPwa } from './src/pwa';

type SyncState = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

const waterParameters: WaterParameter[] = [
  'temperature', 'ph', 'ammonia', 'nitrite', 'nitrate', 'gh', 'kh', 'tds',
  'conductivity', 'dissolved_oxygen', 'phosphate', 'iron', 'potassium'
];
const parameterUnits: Record<WaterParameter, Reading['unit']> = {
  temperature: '°C',
  ph: 'pH',
  ammonia: 'mg/L',
  nitrite: 'mg/L',
  nitrate: 'mg/L',
  gh: 'dGH',
  kh: 'dKH',
  tds: 'ppm',
  conductivity: 'µS/cm',
  dissolved_oxygen: 'mg/L',
  phosphate: 'mg/L',
  iron: 'mg/L',
  potassium: 'mg/L'
};
const parameterLimits: Record<WaterParameter, [number, number]> = {
  temperature: [0, 45],
  ph: [0, 14],
  ammonia: [0, 1000],
  nitrite: [0, 1000],
  nitrate: [0, 1000],
  gh: [0, 100],
  kh: [0, 100],
  tds: [0, 5000],
  conductivity: [0, 10000],
  dissolved_oxygen: [0, 30],
  phosphate: [0, 100],
  iron: [0, 100],
  potassium: [0, 1000]
};
const activityTypes: Activity['type'][] = [
  'observation', 'water_change', 'feeding', 'maintenance', 'dosing', 'filter_service',
  'cleaning', 'plant_care', 'breathing_observation', 'fish_missing', 'body_condition', 'livestock_loss', 'livestock_observation', 'breeding_observation', 'equipment_service', 'treatment'
];
const syncLabels: Record<SyncState, string> = {
  local: 'Saved locally · waiting to sync',
  syncing: 'Synchronising…',
  synced: 'Saved on phone + cloud',
  offline: 'Offline · safe on this phone',
  error: 'Saved locally · sync needs attention'
};

const makeId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
const publicAccessMode = Platform.OS === 'web' && process.env.EXPO_PUBLIC_PUBLIC_ACCESS_MODE !== 'false';
const publicAccountId = 'public-device-guest';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [recoveryOwner, setRecoveryOwner] = useState<string | null>(null);
  const currentSession = useRef<Session | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') registerPwa();
    if (publicAccessMode) {
      setBooting(false);
      return;
    }
    const authClient = supabase;
    if (!authClient) {
      setBooting(false);
      return;
    }
    let active = true;
    let receivedAuthEvent = false;
    const { data } = authClient.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      receivedAuthEvent = true;
      currentSession.current = nextSession;
      setSession(nextSession);
      setRecoveryOwner(owner => event === 'PASSWORD_RECOVERY'
        ? nextSession?.user.id ?? null
        : owner === nextSession?.user.id ? owner : null);
      setBooting(false);
    });
    void authClient.auth.getSession().then(({ data: initial }) => {
      if (!active || receivedAuthEvent) return;
      currentSession.current = initial.session;
      setSession(initial.session);
      setBooting(false);
    }).catch(() => { if (active && !receivedAuthEvent) setBooting(false); });
    const handleUrl = (url: string) => {
      if (!active) return;
      void createSessionFromUrl(authClient, url)
        .then(result => {
          if (active && result.kind === 'recovery'
              && currentSession.current?.user.id === result.session.user.id
              && currentSession.current.access_token === result.session.access_token) {
            setRecoveryOwner(result.session.user.id);
          }
        })
        .catch(() => { if (active) Alert.alert('Secure link could not be opened', 'Please request a new link.'); });
    };
    void Linking.getInitialURL().then((url) => { if (url) handleUrl(url); });
    const linkSubscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => {
      active = false;
      currentSession.current = null;
      data.subscription.unsubscribe();
      linkSubscription.remove();
    };
  }, []);

  if (publicAccessMode) return <TankApp publicAccess />;
  if (!cloudConfiguration.ready) return <CloudSetupScreen missing={cloudConfiguration.missing} />;
  if (booting) return <Loading label="Opening your private tank…" />;
  if (!session) return <AuthScreen client={requireSupabase()} />;
  return <><TankApp key={session.user.id} session={session} />{recoveryOwner === session.user.id && <RecoverySheet key={session.user.id} onUpdate={password => updateRecoveryPassword(requireSupabase(), session, password, () => currentSession.current?.user.id === session.user.id && currentSession.current.access_token === session.access_token)} onDone={() => { if (currentSession.current?.user.id === session.user.id && currentSession.current.access_token === session.access_token) setRecoveryOwner(owner => owner === session.user.id ? null : owner); }} />}</>;
}

function TankApp({ session, publicAccess = false }: { session?: Session; publicAccess?: boolean }) {
  const client = publicAccess ? null : requireSupabase();
  const accountId = publicAccess ? publicAccountId : session!.user.id;
  const [record, setRecord] = useState<LocalTankRecord | null>(null);
  const [quick, setQuick] = useState(false);
  const [account, setAccount] = useState(false);
  const [editingTank, setEditingTank] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string>();
  const [loadError, setLoadError] = useState<string>();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const recordRef = useRef<LocalTankRecord | null>(null);
  const syncingRef = useRef(false);
  const resyncRef = useRef(false);
  const activeRef = useRef(false);

  useLayoutEffect(() => {
    activeRef.current = true;
    return () => { activeRef.current = false; resyncRef.current = false; };
  }, []);
  const commitQueue = useRef(createCommitQueue()).current;
  // recordRef is updated only at load or after a successful durable commit.

  const sync = useCallback(async () => {
    if (!activeRef.current) return;
    if (publicAccess || !client) {
      setSyncState('local');
      return;
    }
    if (syncingRef.current) {
      resyncRef.current = true;
      return;
    }
    if (!recordRef.current) return;
    const startedWith = recordRef.current;
    syncingRef.current = true;
    setSyncState('syncing');
    setSyncError(undefined);
    try {
      const network = await NetInfo.fetch();
      if (!activeRef.current) return;
      if (!network.isConnected || network.isInternetReachable === false) {
        setSyncState('offline');
        return;
      }
      const outcome = await syncTankRecordWithRetry(client, accountId, startedWith, () => activeRef.current);
      if (!activeRef.current) return;
      await commitQueue.run(async () => {
        if (!activeRef.current) return false;
        const current = recordRef.current;
        if (!current) throw new Error('Tank history is unavailable. Sync stopped.');
        const changedWhileSyncing = changedSince(startedWith, current);
        const next: LocalTankRecord = changedWhileSyncing
          ? {
              ...current,
              tank: mergeTankSnapshots(current.tank, outcome.record.tank),
              lastCloudRevision: outcome.record.lastCloudRevision,
              lastSyncedAt: outcome.record.lastSyncedAt,
              pending: true
            }
          : outcome.record;
        await saveTankRecordSqlite(accountId, next, {
          enqueue: next.pending,
          clearOutbox: !next.pending
        });
        if (!activeRef.current) return false;
        recordRef.current = next;
        setRecord(next);
        if (changedWhileSyncing) resyncRef.current = true;
        setSyncState(changedWhileSyncing ? 'local' : 'synced');
        return true;
      });
    } catch (error) {
      if (!activeRef.current) return;
      const message = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message
        : 'Unknown synchronisation error';
      setSyncError(message);
      setSyncState('error');
      try {
        await markTankSyncFailureSqlite(accountId, message);
      } catch {
        // Preserve the original visible sync failure; a secondary diagnostic write cannot replace it.
      }
    } finally {
      syncingRef.current = false;
      if (activeRef.current && resyncRef.current) {
        resyncRef.current = false;
        setTimeout(() => { void syncRef.current(); }, 0);
      }
    }
  }, [accountId, client, commitQueue, publicAccess]);
  const syncRef = useRef(sync);
  useLayoutEffect(() => { syncRef.current = sync; }, [sync]);

  useEffect(() => {
    let cancelled = false;
    loadTankRecordSqlite(accountId).then((loaded) => {
      if (cancelled || !activeRef.current) return;
      recordRef.current = loaded;
      setRecord(loaded);
      setLoadError(undefined);
      setSyncState(publicAccess ? 'local' : loaded.pending ? 'local' : 'synced');
      if (!publicAccess) setTimeout(() => { void syncRef.current(); }, 0);
    }).catch(() => {
      if (!cancelled && activeRef.current) {
        setLoadError('The local record could not be opened safely.');
      }
    });
    return () => { cancelled = true; };
  }, [accountId, publicAccess, loadAttempt]);

  useEffect(() => {
    if (publicAccess || !client) return;
    const networkSubscription = NetInfo.addEventListener((state) => {
      if (!activeRef.current) return;
      if (state.isConnected && state.isInternetReachable !== false) void syncRef.current();
      else setSyncState('offline');
    });
    const appSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncRef.current();
    });
    const channel = client
      .channel(`tank-documents:${accountId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'tank_documents',
        filter: `user_id=eq.${accountId}`
      }, () => { void syncRef.current(); })
      .subscribe();
    return () => {
      networkSubscription();
      appSubscription.remove();
      void client.removeChannel(channel);
    };
  }, [client, publicAccess, accountId]);

  const resolvingMissing = useRef(false);
  const updateTank = async (apply: (current: Tank) => Tank) => {
    const committed = await commitQueue.run(async () => {
      if (!activeRef.current || !recordRef.current) throw new Error('Tank history is unavailable. Update not saved.');
      const current = recordRef.current;
      const tank = apply(current.tank);
      if (tank === current.tank) return false;
      if (tank.id !== current.tank.id) throw new Error('Tank identity changed. Update not saved.');
      const next = markTankChanged(current, tank);
      await saveTankRecordSqlite(accountId, next, { enqueue: !publicAccess });
      if (!activeRef.current) return false;
      recordRef.current = next;
      setRecord(next);
      setSyncState('local');
      return true;
    });
    if (committed && !publicAccess && activeRef.current) void syncRef.current();
  };

  const resolveMissing = async (id: string, outcome: 'fish_found' | 'livestock_loss' | 'breathing_resolved') => {
    if (resolvingMissing.current) return;
    resolvingMissing.current = true;
    try {
      await updateTank(current => {
        const reported = current.activities.find(item => item.type === (outcome === 'breathing_resolved' ? 'breathing_observation' : 'fish_missing') && item.id === id);
        if (!reported || current.activities.some(item => item.id === 'resolution-' + id)) return current;
        const now = new Date().toISOString();
        const event: Activity = { id: 'resolution-' + id, type: outcome, relatedRecordId: id,
          ...(reported.breathing ? { breathing: { ...reported.breathing, active: false } } : {}),
          missingFishName: reported.missingFishName, occurredAt: now, updatedAt: now,
          note: outcome === 'breathing_resolved' ? 'Keeper marked the behavior resolved' : outcome === 'fish_found' ? 'Reported missing fish found' : 'Loss confirmed by keeper' };
        return { ...current, activities: [event, ...current.activities] };
      });
    } catch (error) {
      if (activeRef.current) Alert.alert('Update was not saved', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      resolvingMissing.current = false;
    }
  };

  if (loadError) {
    return <SafeAreaView style={styles.loading}>
      <Text accessibilityRole="header" style={styles.loadingText}>Tank history needs recovery</Text>
      <Text accessibilityRole="alert" style={styles.loadError}>{loadError}</Text>
      <Text style={styles.loadError}>Retry opening the existing record. Do not clear app or browser data or reinstall before recovery review.</Text>
      <Button label="Retry opening history" onPress={() => {
        setLoadError(undefined);
        setLoadAttempt(attempt => attempt + 1);
      }} />
    </SafeAreaView>;
  }
  if (!record) return <Loading label="Preparing your aquarium history…" />;
  const tank = record.tank;
  // Resolve any existing cloud record before allowing the untouched local
  // starter to become an editable customer record.
  if (!publicAccess && record.starter && record.lastCloudRevision === undefined) {
    return <SafeAreaView style={styles.loading}>
      <Text style={styles.loadingText}>Checking for your existing aquarium records…</Text>
      <Text style={styles.loadError}>{syncState === 'offline' ? 'Connect to the internet before setting up this account.' : syncError ?? 'Your local history will be preserved.'}</Text>
      <Button label="Retry synchronisation" onPress={sync} disabled={syncState === 'syncing'} />
      <Button label="Sign out" secondary onPress={async () => { try { const { error } = await client!.auth.signOut(); if (error) throw error; } catch { Alert.alert('Could not sign out', 'Please try again.'); } }} />
    </SafeAreaView>;
  }
  const visibleSyncLabel = publicAccess ? 'Guest mode · saved on this device' : syncLabels[syncState];
  const statusLabel = syncError ? `${visibleSyncLabel} · ${syncError}` : visibleSyncLabel;

  return <SafeAreaView style={styles.safe}>
    <StatusBar style="dark" />
    <ProductDashboard onEditTank={() => setEditingTank(true)} onResolveMissing={resolveMissing} tank={tank} syncLabel={statusLabel} publicAccess={publicAccess} onQuickUpdate={() => setQuick(true)} onAccount={() => { if (!publicAccess) setAccount(true); }} />
    {editingTank && <TankDetailsSheet tank={tank} onClose={() => setEditingTank(false)} onSave={async (name, profile, volume) => {
      await updateTank(current => updateTankDetails(current, name, profile, volume));
    }} />}
    {quick && <QuickUpdate onClose={() => setQuick(false)} onSave={updateTank} />}
    {account && client && session && <AccountSheet client={client} session={session} syncLabel={statusLabel} onClose={() => setAccount(false)} onSync={sync} />}
  </SafeAreaView>;
}

function Loading({ label }: { label: string }) {
  return <SafeAreaView style={styles.loading}><ActivityIndicator color={colors.teal} /><Text style={styles.loadingText}>{label}</Text></SafeAreaView>;
}

function TankDetailsSheet({ tank, onClose, onSave }: {
  tank: Tank; onClose: () => void;
  onSave: (name: string, profile: Tank['profile'], volume: string) => Promise<void>;
}) {
  const [name, setName] = useState(tank.name);
  const [profile, setProfile] = useState(tank.profile);
  const [volume, setVolume] = useState(tank.volumeLitres === null ? '' : String(tank.volumeLitres));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await onSave(name, profile, volume);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save aquarium details.');
    } finally { setBusy(false); }
  };
  return <View style={styles.overlay}><View style={styles.sheet}>
    <ScrollView keyboardShouldPersistTaps="handled">
      <Text style={styles.cardTitle}>Aquarium details</Text>
      <Text>Aquarium name</Text>
      <TextInput accessibilityLabel="Aquarium name" value={name} onChangeText={setName} maxLength={100} style={styles.input} />
      <Text>Aquarium profile</Text>
      <View style={styles.choiceRow}>{(Object.keys(profileLabels) as Tank['profile'][]).map(item =>
        <Pressable key={item} accessibilityRole="radio" accessibilityState={{checked: profile === item}} onPress={() => setProfile(item)} style={[styles.choice, profile === item && styles.choiceActive]}>
          <Text style={profile === item ? styles.choiceActiveText : styles.choiceText}>{profileLabels[item]}</Text>
        </Pressable>)}</View>
      <Text>Water volume in litres (optional)</Text>
      <Text>Leave blank if unknown. A changed value is treated as an estimated working volume.</Text>
      <TextInput accessibilityLabel="Water volume in litres" value={volume} onChangeText={setVolume} keyboardType="decimal-pad" style={styles.input} />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
      <Button label={busy ? 'Saving…' : 'Save aquarium details'} disabled={busy} onPress={submit} />
      <Button label="Cancel" secondary disabled={busy} onPress={onClose} />
    </ScrollView>
  </View></View>;
}

function QuickUpdate({ onClose, onSave }: { onClose: () => void; onSave: (apply: (tank: Tank) => Tank) => Promise<void> }) {
  const [mode, setMode] = useState<'water' | 'activity'>('water');
  const [parameter, setParameter] = useState<WaterParameter>('nitrate');
  const today = new Date();
  const localDate = (date: Date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const [lossDate, setLossDate] = useState(() => localDate(today));
  const [behavior, setBehavior] = useState<'gasping' | 'abnormal breathing'>('gasping');
  const [ongoing, setOngoing] = useState(true);
  const [subject, setSubject] = useState('');
  const [condition, setCondition] = useState<NonNullable<Activity['bodyCondition']>['status']>('stable');
  const [dateError, setDateError] = useState('');
  const [activityType, setActivityType] = useState<Activity['type']>('observation');
  const [sampleSource, setSampleSource] = useState<SampleSource>('tank');
  const [uncertain, setUncertain] = useState(false);
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [percentage, setPercentage] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const now = new Date().toISOString();
      if (mode === 'water' && (parameter === 'nitrite' || parameter === 'ammonia') && uncertain) {
        const activity: Activity = { id: makeId('activity'), type: parameter === 'nitrite' ? 'uncertain_nitrite' : 'uncertain_ammonia', sampleSource, occurredAt: now, updatedAt: now, note: `Uncertain ${parameter} test` };
        await onSave(tank => ({ ...tank, activities: [activity, ...tank.activities] }));
      } else if (mode === 'water') {
        const number = Number(value);
        const [minimum, maximum] = parameterLimits[parameter];
        if (!Number.isFinite(number) || value.trim() === '' || number < minimum || number > maximum) {
          Alert.alert('Add a valid result', `Enter the ${parameter} value shown by your test.`);
          return;
        }
        const reading: Reading = { sampleSource, id: makeId('reading'), parameter, value: number, unit: parameterUnits[parameter], observedAt: now, updatedAt: now, method: 'manual entry' };
        await onSave(tank => ({ ...tank, readings: [reading, ...tank.readings] }));
      } else {
        const waterChangePercentage = activityType === 'water_change' && percentage.trim() !== '' ? Number(percentage) : undefined;
        if (waterChangePercentage !== undefined && (!Number.isFinite(waterChangePercentage) || waterChangePercentage <= 0 || waterChangePercentage > 100)) {
          Alert.alert('Add a valid percentage', 'Use a number above 0 and no more than 100.');
          return;
        }
        const dated = activityType === 'fish_missing' || activityType === 'livestock_loss' || activityType === 'body_condition';
        if ((activityType === 'breathing_observation' || activityType === 'fish_missing' || activityType === 'body_condition') && !subject.trim()) {
          setDateError('Enter the fish or group identifier.');
          return;
        }
        const lossDay = new Date(lossDate + 'T12:00:00');
        if (dated && (localDate(lossDay) !== lossDate || lossDate > localDate(new Date()))) {
          setDateError('Enter a valid observation date through today (YYYY-MM-DD).');
          return;
        }
        const activity: Activity = {
          id: makeId('activity'),
          type: activityType,
          ...(activityType === 'breathing_observation' ? { breathing: { subject: subject.trim(), behavior, active: ongoing } } : {}),
          ...(activityType === 'fish_missing' ? { missingFishName: subject.trim() } : {}),
          ...(activityType === 'body_condition' ? { bodyCondition: { subject: subject.trim(), status: condition, date: lossDate } } : {}),
          occurredAt: dated && lossDate !== localDate(new Date()) ? lossDay.toISOString() : now,
          updatedAt: now,
          note: note.trim() || `Owner logged ${activityType.replaceAll('_', ' ')}`,
          percentage: waterChangePercentage
        };
        await onSave(tank => ({ ...tank, activities: [activity, ...tank.activities] }));
      }
      onClose();
    } catch (error) {
      Alert.alert('Update was not saved', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return <View style={styles.overlay}><View style={styles.sheet}><View style={styles.sheetHead}><Text style={styles.cardTitle}>Quick Update</Text><Pressable onPress={onClose} accessibilityLabel="Close quick update"><Text style={styles.close}>×</Text></Pressable></View>
    <View style={styles.choiceRow}><Pressable onPress={() => setMode('water')} style={[styles.choice, mode === 'water' && styles.choiceActive]}><Text style={mode === 'water' ? styles.choiceActiveText : styles.choiceText}>Water test</Text></Pressable><Pressable onPress={() => setMode('activity')} style={[styles.choice, mode === 'activity' && styles.choiceActive]}><Text style={mode === 'activity' ? styles.choiceActiveText : styles.choiceText}>Care or note</Text></Pressable></View>
    {mode === 'water' ? <><Text>Sample source</Text><View style={styles.choiceRow}>{(['tank', 'tap'] as const).map(source => <Pressable key={source} accessibilityRole="radio" accessibilityLabel={sampleSourceLabel(source)} aria-checked={sampleSource === source} accessibilityState={{ checked: sampleSource === source }} onPress={() => setSampleSource(source)} style={[styles.choice, sampleSource === source && styles.choiceActive]}><Text style={sampleSource === source ? styles.choiceActiveText : styles.choiceText}>{sampleSourceLabel(source)}</Text></Pressable>)}</View><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.paramRow}>{waterParameters.map((item) => <Pressable key={item} onPress={() => { setParameter(item); setUncertain(false); }} style={[styles.param, parameter === item && styles.paramActive]}><Text style={parameter === item ? styles.paramActiveText : styles.choiceText}>{item.replaceAll('_', ' ')}</Text></Pressable>)}</ScrollView>{(parameter === 'nitrite' || parameter === 'ammonia') && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: uncertain }} onPress={() => setUncertain(!uncertain)} style={[styles.choice, uncertain && styles.choiceActive]}><Text style={uncertain ? styles.choiceActiveText : styles.choiceText}>I can’t tell</Text></Pressable>}{!uncertain && <TextInput accessibilityLabel="Water test value" value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={`Value in ${parameterUnits[parameter]}`} style={styles.input} />}</> : <><ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.paramRow}>{activityTypes.map((item) => <Pressable key={item} onPress={() => setActivityType(item)} style={[styles.param, activityType === item && styles.paramActive]}><Text style={activityType === item ? styles.paramActiveText : styles.choiceText}>{item.replaceAll('_', ' ')}</Text></Pressable>)}</ScrollView>{activityType === 'breathing_observation' && <><Text>Fish or group affected</Text><TextInput accessibilityLabel="Affected fish or group" value={subject} onChangeText={text => { setSubject(text); setDateError(''); }} style={styles.input} /><View style={styles.choiceRow}>{(['gasping', 'abnormal breathing'] as const).map(label => <Pressable key={label} accessibilityRole="radio" aria-checked={behavior === label} onPress={() => setBehavior(label)} style={styles.choice}><Text>{behavior === label ? '✓ ' : ''}{label}</Text></Pressable>)}</View><Pressable accessibilityRole="checkbox" aria-checked={ongoing} accessibilityLabel="Still happening" onPress={() => setOngoing(!ongoing)} style={styles.choice}><Text>{ongoing ? '✓ ' : ''}Still happening</Text></Pressable><Text>Observation time is recorded when saved.</Text>{dateError ? <Text>{dateError}</Text> : null}</>}{activityType === 'fish_missing' && <><Text>Fish identifier</Text><TextInput accessibilityLabel="Fish identifier" value={subject} onChangeText={setSubject} style={styles.input} /></>}{activityType === 'body_condition' && <><Text>Fish or group identifier</Text><TextInput accessibilityLabel="Fish or group identifier" value={subject} onChangeText={setSubject} style={styles.input} /><View style={styles.choiceRow}>{(['stable', 'improving', 'worsening'] as const).map(status => <Pressable key={status} accessibilityRole="radio" accessibilityState={{ checked: condition === status }} onPress={() => setCondition(status)} style={[styles.choice, condition === status && styles.choiceActive]}><Text style={condition === status ? styles.choiceActiveText : styles.choiceText}>{status}</Text></Pressable>)}</View></>}{(activityType === 'fish_missing' || activityType === 'livestock_loss' || activityType === 'body_condition') && <><Text>{activityType === 'livestock_loss' ? 'Loss date' : 'Observation date'} (YYYY-MM-DD)</Text><TextInput accessibilityLabel={activityType === 'livestock_loss' ? 'Loss date' : 'Observation date'} value={lossDate} onChangeText={text => { setLossDate(text); setDateError(''); }} style={styles.input} />{dateError ? <Text>{dateError}</Text> : null}</>}{activityType === 'water_change' && <TextInput accessibilityLabel="Water change percentage" value={percentage} onChangeText={setPercentage} keyboardType="decimal-pad" placeholder="Percentage changed (optional)" style={styles.input} />}<TextInput accessibilityLabel="Care or observation note" value={note} onChangeText={setNote} placeholder="What happened?" multiline style={[styles.input, styles.noteInput]} /></>}
    <Button label={busy ? 'Saving safely…' : 'Save update'} onPress={submit} disabled={busy} /><Button label="Cancel" onPress={onClose} secondary disabled={busy} />
  </View></View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cloud },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cloud },
  loadingText: { color: colors.muted, marginTop: 12 },
  loadError: { color: colors.coral, marginTop: 10, paddingHorizontal: 28, textAlign: 'center' },
  cardTitle: { fontSize: 20, fontWeight: '900', color: colors.navy },
  choiceRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginVertical: 14 },
  choice: { paddingHorizontal: 15, minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  choiceActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  choiceText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  choiceActiveText: { color: colors.white, fontWeight: '800' },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(8,31,45,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 30 },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { fontSize: 34, color: colors.muted },
  paramRow: { maxHeight: 52, marginVertical: 8 },
  param: { paddingHorizontal: 13, minHeight: 44, borderRadius: 12, justifyContent: 'center', marginRight: 7, backgroundColor: colors.cloud },
  paramActive: { backgroundColor: colors.navy },
  paramActiveText: { color: colors.white, fontSize: 16, fontWeight: '800' },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 14, minHeight: 54, padding: 14, fontSize: 17, color: colors.ink, marginTop: 12 },
  noteInput: { height: 96, textAlignVertical: 'top' }
});
