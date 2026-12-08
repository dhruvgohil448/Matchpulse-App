import "server-only";

import { randomBytes, timingSafeEqual } from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import {
  EngineError,
  createMatchRecord,
  hashCommand,
  newId,
  reduce,
  replay,
  scorerCommands,
  toPublic,
} from "@/lib/domain/engine";
import { knockout, roundRobin } from "@/lib/domain/fixtures";
import { slugify, standingsFor } from "@/lib/domain/standings";
import type { Command, Database, MatchRecord, Registration, TeamSide, Tournament, Visibility } from "@/lib/domain/types";
import { HttpError, cleanText } from "./http";

interface Memory {
  chain: Promise<void>;
}

const globalStore = globalThis as typeof globalThis & { __matchpulse?: Memory };
const dataDir = path.join(process.cwd(), "data");
const dbFile = path.join(dataDir, "db.json");

function memory(): Memory {
  if (!globalStore.__matchpulse) globalStore.__matchpulse = { chain: Promise.resolve() };
  return globalStore.__matchpulse;
}

function token(bytes = 18): string {
  return randomBytes(bytes).toString("base64url");
}

function fresh(): Database {
  return { adminToken: token(), claimed: false, tournaments: [], matches: [] };
}

function load(): Database {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    const db = fresh();
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
    fs.writeFileSync(path.join(dataDir, "ADMIN_LINK.txt"), `/a/${db.adminToken}\n`);
    return db;
  }
  const db = JSON.parse(fs.readFileSync(dbFile, "utf8")) as Database;
  db.matches ??= [];
  db.tournaments ??= [];
  return db;
}

function save(db: Database) {
  const tmp = `${dbFile}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, dbFile);
  fs.writeFileSync(path.join(dataDir, "ADMIN_LINK.txt"), `/a/${db.adminToken}\n`);
}

export function update<T>(fn: (db: Database) => T): Promise<T> {
  const state = memory();
  const run = state.chain.then(() => {
    const db = load();
    const result = fn(db);
    save(db);
    return result;
  });
  state.chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function read<T>(fn: (db: Database) => T): Promise<T> {
  const state = memory();
  const run = state.chain.then(() => fn(load()));
  state.chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function tokensEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function requireAdmin(db: Database, header: string | null) {
  if (!db.claimed || !header || !tokensEqual(header, db.adminToken)) {
    throw new HttpError(403, "Open the organizer link to manage matches");
  }
}

function summary(match: MatchRecord) {
  const view = replay(match);
  return {
    id: match.id,
    publicId: match.publicId,
    title: match.title,
    teamA: match.teamA,
    teamB: match.teamB,
    status: view.status,
    visibility: match.visibility,
    score: view.score,
    result: view.result,
    version: match.version,
    updatedAt: match.updatedAt,
    tournamentId: match.tournamentId,
    archived: match.archived,
    venue: match.venue,
  };
}

function names(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => cleanText(item, 40)).filter(Boolean);
  return String(value ?? "")
    .split(/\n|,/)
    .map((item) => cleanText(item, 40))
    .filter(Boolean);
}

function side(value: unknown): TeamSide {
  if (value !== "A" && value !== "B") throw new HttpError(422, "Choose team A or team B");
  return value;
}

function numberIn(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function claimWorkspace() {
  return update((db) => {
    if (db.claimed) throw new HttpError(409, "The organizer link was already created on this server");
    db.claimed = true;
    return { token: db.adminToken, path: `/a/${db.adminToken}` };
  });
}

export function workspaceStatus() {
  return read((db) => ({ claimed: db.claimed }));
}

export function listMatches(header: string | null) {
  return read((db) => {
    requireAdmin(db, header);
    return {
      matches: db.matches
        .filter((match) => !match.archived)
        .map(summary)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    };
  });
}

export function createMatch(header: string | null, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const teamA = cleanText(body.teamA, 40);
    const teamB = cleanText(body.teamB, 40);
    if (teamA.length < 2 || teamB.length < 2) throw new HttpError(422, "Enter both team names");
    if (teamA.toLowerCase() === teamB.toLowerCase()) throw new HttpError(422, "The two teams need different names");
    const squadSize = numberIn(body.squadSize, 2, 15, 11);
    const lastBatterStands = Boolean(body.lastBatterStands);
    const tournamentId = body.tournamentId ? cleanText(body.tournamentId, 40) : null;
    if (tournamentId && !db.tournaments.some((tournament) => tournament.id === tournamentId)) {
      throw new HttpError(404, "Tournament not found");
    }
    let match = createMatchRecord({
      id: newId("s_"),
      publicId: newId("m_"),
      scorerKey: newId("k_"),
      teamA,
      teamB,
      title: cleanText(body.title, 80) || `${teamA} vs ${teamB}`,
      venue: cleanText(body.venue, 80),
      playersA: names(body.playersA),
      playersB: names(body.playersB),
      tossWinner: body.tossWinner === "A" || body.tossWinner === "B" ? body.tossWinner : null,
      tossDecision: body.tossDecision === "bat" || body.tossDecision === "bowl" ? body.tossDecision : null,
      tournamentId,
      rules: {
        oversPerInnings: numberIn(body.overs, 1, 50, 10),
        ballsPerOver: numberIn(body.ballsPerOver, 4, 8, 6),
        squadSize,
        maxWickets: lastBatterStands ? squadSize : squadSize - 1,
        wideRuns: numberIn(body.wideRuns, 0, 3, 1),
        noBallRuns: numberIn(body.noBallRuns, 0, 3, 1),
        freeHit: body.freeHit !== false,
        lastBatterStands,
      },
    });
    const batting = body.batting === "B" ? "B" : "A";
    try {
      match = reduce(match, { type: "START_INNINGS", batting });
    } catch (error) {
      if (error instanceof EngineError) throw new HttpError(422, error.message);
      throw error;
    }
    match.audit.push({
      id: newId("a_"),
      at: match.updatedAt,
      actor: "admin",
      action: "CREATE",
      summary: `Created ${match.title}`,
    });
    db.matches.unshift(match);
    return { match, view: replay(match) };
  });
}

function findMatch(db: Database, id: string) {
  const match = db.matches.find((item) => item.id === id && !item.archived);
  if (!match) throw new HttpError(404, "Match not found");
  return match;
}

export function getMatch(header: string | null, id: string) {
  return read((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    return { match, view: replay(match) };
  });
}

export function patchMatch(header: string | null, id: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    const before = `${match.teamA} vs ${match.teamB}`;
    if (body.teamA) match.teamA = cleanText(body.teamA, 40);
    if (body.teamB) match.teamB = cleanText(body.teamB, 40);
    if (body.title) match.title = cleanText(body.title, 80);
    if (typeof body.venue === "string") match.venue = cleanText(body.venue, 80);
    if (body.visibility === "PRIVATE" || body.visibility === "UNLISTED" || body.visibility === "PUBLIC") {
      match.visibility = body.visibility;
    }
    if (body.overs !== undefined) match.rules.oversPerInnings = numberIn(body.overs, 1, 50, match.rules.oversPerInnings);
    if (body.wideRuns !== undefined) match.rules.wideRuns = numberIn(body.wideRuns, 0, 3, match.rules.wideRuns);
    if (body.noBallRuns !== undefined) match.rules.noBallRuns = numberIn(body.noBallRuns, 0, 3, match.rules.noBallRuns);
    if (typeof body.freeHit === "boolean") match.rules.freeHit = body.freeHit;
    match.version += 1;
    match.updatedAt = new Date().toISOString();
    match.status = replay(match).status;
    match.audit.push({
      id: newId("a_"),
      at: match.updatedAt,
      actor: "admin",
      action: "SETTINGS",
      reason: cleanText(body.reason, 160) || undefined,
      summary: `Updated settings for ${before}`,
    });
    return { match, view: replay(match) };
  });
}

function apply(match: MatchRecord, command: Command, clientEventId: string, expectedVersion: unknown, actor: "admin" | "scorer") {
  if (!/^[0-9a-f-]{8,80}$/i.test(clientEventId) && !/^c_[a-z0-9-]{8,80}$/i.test(clientEventId)) {
    throw new HttpError(422, "Missing a valid action id");
  }
  const hash = hashCommand(command);
  const existing = match.receipts[clientEventId];
  if (existing) {
    if (existing.hash !== hash) throw new HttpError(409, "This action was already sent with different details", "duplicate");
    return { match, view: replay(match), duplicate: true };
  }
  if (expectedVersion !== undefined && expectedVersion !== null && Number(expectedVersion) !== match.version) {
    throw new HttpError(409, "The score changed on another device. The latest score has been kept.", "version");
  }
  let next: MatchRecord;
  try {
    next = reduce(match, command);
  } catch (error) {
    if (error instanceof EngineError) throw new HttpError(422, error.message);
    throw error;
  }
  next.receipts[clientEventId] = { hash, version: next.version };
  const reason = "reason" in command && typeof command.reason === "string" ? command.reason : undefined;
  next.audit.push({
    id: newId("a_"),
    at: next.updatedAt,
    actor,
    action: command.type,
    reason,
    summary: command.type.replaceAll("_", " ").toLowerCase(),
  });
  return { match: next, view: replay(next), duplicate: false };
}

function asCommand(body: Record<string, unknown>, actor: "admin" | "scorer"): Command {
  const command = body.command as Command | undefined;
  if (!command || typeof command !== "object" || !("type" in command)) {
    throw new HttpError(422, "Missing scoring action");
  }
  if (actor === "scorer" && !scorerCommands().includes(command.type)) {
    throw new HttpError(403, "Only an organizer can do that");
  }
  return command;
}

export function commandMatch(header: string | null, id: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    const result = apply(match, asCommand(body, "admin"), cleanText(body.clientEventId, 80), body.expectedVersion, "admin");
    const index = db.matches.findIndex((item) => item.id === id);
    db.matches[index] = result.match;
    return result;
  });
}

export function publishMatch(match: MatchRecord) {
  if (match.visibility === "PRIVATE") match.visibility = "UNLISTED";
  match.version += 1;
  match.updatedAt = new Date().toISOString();
  return { publicId: match.publicId, path: `/live/${match.publicId}`, visibility: match.visibility };
}

export function publishByAdmin(header: string | null, id: string) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    const published = publishMatch(match);
    return { ...published, match, view: replay(match) };
  });
}

export function unpublishByAdmin(header: string | null, id: string) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    match.visibility = "PRIVATE";
    match.version += 1;
    match.updatedAt = new Date().toISOString();
    match.audit.push({ id: newId("a_"), at: match.updatedAt, actor: "admin", action: "UNPUBLISH", summary: "Live link turned off" });
    return { match, view: replay(match) };
  });
}

export function rotateLink(header: string | null, id: string) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    match.previousPublicIds.push(match.publicId);
    match.publicId = newId("m_");
    match.version += 1;
    match.updatedAt = new Date().toISOString();
    match.audit.push({ id: newId("a_"), at: match.updatedAt, actor: "admin", action: "ROTATE", summary: "Replaced the live link" });
    return { match, view: replay(match), path: `/live/${match.publicId}` };
  });
}

export function archiveMatch(header: string | null, id: string) {
  return update((db) => {
    requireAdmin(db, header);
    const match = findMatch(db, id);
    match.archived = true;
    match.visibility = "PRIVATE";
    match.updatedAt = new Date().toISOString();
    return { ok: true };
  });
}

function findScorer(db: Database, key: string) {
  const match = db.matches.find((item) => item.scorerKey === key && !item.archived);
  if (!match) throw new HttpError(404, "Scorer link not found");
  return match;
}

export function getScorer(key: string) {
  return read((db) => {
    const match = findScorer(db, key);
    return { match, view: replay(match) };
  });
}

export function scorerCommand(key: string, body: Record<string, unknown>) {
  return update((db) => {
    const match = findScorer(db, key);
    const result = apply(match, asCommand(body, "scorer"), cleanText(body.clientEventId, 80), body.expectedVersion, "scorer");
    const index = db.matches.findIndex((item) => item.id === match.id);
    db.matches[index] = result.match;
    return result;
  });
}

export function scorerPublish(key: string) {
  return update((db) => {
    const match = findScorer(db, key);
    return { ...publishMatch(match), match, view: replay(match) };
  });
}

export function publicMatch(publicId: string) {
  return read((db) => {
    const match = db.matches.find((item) => item.publicId === publicId && !item.archived);
    if (match) {
      if (match.visibility === "PRIVATE") throw new HttpError(404, "This live link is turned off");
      return { kind: "ok" as const, match: toPublic(match) };
    }
    const revoked = db.matches.some((item) => item.previousPublicIds.includes(publicId));
    if (revoked) throw new HttpError(410, "This live link has been replaced");
    throw new HttpError(404, "Match not found");
  });
}

function publicTournament(db: Database, slug: string) {
  const tournament = db.tournaments.find((item) => item.slug === slug);
  if (!tournament || tournament.visibility === "PRIVATE") throw new HttpError(404, "Tournament not found");
  const matches = db.matches.filter((match) => match.tournamentId === tournament.id && !match.archived && match.visibility !== "PRIVATE");
  return {
    tournament: {
      name: tournament.name,
      slug: tournament.slug,
      format: tournament.format,
      venue: tournament.venue,
      teamNames: tournament.teamNames,
    },
    standings: standingsFor(tournament.teamNames, matches, tournament.points),
    matches: matches.map((match) => ({ ...summary(match), path: `/live/${match.publicId}` })),
  };
}

export function readPublicTournament(slug: string) {
  return read((db) => publicTournament(db, slug));
}

export function listTournaments(header: string | null) {
  return read((db) => {
    requireAdmin(db, header);
    return {
      tournaments: db.tournaments.map((tournament) => ({
        ...tournament,
        registrations: tournament.registrations.map(({ phone, ...rest }) => ({ ...rest, hasPhone: Boolean(phone) })),
        formSecret: tournament.formSecret ? true : false,
      })),
    };
  });
}

export function createTournament(header: string | null, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const name = cleanText(body.name, 80);
    if (name.length < 2) throw new HttpError(422, "Enter a tournament name");
    const format = body.format === "KNOCKOUT" || body.format === "ROUND_ROBIN" ? body.format : "CUSTOM";
    let slug = slugify(cleanText(body.slug, 60) || name);
    if (db.tournaments.some((tournament) => tournament.slug === slug)) slug = `${slug}-${token(3).toLowerCase()}`;
    const now = new Date().toISOString();
    const tournament: Tournament = {
      id: newId("t_"),
      name,
      slug,
      format,
      visibility: "UNLISTED",
      venue: cleanText(body.venue, 80),
      teamNames: [...new Set(names(body.teams))].slice(0, 32),
      registrations: [],
      formSecret: token(12),
      points: {
        win: numberIn(body.winPoints, 0, 10, 2),
        loss: numberIn(body.lossPoints, 0, 10, 0),
        tie: numberIn(body.tiePoints, 0, 10, 1),
        noResult: numberIn(body.noResultPoints, 0, 10, 1),
      },
      createdAt: now,
      updatedAt: now,
    };
    db.tournaments.unshift(tournament);
    return { tournament };
  });
}

export function getTournament(header: string | null, id: string) {
  return read((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    const matches = db.matches.filter((match) => match.tournamentId === id && !match.archived);
    return {
      tournament,
      matches: matches.map(summary),
      standings: standingsFor(tournament.teamNames, matches, tournament.points),
      publicPath: `/t/${tournament.slug}`,
    };
  });
}

export function patchTournament(header: string | null, id: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    if (body.name) tournament.name = cleanText(body.name, 80);
    if (typeof body.venue === "string") tournament.venue = cleanText(body.venue, 80);
    if (body.teams) tournament.teamNames = [...new Set(names(body.teams))].slice(0, 32);
    if (body.visibility === "PRIVATE" || body.visibility === "UNLISTED" || body.visibility === "PUBLIC") {
      tournament.visibility = body.visibility as Visibility;
    }
    tournament.updatedAt = new Date().toISOString();
    return { tournament };
  });
}

export function previewFixtures(header: string | null, id: string) {
  return read((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    const fixtures = tournament.format === "KNOCKOUT" ? knockout(tournament.teamNames) : roundRobin(tournament.teamNames);
    return { fixtures };
  });
}

export function commitFixtures(header: string | null, id: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    const generated = tournament.format === "KNOCKOUT" ? knockout(tournament.teamNames) : roundRobin(tournament.teamNames);
    const requested = Array.isArray(body.fixtures) && body.fixtures.length > 0 ? body.fixtures : generated;
    const created: MatchRecord[] = [];
    for (const fixture of requested) {
      if (!fixture || typeof fixture !== "object") continue;
      const home = cleanText((fixture as { home?: string }).home, 40);
      const away = cleanText((fixture as { away?: string }).away, 40);
      if (!home || !away || home === "Bye" || away === "Bye" || home === "Winner" || away === "Winner") continue;
      if (home.toLowerCase() === away.toLowerCase()) continue;
      const exists = db.matches.some(
        (match) =>
          match.tournamentId === id &&
          !match.archived &&
          ((match.teamA === home && match.teamB === away) || (match.teamA === away && match.teamB === home)),
      );
      if (exists) continue;
      const playersFor = (team: string) =>
        tournament.registrations
          .filter((item) => item.status === "APPROVED" && item.team?.toLowerCase() === team.toLowerCase())
          .map((item) => item.name);
      const overs = numberIn(body.overs, 1, 50, 10);
      const squadSize = numberIn(body.squadSize, 2, 15, 11);
      let match = createMatchRecord({
        id: newId("s_"),
        publicId: newId("m_"),
        scorerKey: newId("k_"),
        teamA: home,
        teamB: away,
        title: `${home} vs ${away}`,
        venue: tournament.venue,
        tournamentId: id,
        playersA: playersFor(home),
        playersB: playersFor(away),
        rules: { oversPerInnings: overs, squadSize, maxWickets: squadSize - 1 },
      });
      match.audit.push({
        id: newId("a_"),
        at: match.updatedAt,
        actor: "admin",
        action: "FIXTURE",
        summary: `Fixture ${home} vs ${away}`,
      });
      db.matches.unshift(match);
      created.push(match);
    }
    return { created: created.map(summary) };
  });
}

function addRegistration(tournament: Tournament, input: { responseId?: string; name: string; phone?: string; team?: string }): Registration {
  const name = cleanText(input.name, 40);
  if (name.length < 2) throw new HttpError(422, "Enter the player name");
  const responseId = cleanText(input.responseId, 80) || newId("r_");
  const existing = tournament.registrations.find((item) => item.responseId === responseId);
  if (existing) return existing;
  const phone = cleanText(input.phone, 20);
  const duplicate = tournament.registrations.find(
    (item) => item.name.toLowerCase() === name.toLowerCase() && (item.phone ?? "") === phone,
  );
  if (duplicate) return duplicate;
  const registration: Registration = {
    id: newId("r_"),
    responseId,
    name,
    phone: phone || undefined,
    team: cleanText(input.team, 40) || undefined,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  };
  tournament.registrations.unshift(registration);
  tournament.updatedAt = registration.createdAt;
  return registration;
}

export function registerPlayer(header: string | null, id: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    const registration = addRegistration(tournament, {
      name: String(body.name ?? ""),
      phone: String(body.phone ?? ""),
      team: String(body.team ?? ""),
    });
    return { registration };
  });
}

export function reviewRegistration(header: string | null, id: string, registrationId: string, body: Record<string, unknown>) {
  return update((db) => {
    requireAdmin(db, header);
    const tournament = db.tournaments.find((item) => item.id === id);
    if (!tournament) throw new HttpError(404, "Tournament not found");
    const registration = tournament.registrations.find((item) => item.id === registrationId);
    if (!registration) throw new HttpError(404, "Registration not found");
    if (body.status === "APPROVED" || body.status === "REJECTED" || body.status === "PENDING") {
      registration.status = body.status;
    }
    if (typeof body.team === "string") registration.team = cleanText(body.team, 40);
    tournament.updatedAt = new Date().toISOString();
    return { registration };
  });
}

export function ingestForm(secret: string, body: Record<string, unknown>) {
  return update((db) => {
    const tournament = db.tournaments.find((item) => item.formSecret && tokensEqual(secret, item.formSecret));
    if (!tournament) throw new HttpError(404, "Form link not found");
    const registration = addRegistration(tournament, {
      responseId: String(body.responseId ?? ""),
      name: String(body.name ?? ""),
      phone: String(body.phone ?? ""),
      team: String(body.team ?? ""),
    });
    return { ok: true, id: registration.id, duplicate: registration.createdAt !== tournament.updatedAt };
  });
}

export function lanOrigins(port: string) {
  const origins: string[] = [];
  let nets: ReturnType<typeof os.networkInterfaces> = {};
  try {
    nets = os.networkInterfaces();
  } catch {
    return origins;
  }
  for (const list of Object.values(nets)) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) origins.push(`http://${net.address}:${port}`);
    }
  }
  return origins;
}
