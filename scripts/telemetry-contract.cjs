const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTelemetry, sameReading } = require('../api/_telemetry.js');

const now = new Date('2026-09-15T00:10:00Z');
const valid = { reading_id: 'reading-0001', sensor_id: 'sensor-temp-01', tank_id: 'velyqua-founding-tank', metric: 'temperature', sequence: 42, raw_value: 25.1, normalized_value: 25, unit: 'C', observed_at: '2026-09-15T00:09:00Z', simulated: false };

test('production telemetry requires stable replay identifiers', () => {
  assert.match(parseTelemetry({ ...valid, reading_id: '' }, now).error, /reading_id/);
  assert.equal(parseTelemetry(valid, now).value.quality, 'GOOD');
});
test('production telemetry rejects simulated, invalid and future readings', () => {
  assert.match(parseTelemetry({ ...valid, simulated: true }, now).error, /Simulated/);
  assert.match(parseTelemetry({ ...valid, normalized_value: Number.NaN }, now).error, /Finite/);
  assert.match(parseTelemetry({ ...valid, observed_at: '2026-09-15T00:16:00Z' }, now).error, /future/);
});
test('late telemetry is retained but labelled suspect', () => {
  assert.equal(parseTelemetry({ ...valid, observed_at: '2026-09-14T23:00:00Z' }, now).value.quality, 'SUSPECT');
});

test('replay identity ignores receipt-time quality and timestamp representation', () => {
  const row = { user_id: 'owner', device_id: 'device', reading_id: 'reading-0001',
    sensor_id: 'sensor-temp-01', sequence: 42, tank_id: 'tank', metric: 'temperature',
    value: 25.1, normalized_value: 25, unit: 'C', observed_at: valid.observed_at,
    quality: 'GOOD', simulated: false, metadata: { calibration: 1, source: 'sensor' } };
  assert.equal(sameReading({ ...row, quality: 'SUSPECT',
    observed_at: '2026-09-15T00:09:00+00:00',
    metadata: { source: 'sensor', calibration: 1 } }, row), true);
  assert.equal(sameReading(null, row), false);
  for (const [key, value] of Object.entries({ user_id: 'other', device_id: 'other',
    reading_id: 'other', sensor_id: 'other', sequence: 43, tank_id: 'other',
    metric: 'ph', value: 26, normalized_value: 26, unit: 'F',
    observed_at: '2026-09-15T00:08:00Z', simulated: true, metadata: {} })) {
    assert.equal(sameReading({ ...row, [key]: value }, row), false, key);
  }
});

test('physical telemetry does not coerce nonnumeric values', () => {
  for (const field of ['sequence', 'raw_value', 'normalized_value']) {
    for (const value of [true, false, '', '42', [], {}, null]) {
      assert.ok(parseTelemetry({ ...valid, [field]: value }, now).error, field + ':' + JSON.stringify(value));
    }
  }
});
