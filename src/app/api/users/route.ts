import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { UserProfile } from "@/data/lessons";
import { getStoredUser, getUser, normalizeEmail, saveUser } from "@/lib/users";

export const runtime = "nodejs";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const minimumPasswordLength = 6;
const passwordRequirementsMessage = "Password must include an uppercase letter, a lowercase letter, a number, and a special character.";

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, passwordHash?: string): boolean {
  if (!passwordHash) return false;
  const [salt, storedHash, ...extra] = passwordHash.split(":");
  if (extra.length || !salt || !storedHash || !/^[a-f0-9]{128}$/i.test(storedHash)) return false;
  const expected = Buffer.from(storedHash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.trim().length <= 254 && emailPattern.test(value.trim());
}

function meetsPasswordRequirements(password: string): boolean {
  return /[A-Z]/.test(password)
    && /[a-z]/.test(password)
    && /\d/.test(password)
    && /[^A-Za-z0-9\s]/.test(password);
}

function invalidBody() {
  return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
}

export async function GET(request: Request) {
  const email = new URL(request.url).searchParams.get("email");
  if (!email?.trim()) {
    return NextResponse.json({ error: "An email query parameter is required." }, { status: 400 });
  }
  const user = await getUser(email);
  if (!user) return NextResponse.json({ error: "No learner profile was found." }, { status: 404 });
  return NextResponse.json({ user });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return invalidBody();
  }

  const mode = body.mode;
  if (mode === "signup" || mode === "login") {
    if (!validEmail(body.email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const email = normalizeEmail(body.email);
    if (typeof body.password !== "string" || body.password.length < minimumPasswordLength) {
      return NextResponse.json({ error: "Password must be at least 6 characters long." }, { status: 400 });
    }
    if (body.password.length > 1024) {
      return NextResponse.json({ error: "Password must be no longer than 1024 characters." }, { status: 400 });
    }

    if (mode === "signup") {
      if (!meetsPasswordRequirements(body.password)) {
        return NextResponse.json({ error: passwordRequirementsMessage }, { status: 400 });
      }
      const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
      if (!fullName) return NextResponse.json({ error: "Full name is required." }, { status: 400 });
      if (await getStoredUser(email)) {
        return NextResponse.json({ error: "An account with this email already exists. Sign in instead." }, { status: 400 });
      }

      const profile: UserProfile = {
        fullName,
        email,
        pace: body.pace === "Fast-Track" ? "Fast-Track" : "Relaxed",
        masteredSigns: [],
        customLessons: [],
        createdAt: new Date().toISOString()
      };
      const user = await saveUser(profile, hashPassword(body.password));
      return NextResponse.json({ user }, { status: 201 });
    }

    const storedUser = await getStoredUser(email);
    if (!storedUser || !verifyPassword(body.password, storedUser.passwordHash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    const user = await getUser(email);
    return NextResponse.json({ user });
  }

  if (mode === "demo") {
    const email = "demo@signmentor.ai";
    let user = await getUser(email);
    if (!user) {
      user = await saveUser({
        fullName: "Jordan Lee",
        email,
        pace: "Relaxed",
        masteredSigns: [],
        customLessons: [],
        createdAt: new Date().toISOString()
      }, hashPassword(randomBytes(32).toString("hex")));
    }
    return NextResponse.json({ user });
  }

  if (mode === "update") {
    if (!validEmail(body.email)) {
      return NextResponse.json({ error: "A valid email address is required." }, { status: 400 });
    }
    const current = await getUser(body.email);
    if (!current) return NextResponse.json({ error: "No learner profile was found." }, { status: 404 });

    const updated: UserProfile = {
      ...current,
      pace: body.pace === "Fast-Track" ? "Fast-Track" : body.pace === "Relaxed" ? "Relaxed" : current.pace,
      masteredSigns: Array.isArray(body.masteredSigns)
        ? Array.from(new Set(body.masteredSigns.filter((value): value is string => typeof value === "string")))
        : current.masteredSigns,
      customLessons: Array.isArray(body.customLessons)
        ? body.customLessons as UserProfile["customLessons"]
        : current.customLessons
    };
    const user = await saveUser(updated);
    return NextResponse.json({ user });
  }

  return NextResponse.json({ error: "Mode must be signup, login, demo, or update." }, { status: 400 });
}
