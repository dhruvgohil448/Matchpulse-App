import { HttpError, json, readBody } from "./http";
import {
  archiveMatch,
  claimWorkspace,
  commandMatch,
  commitFixtures,
  createMatch,
  createTournament,
  getMatch,
  getScorer,
  getTournament,
  ingestForm,
  lanOrigins,
  listMatches,
  listTournaments,
  patchMatch,
  patchTournament,
  previewFixtures,
  publicMatch,
  publishByAdmin,
  readPublicTournament,
  registerPlayer,
  reviewRegistration,
  rotateLink,
  scorerCommand,
  scorerPublish,
  unpublishByAdmin,
  workspaceStatus,
} from "./store";

function admin(req: Request) {
  return req.headers.get("x-admin-token");
}

export async function handle(req: Request, path: string[]): Promise<Response> {
  try {
    const method = req.method.toUpperCase();
    const body = await readBody(req);
    const data = await dispatch(method, path, body, req);
    return json(data);
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message, code: error.code }, error.status);
    console.error(error);
    return json({ error: "Something went wrong. Try again." }, 500);
  }
}

async function dispatch(method: string, path: string[], body: Record<string, unknown>, req: Request) {
  const [root, a, b, c, d] = path;

  if (method === "GET" && root === "workspace" && !a) return workspaceStatus();
  if (method === "POST" && root === "workspace" && a === "claim") return claimWorkspace();
  if (method === "GET" && root === "meta" && !a) {
    const url = new URL(req.url);
    const port = url.port || (url.protocol === "https:" ? "443" : "80");
    return { origins: lanOrigins(port), port };
  }

  if (root === "public" && a === "matches" && b && method === "GET" && !c) return publicMatch(b);
  if (root === "public" && a === "tournaments" && b && method === "GET" && !c) return readPublicTournament(b);
  if (root === "public" && a === "forms" && b && method === "POST") return ingestForm(b, body);

  if (root === "scorer" && a && method === "GET" && !b) return getScorer(a);
  if (root === "scorer" && a && b === "commands" && method === "POST") return scorerCommand(a, body);
  if (root === "scorer" && a && b === "publish" && method === "POST") return scorerPublish(a);

  const header = admin(req);
  if (root === "matches" && !a && method === "GET") return listMatches(header);
  if (root === "matches" && !a && method === "POST") return createMatch(header, body);
  if (root === "matches" && a && !b && method === "GET") return getMatch(header, a);
  if (root === "matches" && a && !b && method === "PATCH") return patchMatch(header, a, body);
  if (root === "matches" && a && !b && method === "DELETE") return archiveMatch(header, a);
  if (root === "matches" && a && b === "commands" && method === "POST") return commandMatch(header, a, body);
  if (root === "matches" && a && b === "publish" && method === "POST") return publishByAdmin(header, a);
  if (root === "matches" && a && b === "unpublish" && method === "POST") return unpublishByAdmin(header, a);
  if (root === "matches" && a && b === "rotate-link" && method === "POST") return rotateLink(header, a);

  if (root === "tournaments" && !a && method === "GET") return listTournaments(header);
  if (root === "tournaments" && !a && method === "POST") return createTournament(header, body);
  if (root === "tournaments" && a && !b && method === "GET") return getTournament(header, a);
  if (root === "tournaments" && a && !b && method === "PATCH") return patchTournament(header, a, body);
  if (root === "tournaments" && a && b === "fixtures" && c === "preview" && method === "POST") return previewFixtures(header, a);
  if (root === "tournaments" && a && b === "fixtures" && c === "commit" && method === "POST") return commitFixtures(header, a, body);
  if (root === "tournaments" && a && b === "registrations" && !c && method === "POST") return registerPlayer(header, a, body);
  if (root === "tournaments" && a && b === "registrations" && c && d === undefined && method === "PATCH") {
    return reviewRegistration(header, a, c, body);
  }

  throw new HttpError(404, "Not found");
}
