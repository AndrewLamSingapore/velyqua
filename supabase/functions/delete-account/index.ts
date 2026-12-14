import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleAccountDeletion } from './handler.ts';

Deno.serve(request => handleAccountDeletion(request, {
  async authenticate(authorization) {
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !anonKey) throw new Error('Function not configured');
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error } = await caller.auth.getUser();
    return error || !user ? null : user.id;
  },
  async deleteUser(userId) {
    const url = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceRoleKey) throw new Error('Function not configured');
    const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw error;
  }
}));
