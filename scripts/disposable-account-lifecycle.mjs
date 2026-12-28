/**
 * Actual local Supabase Auth/PostgREST/Edge Function lifecycle; synthetic accounts only.
 * Accepts only a loopback CLI status file generated in an isolated runner.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const status = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const url = new URL(status.API_URL);
assert.equal(url.protocol, 'http:', 'Expected local HTTP stack');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Refuse any non-loopback backend');
assert.equal(url.port, '54321');
assert.equal(url.pathname, '/');
assert.equal(url.username + url.password + url.search + url.hash, '');
const anon = status.ANON_KEY;
const service = status.SERVICE_ROLE_KEY;
assert.ok(typeof anon === 'string' && anon.length > 0 && typeof service === 'string' && service.length > 0);
const options = { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } };
const admin = createClient(url.origin, service, options);
const client = () => createClient(url.origin, anon, options);
const bearer = token => createClient(url.origin, anon, {
  ...options, global: { headers: { Authorization: 'Bearer ' + token } }
});

async function fixture() {
  const email = 'fixture-' + randomUUID() + '@example.com';
  const password = 'Fixture-' + randomUUID() + '!9';
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ok(!created.error && created.data.user, 'Local fixture creation failed');
  const c = client();
  const signed = await c.auth.signInWithPassword({ email, password });
  assert.ok(!signed.error && signed.data.session, 'Local password sign-in failed');
  assert.equal(signed.data.session.user.id, created.data.user.id);
  const token = signed.data.session.access_token;
  const verified = await c.auth.getUser(token);
  assert.ok(!verified.error, 'GoTrue did not verify fixture token');
  assert.equal(verified.data.user.id, created.data.user.id);
  return { id: created.data.user.id, token, c };
}
const tankId = 'synthetic-shared-tank';
const args = (name, revision) => ({
  p_id: tankId,
  p_payload: { id: tankId, name, readings: [], activities: [] },
  p_client_updated_at: new Date().toISOString(),
  p_expected_revision: revision
});
const save = (c, name, revision) => c.rpc('save_tank_document', args(name, revision)).single();
const list = c => c.from('tank_documents').select('user_id,id,payload,revision').eq('id', tankId);
async function own(c, id, revision) {
  const result = await list(c);
  assert.ok(!result.error, 'Owner query failed');
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].user_id, id);
  assert.equal(result.data[0].revision, revision);
  return result.data[0];
}
async function deleteRequest(token, owner) {
  const response = await fetch(new URL('/functions/v1/delete-account', url.origin), {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(60000),
    headers: { apikey: anon, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmation: 'DELETE', expected_owner: owner })
  });
  const result = await response.json();
  return { status: response.status, body: result };
}
const a = await fixture();
const b = await fixture();
assert.notEqual(a.id, b.id);
for (const [f, name] of [[a, 'Owner A'], [b, 'Owner B']]) {
  const saved = await save(f.c, name, 0);
  assert.ok(!saved.error, 'Initial authenticated CAS failed');
  assert.equal(saved.data.user_id, f.id);
  await own(f.c, f.id, 1);
}
const crossing = await a.c.from('tank_documents').select('id').eq('user_id', b.id).eq('id', tankId);
assert.ok(!crossing.error);
assert.equal(crossing.data.length, 0, 'Peer account leaked');
const forged = await a.c.from('tank_documents').insert({
  user_id: b.id, id: 'forged', payload: { id: 'forged', name: 'forged', readings: [], activities: [] },
  client_updated_at: new Date().toISOString()
});
assert.ok(forged.error, 'Cross-owner insert succeeded');
const race = await Promise.all([save(a.c, 'A revision 2.1', 1), save(bearer(a.token), 'A revision 2.2', 1)]);
assert.equal(race.filter(x => !x.error).length, 1, 'Expected one CAS winner');
assert.equal(race.filter(x => x.error?.code === '40001').length, 1, 'Expected one stale CAS rejection');
await own(a.c, a.id, 2);
const peerBefore = await own(b.c, b.id, 1);
const denied = await deleteRequest(a.token, b.id);
assert.equal(denied.status, 409, 'Mismatched expected owner must be denied');
await own(a.c, a.id, 2);
assert.deepEqual(await own(b.c, b.id, 1), peerBefore);
const deleted = await deleteRequest(a.token, a.id);
assert.equal(deleted.status, 200, 'Expected actual edge deletion receipt');
assert.deepEqual(deleted.body, { deleted: true });
const invalid = await a.c.auth.getUser(a.token);
assert.ok(invalid.error || !invalid.data.user, 'Deleted owner is still a valid GoTrue user');
const staleWrite = await save(bearer(a.token), 'No resurrection', 0);
assert.ok(staleWrite.error, 'Deleted owner recreated rows with old access token');
const oldRows = await list(bearer(a.token));
assert.ok(oldRows.error || oldRows.data.length === 0, 'Deleted owner rows still accessible');
assert.deepEqual(await own(b.c, b.id, 1), peerBefore);
const next = await save(b.c, 'Peer still active', 1);
assert.ok(!next.error, 'Peer owner lost access during deletion');
await own(b.c, b.id, 2);
console.log('PASS actual GoTrue sign-in, RLS owner isolation, CAS race, owner-bound edge deletion, stale-token resurrection denial and unaffected peer progression');
