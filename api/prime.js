const { createClient } = require('@supabase/supabase-js');

function json(res, status, value) { res.status(status).json(value); }
function cors(req, res) {
  const allowed = process.env.VELYQUA_ALLOWED_ORIGIN || 'https://velyqua.vercel.app';
  const origin = String(req.headers.origin || '');
  if (origin && origin === allowed) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Cache-Control', 'no-store');
}
function bearer(req) {
  const header = String(req.headers.authorization || '');
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
}
async function authenticate(req) {
  const token = bearer(req);
  if (!token) return { error: 'Missing authenticated session.', status: 401 };
  const url = String(process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
  const key = String(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const ownerId = String(process.env.VELYQUA_OWNER_USER_ID || '').trim();
  if (!url || !key) return { error: 'VELYQUA authentication is not configured.', status: 503 };
  const client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { error: 'Invalid owner session.', status: 401 };
  if (ownerId && data.user.id !== ownerId) return { error: 'Owner access required.', status: 403 };
  return { user: data.user, token };
}
module.exports = async function handler(req, res) {
  cors(req, res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  const route = req.query?.route;
  if (!['events', 'experiments'].includes(route)) return json(res, 404, { error: 'Route not found.' });
  if ((route === 'events' && req.method !== 'POST') || (route === 'experiments' && req.method !== 'GET')) {
    res.setHeader('Allow', route === 'events' ? 'POST' : 'GET');
    return json(res, 405, { error: 'Method not allowed.' });
  }
  const identity = await authenticate(req);
  if (identity.error) return json(res, identity.status, { error: identity.error });
  // The predecessor PRIME integration is retired; no outbound relay is allowed.
  // Keep authenticated tombstones so stored outbox items are not silently lost.
  return json(res, 410, { error: 'The predecessor PRIME integration is retired. An ORQEVIA-specific contract is required for future delivery.', retired: true, migration_target: 'ORQEVIA' });
};

