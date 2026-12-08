import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

type Board = {
  json: string;
  clients: Set<ServerResponse>;
};

const boards = new Map<string, Board>();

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

function broadcast(board: Board) {
  const payload = `event: match\ndata: ${board.json}\n\n`;
  for (const client of board.clients) {
    client.write(payload);
  }
}

export function liveBoardPlugin(): Plugin {
  return {
    name: 'matchpulse-live-board',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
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
            res.write(`event: match\ndata: ${board.json}\n\n`);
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
          res.end(board.json);
          return;
        }

        if (match && (req.method === 'PUT' || req.method === 'POST')) {
          const json = await readBody(req);
          if (!json || json.length > 1_500_000) {
            res.statusCode = 413;
            res.end();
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
