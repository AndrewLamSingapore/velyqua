import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { describe, expect, it } from 'vitest';

const app = readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');
const tankApp = app.slice(app.indexOf('function TankApp('), app.indexOf('function Loading('));

describe('account view lifecycle contract', () => {
  it('remounts the authenticated view for a different account identity', () => {
    expect(app).toContain('<TankApp key={session.user.id} session={session} />');
  });
  it('uses stable account identity rather than refreshed session objects for effects', () => {
    expect(tankApp).toContain('[client, publicAccess, accountId]');
    expect(tankApp).not.toMatch(/syncPrime|primeBridgeUrl|primeSyncingRef/);
    expect(tankApp).toContain('[client, publicAccess, accountId, sync]');
    expect(tankApp).not.toMatch(/\[client, publicAccess, session/);
  });
  it('checks view activity after network operations before applying results', () => {
    expect(tankApp).toContain('const activeRef = useRef(false);');
    expect(tankApp).toContain('useLayoutEffect(() => {\n    activeRef.current = true;');
    expect(tankApp).toContain('activeRef.current = false; resyncRef.current = false;');
    expect(tankApp).toContain('await syncTankRecordWithRetry(client, accountId, startedWith);\n      if (!activeRef.current) return;');
    expect(tankApp).toContain('clearOutbox: !next.pending\n      });\n      if (!activeRef.current) return;');
  });
});
