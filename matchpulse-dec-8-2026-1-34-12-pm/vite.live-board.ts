import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomBytes } from 'node:crypto';
import type { Plugin } from 'vite';

type Board = {
  json: string;
  clients: Set<ServerResponse>;
};

const boards = new Map<string, Board>();
const sessions = new Map<string, number>();
let adminState = { matches: [] as Record<string, unknown>[], tournaments: [] as Record<string, unknown>[] };

function isSafeId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,80}$/.test(id);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function boardFor(id: string): Board {
  const existing = boards.get(id);
  if (existing) return existing;
  const created: Board = { json: '', clients: new Set() };
  boards.set(id, created);
  return created;
}

function hasAdminSession(req: IncomingMessage): boolean {
  const cookies = (req.headers.cookie ?? '').split(';').map((part) => part.trim());
  const session = cookies.find((part) => part.startsWith('mp_dev_admin='))?.slice('mp_dev_admin='.length);
  const expiresAt = session ? sessions.get(session) : undefined;
  if (!session || !expiresAt) return false;
  if (expiresAt <= Date.now()) {
    sessions.delete(session);
    return false;
  }
  return true;
}

function sendJson(res: ServerResponse, data: unknown, status = 200) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function broadcast(board: Board) {
  const payload = `event: match\ndata: ${publicMatchJson(board.json)}\n\n`;
  for (const client of board.clients) {
    client.write(payload);
  }
}

function publicMatchJson(raw: string): string {
  try {
    const match = JSON.parse(raw) as Record<string, unknown>;
    delete match.auditLog;
    return JSON.stringify(match);
  } catch {
    return '{}';
  }
}

export function liveBoardPlugin(): Plugin {
  return {
    name: 'matchpulse-live-board',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        if (pathname === '/api/auth/session' && req.method === 'GET') {
          sendJson(res, { authenticated: hasAdminSession(req) });
          return;
        }
        if (pathname === '/api/auth/login' && req.method === 'POST') {
          try {
            const body = JSON.parse(await readBody(req)) as { username?: string; password?: string };
            const username = process.env.MATCHPULSE_ADMIN_USERNAME ?? 'admin';
            const password = process.env.MATCHPULSE_ADMIN_PASSWORD ?? 'demo123';
            if (body.username !== username || body.password !== password) {
              sendJson(res, { error: 'invalid_credentials' }, 401);
              return;
            }
            const session = randomBytes(32).toString('hex');
            sessions.set(session, Date.now() + 12 * 60 * 60 * 1000);
            res.setHeader('Set-Cookie', `mp_dev_admin=${session}; Path=/; Max-Age=43200; HttpOnly; SameSite=Strict`);
            sendJson(res, { authenticated: true });
          } catch {
            sendJson(res, { error: 'invalid_request' }, 400);
          }
          return;
        }
        if (pathname === '/api/auth/logout' && req.method === 'POST') {
          const cookies = (req.headers.cookie ?? '').split(';').map((part) => part.trim());
          const session = cookies.find((part) => part.startsWith('mp_dev_admin='))?.slice('mp_dev_admin='.length);
          if (session) sessions.delete(session);
          res.setHeader('Set-Cookie', 'mp_dev_admin=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');
          sendJson(res, { authenticated: false });
          return;
        }
        if (pathname === '/api/admin/state' && (req.method === 'GET' || req.method === 'PUT')) {
          if (!hasAdminSession(req)) {
            sendJson(res, { error: 'unauthorized' }, 401);
            return;
          }
          if (req.method === 'GET') {
            sendJson(res, { exists: adminState.matches.length > 0 || adminState.tournaments.length > 0, ...adminState });
            return;
          }
          try {
            const body = JSON.parse(await readBody(req)) as typeof adminState;
            if (!Array.isArray(body.matches) || !Array.isArray(body.tournaments)) {
              sendJson(res, { error: 'invalid_state' }, 400);
              return;
            }
            adminState = body;
            for (const match of adminState.matches) {
              const id = typeof match.publicId === 'string' ? match.publicId : '';
              if (!isSafeId(id)) continue;
              const board = boardFor(id);
              board.json = JSON.stringify(match);
              broadcast(board);
            }
            res.statusCode = 204;
            res.end();
          } catch {
            sendJson(res, { error: 'invalid_state' }, 400);
          }
          return;
        }
        const streamMatch = pathname.match(/^\/api\/live\/([^/]+)\/events$/);
        const match = pathname.match(/^\/api\/live\/([^/]+)$/);
        const id = decodeURIComponent((streamMatch ?? match)?.[1] ?? '');
        if (!id) {
          next();
          return;
        }
        if (!isSafeId(id)) {
          res.statusCode = 400;
          res.end('Invalid match id');
          return;
        }

        if (streamMatch && req.method === 'GET') {
          const board = boardFor(id);
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
          });
          board.clients.add(res);
          if (board.json) {
            res.write(`event: match\ndata: ${publicMatchJson(board.json)}\n\n`);
          } else {
            res.write('event: waiting\ndata: {}\n\n');
          }
          const ping = setInterval(() => {
            res.write(': ping\n\n');
          }, 15000);
          req.on('close', () => {
            clearInterval(ping);
            board.clients.delete(res);
          });
          return;
        }

        if (match && req.method === 'GET') {
          const board = boards.get(id);
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          if (!board?.json) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'not_live' }));
            return;
          }
          res.end(publicMatchJson(board.json));
          return;
        }

        if (match && (req.method === 'PUT' || req.method === 'POST')) {
          if (!hasAdminSession(req)) {
            res.statusCode = 401;
            res.end('Unauthorized');
            return;
          }
          const json = await readBody(req);
          if (!json || json.length > 1_500_000) {
            res.statusCode = 413;
            res.end();
            return;
          }
          try {
            const parsed = JSON.parse(json) as { publicId?: string };
            if (parsed.publicId !== id) {
              res.statusCode = 400;
              res.end('Match id mismatch');
              return;
            }
          } catch {
            res.statusCode = 400;
            res.end('Invalid match data');
            return;
          }
          const board = boardFor(id);
          board.json = json;
          broadcast(board);
          res.statusCode = 204;
          res.end();
          return;
        }

        next();
      });
    },
  };
}
