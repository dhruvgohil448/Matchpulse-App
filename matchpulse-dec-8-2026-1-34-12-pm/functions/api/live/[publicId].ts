import { isAdminRequest, jsonResponse, readJson, supabaseRequest, type PagesContext } from '../../shared/platform';

function publicOnly(match: Record<string, unknown>): Record<string, unknown> {
  const { auditLog: _auditLog, ...visible } = match;
  return visible;
}

export async function onRequestGet({ env, params }: PagesContext): Promise<Response> {
  const publicId = params?.publicId ?? '';
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(publicId)) return jsonResponse({ error: 'invalid_match_id' }, 400);
  try {
    const response = await supabaseRequest(env, `match_records?select=payload&public_id=eq.${encodeURIComponent(publicId)}&limit=1`);
    if (!response.ok) return jsonResponse({ error: 'load_failed' }, 502);
    const records = await response.json() as Array<{ payload: Record<string, unknown> }>;
    if (!records[0]) return jsonResponse({ error: 'not_live' }, 404);
    return jsonResponse(publicOnly(records[0].payload));
  } catch {
    return jsonResponse({ error: 'invalid_match_record' }, 500);
  }
}

export async function onRequestPut({ request, env, params }: PagesContext): Promise<Response> {
  if (!await isAdminRequest(request, env)) return jsonResponse({ error: 'unauthorized' }, 401);
  const publicId = params?.publicId ?? '';
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(publicId)) return jsonResponse({ error: 'invalid_match_id' }, 400);
  let match: Record<string, unknown>;
  try {
    match = await readJson(request, 1_500_000) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'invalid_match_record' }, 400);
  }
  if (match.publicId !== publicId) return jsonResponse({ error: 'match_id_mismatch' }, 400);
  const response = await supabaseRequest(env, 'match_records?on_conflict=public_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ public_id: publicId, payload: match, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) return jsonResponse({ error: 'save_failed' }, 502);
  return new Response(null, { status: 204 });
}
