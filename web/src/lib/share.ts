export function inningsLabel(number: number): string {
  if (number === 1) return "1st innings";
  if (number === 2) return "2nd innings";
  if (number === 3) return "3rd innings";
  return `${number}th innings`;
}

export function shareMessage(title: string, url: string): string {
  return `🏏 ${title}\nWatch the live score and ball-by-ball updates:\n${url}`;
}

export async function shareOrCopy(title: string, url: string): Promise<"shared" | "copied" | "cancelled" | "manual"> {
  const text = shareMessage(title, url);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "manual";
  }
}

export function updatedLabel(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 5) return "Updated just now";
  if (seconds < 60) return `Updated ${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Updated ${minutes}m ago`;
  return `Updated ${new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

export async function api<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("content-type", "application/json");
  if (token) headers.set("x-admin-token", token);
  const response = await fetch(path, { ...init, headers, cache: "no-store" });
  const data = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!response.ok) {
    const error = new Error(data.error || "Request failed") as Error & { status: number; code?: string };
    error.status = response.status;
    error.code = data.code;
    throw error;
  }
  return data;
}

export function statusClass(status: string): string {
  if (status === "LIVE") return "live";
  if (status === "PAUSED" || status === "INNINGS_BREAK") return "paused";
  if (status === "COMPLETED") return "done";
  if (status === "ABANDONED" || status === "CANCELLED") return "off";
  return "";
}

export function statusLabel(status: string): string {
  if (status === "INNINGS_BREAK") return "Innings break";
  if (status === "COMPLETED") return "Completed";
  return status.charAt(0) + status.slice(1).toLowerCase();
}
