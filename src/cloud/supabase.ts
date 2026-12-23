import { AppState } from 'react-native';
import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import { setupURLPolyfill } from 'react-native-url-polyfill';
import { secureSessionStorage } from '../auth/secureSessionStorage';
import { recoverOwnerPassword } from '../auth/recoveryPassword';

setupURLPolyfill();

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const publishableKey = (
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY
)?.trim();

export const cloudConfiguration = {
  ready: Boolean(url && publishableKey),
  missing: [
    !url ? 'EXPO_PUBLIC_SUPABASE_URL' : null,
    !publishableKey ? 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY' : null
  ].filter((value): value is string => Boolean(value))
};

export const supabase: SupabaseClient | null = cloudConfiguration.ready
  ? createClient(url!, publishableKey!, {
      auth: {
        storage: secureSessionStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false
      }
    })
  : null;

if (supabase) {
  if (AppState.currentState === 'active') supabase.auth.startAutoRefresh();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error(`Cloud is not configured: ${cloudConfiguration.missing.join(', ')}`);
  return supabase;
}

export function updateRecoveryPassword(client: SupabaseClient, session: Session, password: string, active: () => boolean) {
  if (!url || !publishableKey) throw new Error('Cloud is not configured.');
  return recoverOwnerPassword({
    session, password, active, url, publishableKey,
    verifyOwner: async (token) => {
      const { data, error } = await client.auth.getUser(token);
      return error ? null : data.user?.id ?? null;
    }
  });
}
