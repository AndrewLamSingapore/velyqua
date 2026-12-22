import { readFileSync } from 'node:fs';
import { URL } from 'node:url';
import { describe, expect, it } from 'vitest';

// Source wiring checks complement owner-session and commit-queue unit tests.
// They do not replace real authenticated account-switch acceptance.
const app = readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');
const tankApp = app.slice(app.indexOf('function TankApp('), app.indexOf('function Loading('));

describe('integrated account view lifecycle contract', () => {
  it('keys the dashboard and recovery UI to the authenticated owner', () => {
    expect(app).toContain('<TankApp key={session.user.id} session={session} />');
    expect(app).toContain('recoveryOwner === session.user.id');
    expect(app).toContain('<RecoverySheet key={session.user.id}');
    expect(app).toContain('updateRecoveryPassword(requireSupabase(), session, password,');
    expect(app).toContain('currentSession.current.access_token === session.access_token');
  });
  it('keeps load and subscription effects independent of token refresh', () => {
    expect(tankApp).toContain('[accountId, publicAccess, loadAttempt]');
    expect(tankApp).toContain('[client, publicAccess, accountId]');
    expect(tankApp).not.toMatch(/syncPrime|primeBridgeUrl|primeSyncingRef/);
    expect(tankApp).not.toMatch(/\[client, publicAccess, session/);
    expect(tankApp).toContain('useLayoutEffect(() => { syncRef.current = sync; }, [sync]);');
    expect(tankApp).not.toMatch(/\.channel\(`tank-documents:\$\{session\.user\.id\}/);
  });
  it('fences late results and uses an owner-bound cloud client', () => {
    expect(tankApp).toContain('const activeRef = useRef(false);');
    expect(tankApp).toContain('activeRef.current = false; resyncRef.current = false;');
    expect(tankApp).toContain('const network = await NetInfo.fetch();\n      if (!activeRef.current) return;');
    expect(tankApp).toContain('[accountId, client, commitQueue, publicAccess]');
    expect(tankApp).not.toContain('ownerBoundTankClient');
    expect(tankApp).toContain('await syncTankRecordWithRetry(client, accountId, startedWith, () => activeRef.current);\n      if (!activeRef.current) return;');
    expect(tankApp).toContain('clearOutbox: !next.pending\n        });\n        if (!activeRef.current) return false;');
  });
});
