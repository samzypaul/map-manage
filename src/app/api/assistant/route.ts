import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/session";
import { runAssistant } from "@/lib/assistant";

const body = z.object({ query: z.string().trim().min(2).max(500) });

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please type a question (2 to 500 characters)." }, { status: 400 });

  const result = await runAssistant(parsed.data.query, viewer);
  return NextResponse.json(result);
}
