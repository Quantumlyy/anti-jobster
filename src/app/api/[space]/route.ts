import { auth } from "@clerk/nextjs/server";
import { type NextRequest, NextResponse } from "next/server";
import { clerkConfigured } from "@/server/config";
import { transaction } from "@/server/database";
import { Problem, commandSchema } from "@/server/model";
import { execute, type Session } from "@/server/service";

const cookieName = "jobster-preview";
const headers = { "Cache-Control": "private, no-store" };

async function sessionFor(req: NextRequest, space: string): Promise<Session> {
  if (space === "demo") {
    const token = req.cookies.get(cookieName)?.value;
    return {
      demo: true,
      space: token && /^[a-f0-9-]{36}$/.test(token) ? token : crypto.randomUUID(),
    };
  }
  if (space !== "account") throw new Problem("Not found.", 404);
  if (!clerkConfigured()) throw new Problem("Account sign-in is not configured.", 503);
  const { userId } = await auth();
  if (!userId) throw new Problem("Sign in to access your account.", 401);
  if (!process.env.DATABASE_URL) throw new Problem("The account database is not configured.", 503);
  return { demo: false, userId };
}

async function readCommand(req: NextRequest) {
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json" || !req.body) {
    throw new Problem("Expected a JSON request.", 415);
  }
  if (["cross-site", "same-site"].includes(req.headers.get("sec-fetch-site") ?? "")) {
    throw new Problem("Use the AntiJobster app to send requests.", 403);
  }
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, body = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 128 * 1024) throw new Problem("Please shorten your input.", 413);
    body += decoder.decode(value, { stream: true });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(body + decoder.decode());
  } catch {
    throw new Problem("Invalid JSON.");
  }
  const result = commandSchema.safeParse(payload);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join(".") || "request";
    throw new Problem(`Check ${field}: ${issue.message}`);
  }
  return result.data;
}

export async function POST(req: NextRequest, context: { params: Promise<{ space: string }> }) {
  try {
    const { space } = await context.params;
    const session = await sessionFor(req, space);
    const command = await readCommand(req);
    const result = await transaction(session.demo, sql => execute(sql, session, command));
    const response = NextResponse.json(result, { headers });
    if (session.demo) {
      response.cookies.set(cookieName, session.space, {
        httpOnly: true, sameSite: "strict", path: "/api/demo", maxAge: 86400,
        secure: req.nextUrl.protocol === "https:",
      });
    }
    return response;
  } catch (error) {
    if (error instanceof Problem) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    console.error("AntiJobster request failed.", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ error: "AntiJobster couldn't finish that request. Please try again." }, { status: 500, headers });
  }
}
