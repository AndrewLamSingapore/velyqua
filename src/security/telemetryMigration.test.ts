import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const migration = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/202609150001_resilient_telemetry.sql'), 'utf8');
const atomic = fs.readFileSync(path.join(process.cwd(), 'supabase/migrations/202612200001_atomic_device_ingestion.sql'), 'utf8');
const endpoint = fs.readFileSync(path.join(process.cwd(), 'api/device.js'), 'utf8');

describe('durable telemetry admission', () => {
  it('has database-level exactly-once constraints', () => {
    expect(migration).toContain('sensor_readings_device_reading_unique');
    expect(migration).toContain('sensor_readings_device_sensor_sequence_unique');
    expect(endpoint).toContain("db.rpc('ingest_device_reading'");
    expect(endpoint).not.toContain("db.from('sensor_readings').insert");
    expect(atomic).toContain('for update');
    expect(atomic).toContain("return 'conflict'");
    expect(atomic).toContain("return 'duplicate'");
  });
  it('does not grant new browser write access', () => {
    expect(migration).not.toMatch(/grant\s+(insert|update|delete)/i);
    expect(atomic).toContain('security invoker');
    expect(atomic).toContain('from public, anon, authenticated');
    expect(atomic).toContain('to service_role');
    expect(migration).not.toMatch(/disable\s+row\s+level\s+security/i);
  });
});
