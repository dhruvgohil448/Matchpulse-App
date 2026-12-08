import { clearAdminCookie, jsonResponse, type PagesContext } from '../../shared/platform';

export async function onRequestPost(_context: PagesContext): Promise<Response> {
  const response = jsonResponse({ authenticated: false });
  response.headers.append('Set-Cookie', clearAdminCookie());
  return response;
}
