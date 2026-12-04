import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { syntheticAquarium, syntheticScenarios } from './syntheticAquarium';
import type { SyntheticScenario } from './syntheticAquarium';

export function SyntheticAquariumLab() {
  const [scenario, setScenario] = useState<SyntheticScenario>('baseline');
  const [percentage, setPercentage] = useState(25);
  const [source, setSource] = useState(5);
  const { readings, recommendation, preview } = syntheticAquarium(scenario, percentage, source);
  const states = { all_clear: 'No rule triggered', needs_attention: 'Needs attention', more_information_needed: 'More information needed' };
  return <View style={styles.shell}>
    <Text style={styles.eyebrow}>SYNTHETIC DECISION LAB · LOCAL RULES</Text>
    <Text accessibilityRole="header" style={styles.title}>Change the evidence. See the decision.</Text>
    <Text style={styles.body}>Explore the actual VELYQUA rule engine on a fictional freshwater tank. No account, model call or sensor required. This is not a real tank assessment or a safety guarantee.</Text>
    <Text style={styles.label}>Select the teaching scenario</Text>
    <View style={styles.row}>{syntheticScenarios.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: scenario === item.id }} onPress={() => setScenario(item.id)} style={[styles.button, scenario === item.id && styles.active]}><Text style={styles.buttonText}>{item.label}</Text></Pressable>)}</View>
    <View style={styles.panel}>
      <Text style={styles.label}>Fictional readings (mg/L)</Text>
      {(['ammonia','nitrite','nitrate'] as const).map(parameter => { const reading = readings.find(item => item.parameter === parameter); return <Text key={parameter} style={styles.body}>{parameter}: {reading?.value ?? 'not available'}{parameter === 'nitrite' && scenario === 'stale' ? ' · stale' : ''}</Text>; })}
      <Text accessibilityLiveRegion="polite" style={styles.title}>{states[recommendation.state]}</Text>
      <Text style={styles.body}>{recommendation.reason}</Text>
      <Text style={styles.body}>Rule confidence: {recommendation.confidence} (synthetic inputs only)</Text>
    </View>
    <Text style={styles.label}>Hypothetical replacement-water nitrate (mg/L)</Text>
    <View style={styles.row}>{[0,5,30,60].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: source === value }} onPress={() => setSource(value)} style={[styles.button, source === value && styles.active]}><Text style={styles.buttonText}>{value}</Text></Pressable>)}</View>
    <Text style={styles.label}>Hypothetical water replacement (not a recommendation)</Text>
    <View style={styles.row}>{[0,10,25,50].map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: percentage === value }} onPress={() => setPercentage(value)} style={[styles.button, percentage === value && styles.active]}><Text style={styles.buttonText}>{value}%</Text></Pressable>)}</View>
    {preview && <View style={styles.panel}><Text style={styles.label}>No-change baseline → arithmetic estimate</Text><Text accessibilityLiveRegion="polite" style={styles.title}>{preview.currentNitrate} → {preview.estimatedNitrate} mg/L</Text><Text style={styles.body}>{preview.limitation} This estimate does not resolve ammonia or nitrite risk, and is not a care instruction.</Text></View>}
    <Text style={styles.body}>Fictional scenarios are never written to real tank records. No diagnosis, welfare outcome, live telemetry or equipment control is implied.</Text>
  </View>;
}
const styles = StyleSheet.create({
  shell: { marginTop: 16, borderWidth: 1, borderColor: '#375263', borderRadius: 14, padding: 16, backgroundColor: '#041523' },
  eyebrow: { color: '#4AF0E3', fontSize: 13, fontWeight: '800' },
  title: { color: '#F5FFFF', fontSize: 20, fontWeight: '800', marginTop: 8 },
  body: { color: '#B9D1DB', fontSize: 14, lineHeight: 21, marginTop: 8 },
  label: { color: '#8FE8E1', fontSize: 14, fontWeight: '800', marginTop: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  button: { borderWidth: 1, borderColor: '#375263', borderRadius: 8, backgroundColor: '#0B2748', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  active: { borderColor: '#4AF0E3', backgroundColor: '#123B47' },
  buttonText: { color: '#F5FFFF', fontWeight: '700', fontSize: 14 },
  panel: { marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: '#062A4E' }
});
