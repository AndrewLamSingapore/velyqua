const assert = require('node:assert/strict');
const test = require('node:test');
const { smoke } = require('./production-smoke.cjs');

const revision = 'a'.repeat(40);
const prior = 'b'.repeat(40);
const health = {
  ok: true, service: 'velyqua', revision,
  cloud: { configured: true }, stable_spine: { required_for_health: false }
};

function fixture(responses, expectedRevision = revision) {
  let now = 0;
  let calls = 0;
  const waits = [];
  return {
    calls: () => calls, waits,
    options: {
      base: 'https://fixture.invalid', expectedRevision,
      clock: () => now, budgetMs: 10, intervalMs: 3,
      wait: async ms => { waits.push(ms); now += ms; },
      fetcher: async (url, options) => {
        assert.equal(url, 'https://fixture.invalid/api/health');
        assert.ok(options.signal instanceof AbortSignal);
        const value = responses[Math.min(calls++, responses.length - 1)];
        if (value instanceof Error) throw value;
        return { status: value.status || 200, json: async () => value.body };
      }
    }
  };
}

test('healthy exact revision returns immediately without a sleep', async () => {
  const f = fixture([{ body: health }]);
  assert.equal((await smoke(f.options)).revision, revision);
  assert.equal(f.calls(), 1);
  assert.deepEqual(f.waits, []);
});

test('transient failure and old healthy revision cannot qualify a new push', async () => {
  const f = fixture([new Error('unavailable'), { body: { ...health, revision: prior } }, { body: health }]);
  assert.equal((await smoke(f.options)).revision, revision);
  assert.deepEqual(f.waits, [3, 3]);
  assert.equal(f.calls(), 3);
});

test('old healthy revision fails closed at the polling deadline', async () => {
  const f = fixture([{ body: { ...health, revision: prior } }]);
  await assert.rejects(smoke(f.options), /bounded polling window/);
  assert.deepEqual(f.waits, [3, 3, 3, 1]);
  assert.equal(f.calls(), 4);
});

test('correct revision without cloud readiness cannot qualify', async () => {
  const f = fixture([{ status: 503, body: { ...health, ok: false, cloud: { configured: false } } }]);
  await assert.rejects(smoke(f.options), /bounded polling window/);
});

test('scheduled checks retain one-shot health semantics', async () => {
  const f = fixture([{ body: { ...health, revision: prior } }], '');
  assert.equal((await smoke(f.options)).revision, prior);
  assert.equal(f.calls(), 1);
  assert.deepEqual(f.waits, []);
});
