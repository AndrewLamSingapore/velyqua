const assert = require('node:assert/strict');
const { setTimeout: sleep } = require('node:timers/promises');
const { performance } = require('node:perf_hooks');

async function checkHealth(base, expectedRevision, fetcher, timeout) {
  const response = await fetcher(`${base}/api/health`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeout)
  });
  const body = await response.json();
  assert.equal(response.status, 200, `VELYQUA health returned ${response.status}`);
  assert.equal(body.ok, true);
  assert.equal(body.service, 'velyqua');
  assert.equal(body.cloud?.configured, true);
  assert.equal(body.stable_spine?.required_for_health, false);
  if (expectedRevision) assert.equal(body.revision, expectedRevision, 'Deployment revision mismatch');
  return body;
}

async function smoke({
  base = String(process.env.VELYQUA_PRODUCTION_URL || 'https://velyqua.vercel.app').replace(/\/$/, ''),
  expectedRevision = String(process.env.VELYQUA_EXPECTED_REVISION || '').trim(),
  fetcher = fetch,
  clock = () => performance.now(),
  wait = sleep,
  budgetMs = 90000,
  intervalMs = 3000
} = {}) {
  if (!expectedRevision) return checkHealth(base, '', fetcher, 15000);
  assert.match(expectedRevision, /^[a-f0-9]{40}$/, 'Invalid expected Git revision');
  const deadline = clock() + budgetMs;
  let failure;
  while (clock() < deadline) {
    try {
      return await checkHealth(base, expectedRevision, fetcher, Math.max(1, Math.min(15000, Math.floor(deadline - clock()))));
    } catch (error) {
      failure = error;
      const remaining = deadline - clock();
      if (remaining > 0) await wait(Math.min(intervalMs, remaining));
    }
  }
  throw new Error('Expected healthy deployment was not observed within the bounded polling window', { cause: failure });
}

if (require.main === module) {
  smoke().then(body => {
    console.log(`VELYQUA production smoke passed; revision=${body.revision || 'unreported'}`);
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { smoke };
