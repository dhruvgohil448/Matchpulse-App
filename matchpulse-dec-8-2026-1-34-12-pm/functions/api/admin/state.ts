import { isAdminRequest, jsonResponse, readJson, supabaseRequest, type PagesContext } from '../../shared/platform';

interface MatchPayload {
  publicId?: string;
}

interface TournamentPayload {
  id?: string;
}

export async function onRequestGet({ request, env }: PagesContext): Promise<Response> {
  if (!await isAdminRequest(request, env)) return jsonResponse({ error: 'unauthorized' }, 401);
  try {
    const [matchesResponse, tournamentsResponse, initializedResponse] = await Promise.all([
      supabaseRequest(env, 'match_records?select=payload&order=updated_at.desc'),
      supabaseRequest(env, 'tournament_records?select=payload&order=updated_at.desc'),
      supabaseRequest(env, 'app_meta?select=value&key=eq.initialized&limit=1'),
    ]);
    if (![matchesResponse, tournamentsResponse, initializedResponse].every((response) => response.ok)) {
      return jsonResponse({ error: 'load_failed' }, 502);
    }
    const [matches, tournaments, initialized] = await Promise.all([
      matchesResponse.json() as Promise<Array<{ payload: unknown }>>,
      tournamentsResponse.json() as Promise<Array<{ payload: unknown }>>,
      initializedResponse.json() as Promise<Array<{ value: string }>>,
    ]);
  return jsonResponse({
      exists: initialized[0]?.value === '1',
      matches: matches.map((row) => row.payload),
      tournaments: tournaments.map((row) => row.payload),
  });
  } catch {
    return jsonResponse({ error: 'load_failed' }, 502);
  }
}

export async function onRequestPut({ request, env }: PagesContext): Promise<Response> {
  if (!await isAdminRequest(request, env)) return jsonResponse({ error: 'unauthorized' }, 401);
  let state: { matches?: MatchPayload[]; tournaments?: TournamentPayload[] };
  try {
    const parsed = await readJson(request);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return jsonResponse({ error: 'invalid_state' }, 400);
    state = parsed as typeof state;
  } catch {
    return jsonResponse({ error: 'invalid_state' }, 400);
  }
  if (!Array.isArray(state.matches) || !Array.isArray(state.tournaments)) return jsonResponse({ error: 'invalid_state' }, 400);
  if (state.matches.length > 500 || state.tournaments.length > 200) return jsonResponse({ error: 'too_many_records' }, 413);
  if (state.matches.some((match) => !match?.publicId || !/^[a-zA-Z0-9_-]{4,80}$/.test(match.publicId))) return jsonResponse({ error: 'invalid_match' }, 400);
  if (state.tournaments.some((tournament) => !tournament?.id || !/^[a-zA-Z0-9_-]{1,100}$/.test(tournament.id))) return jsonResponse({ error: 'invalid_tournament' }, 400);

  try {
    const saved = await supabaseRequest(env, 'rpc/save_matchpulse_state', {
      method: 'POST',
      body: JSON.stringify({ p_matches: state.matches, p_tournaments: state.tournaments }),
    });
    if (!saved.ok) return jsonResponse({ error: 'save_failed' }, 502);
  } catch {
    return jsonResponse({ error: 'save_failed' }, 500);
  }
  return new Response(null, { status: 204 });
}
