type DeletionBackend = {
  authenticate: (authorization: string) => Promise<string | null>;
  deleteUser: (userId: string) => Promise<void>;
};

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
};

function json(value: unknown, status: number) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json', ...(status === 405 ? { Allow: 'POST, OPTIONS' } : {}) }
  });
}

export async function handleAccountDeletion(request: Request, backend: DeletionBackend): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);
  const authorization = request.headers.get('Authorization');
  if (!authorization || !/^Bearer\s+\S+$/i.test(authorization)) return json({ error: 'Missing or invalid authorisation.' }, 401);
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body) || !('confirmation' in body) || body.confirmation !== 'DELETE') {
    return json({ error: 'Confirmation does not match.' }, 400);
  }
  try {
    const userId = await backend.authenticate(authorization);
    if (!userId) return json({ error: 'Invalid session.' }, 401);
    // Older clients omit this precondition; it never selects the account to delete.
    if ('expected_owner' in body && body.expected_owner !== userId) {
      return json({ error: 'Account confirmation does not match the authenticated session.' }, 409);
    }
    await backend.deleteUser(userId);
    return json({ deleted: true }, 200);
  } catch {
    return json({ error: 'Account deletion could not be confirmed.' }, 500);
  }
}
