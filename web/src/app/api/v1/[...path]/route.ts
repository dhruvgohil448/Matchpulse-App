import { handle } from "@/server/handle";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

async function entry(req: Request, context: Context) {
  const { path } = await context.params;
  return handle(req, path);
}

export const GET = entry;
export const POST = entry;
export const PATCH = entry;
export const DELETE = entry;
