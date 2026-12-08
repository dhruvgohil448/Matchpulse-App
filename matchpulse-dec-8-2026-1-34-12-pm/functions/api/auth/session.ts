import { isAdminRequest, jsonResponse, type PagesContext } from '../../shared/platform';

export async function onRequestGet({ request, env }: PagesContext): Promise<Response> {
  return jsonResponse({ authenticated: await isAdminRequest(request, env) });
}
