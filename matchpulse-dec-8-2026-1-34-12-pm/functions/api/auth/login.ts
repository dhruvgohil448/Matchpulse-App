import { createAdminCookie, jsonResponse, readJson, sameSecret, type PagesContext } from '../../shared/platform';

export async function onRequestPost({ request, env }: PagesContext): Promise<Response> {
  if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return jsonResponse({ error: 'admin_not_configured' }, 503);
  }
  let body: { username?: unknown; password?: unknown };
  try {
    body = await readJson(request, 4_000) as { username?: unknown; password?: unknown };
  } catch {
    return jsonResponse({ error: 'invalid_request' }, 400);
  }
  const username = typeof body.username === 'string' ? body.username : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const [validUser, validPassword] = await Promise.all([
    sameSecret(username, env.ADMIN_USERNAME),
    sameSecret(password, env.ADMIN_PASSWORD),
  ]);
  if (!validUser || !validPassword) return jsonResponse({ error: 'invalid_credentials' }, 401);

  const response = jsonResponse({ authenticated: true });
  response.headers.append('Set-Cookie', await createAdminCookie(env));
  return response;
}
