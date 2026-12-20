const assert = require('node:assert/strict');
const test = require('node:test');
const handler = require('../api/prime.js');

async function call(route, method) {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; }
  };
  await handler({ method, query: { route }, headers: {} }, res);
  return res;
}

test('retired routes reject ambiguous selectors and unsupported methods', async () => {
  for (const route of ['unknown', ['events'], ['events', 'experiments']]) {
    assert.equal((await call(route, 'POST')).code, 404);
  }
  for (const [route, method, allow] of [['events', 'GET', 'POST'], ['experiments', 'POST', 'GET']]) {
    const res = await call(route, method);
    assert.equal(res.code, 405);
    assert.equal(res.headers.allow, allow);
  }
});

test('retired endpoints retain authentication boundary and no conversion export', async () => {
  assert.equal((await call('events', 'POST')).code, 401);
  assert.equal((await call('experiments', 'GET')).code, 401);
  assert.equal(handler._test, undefined);
});
