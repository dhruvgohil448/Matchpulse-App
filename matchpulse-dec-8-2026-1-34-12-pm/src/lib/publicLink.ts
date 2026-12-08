import type { MatchRecord } from '../domain/types';

export function publicMatchPath(publicId: string): string {
  return `/live/${publicId}`;
}

export function publicMatchUrl(publicId: string): string {
  if (typeof window === 'undefined') return publicMatchPath(publicId);
  return `${window.location.origin}${publicMatchPath(publicId)}`;
}

export function publicIdFromLocation(loc: Location = window.location): string | null {
  const pathMatch = loc.pathname.match(/^\/live\/([^/]+)\/?$/);
  if (pathMatch) return decodeURIComponent(pathMatch[1]);
  const hashMatch = loc.hash.match(/^#\/live\/([^/]+)\/?$/);
  if (hashMatch) return decodeURIComponent(hashMatch[1]);
  return null;
}

export async function publishLiveMatch(match: MatchRecord): Promise<void> {
  try {
    await fetch(`/api/live/${encodeURIComponent(match.publicId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(match),
    });
  } catch {
    // Scoring still works locally if the live board is unreachable.
  }
}
