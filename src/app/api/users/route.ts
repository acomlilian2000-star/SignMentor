import { NextResponse } from "next/server";
import type { UserProfile } from "@/data/lessons";
import { getUser, saveUser } from "@/lib/users";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username");
  if (!username?.trim()) {
    return NextResponse.json({ error: "A username query parameter is required." }, { status: 400 });
  }
  const user = await getUser(username);
  if (!user) return NextResponse.json({ error: "No learner profile was found." }, { status: 404 });
  return NextResponse.json({ user });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const action = typeof body.action === "string" ? body.action : "login";
  if (!username) return NextResponse.json({ error: "Username or email is required." }, { status: 400 });

  let user = await getUser(username);
  if (action === "create" || !user) {
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    if (!fullName) return NextResponse.json({ error: "Full name is required to create a profile." }, { status: 400 });
    user = {
      fullName,
      username,
      pace: body.pace === "Fast-Track" ? "Fast-Track" : "Relaxed",
      masteredSigns: [],
      customLessons: [],
      createdAt: new Date().toISOString()
    };
  } else if (action === "update") {
    if (body.pace === "Relaxed" || body.pace === "Fast-Track") user.pace = body.pace;
    if (Array.isArray(body.masteredSigns)) {
      user.masteredSigns = Array.from(new Set(body.masteredSigns.filter((value): value is string => typeof value === "string")));
    }
    if (Array.isArray(body.customLessons)) {
      user.customLessons = body.customLessons as UserProfile["customLessons"];
    }
  }

  const savedUser = await saveUser(user);
  return NextResponse.json({ user: savedUser });
}
