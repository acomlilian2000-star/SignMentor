import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { UserProfile } from "@/data/lessons";

type StoredUser = UserProfile & { passwordHash?: string };

const filePath = path.join(process.cwd(), "data", "users.json");
const inMemoryUsers = new Map<string, StoredUser>();

export function normalizeEmail(email: string): string {
  return email.trim().toLocaleLowerCase("en-US");
}

function publicProfile(user: StoredUser): UserProfile {
  return {
    fullName: user.fullName,
    email: user.email,
    pace: user.pace,
    masteredSigns: user.masteredSigns,
    customLessons: user.customLessons,
    createdAt: user.createdAt
  };
}

async function loadUsers(): Promise<Record<string, StoredUser>> {
  try {
    const raw = await readFile(filePath, "utf8");
    const stored = JSON.parse(raw) as Record<string, Record<string, unknown>>;
    const users: Record<string, StoredUser> = {};
    for (const [key, value] of Object.entries(stored)) {
      const email = typeof value.email === "string"
        ? value.email
        : typeof value.username === "string" ? value.username : "";
      if (!email || typeof value.fullName !== "string") continue;
      const profile: StoredUser = {
        fullName: value.fullName,
        email,
        pace: value.pace === "Fast-Track" ? "Fast-Track" : "Relaxed",
        masteredSigns: Array.isArray(value.masteredSigns)
          ? value.masteredSigns.filter((item): item is string => typeof item === "string")
          : [],
        customLessons: Array.isArray(value.customLessons) ? value.customLessons as UserProfile["customLessons"] : [],
        createdAt: typeof value.createdAt === "string" ? value.createdAt : new Date(0).toISOString(),
        ...(typeof value.passwordHash === "string" ? { passwordHash: value.passwordHash } : {})
      };
      users[normalizeEmail(email) || key] = profile;
    }
    Object.entries(users).forEach(([key, user]) => inMemoryUsers.set(key, user));
    return users;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("User profile storage is unavailable; using in-memory profiles.", error);
    }
    return Object.fromEntries(inMemoryUsers);
  }
}

async function persistUsers(users: Record<string, StoredUser>): Promise<void> {
  Object.entries(users).forEach(([key, user]) => inMemoryUsers.set(key, user));
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(users, null, 2), "utf8");
  } catch (error) {
    console.warn("Could not persist user profiles; changes remain in memory for this process.", error);
  }
}

export async function getStoredUser(email: string): Promise<StoredUser | null> {
  const key = normalizeEmail(email);
  if (!key) return null;
  const users = await loadUsers();
  return users[key] ?? null;
}

export async function getUser(email: string): Promise<UserProfile | null> {
  const user = await getStoredUser(email);
  return user ? publicProfile(user) : null;
}

export async function saveUser(profile: UserProfile, passwordHash?: string): Promise<UserProfile> {
  const key = normalizeEmail(profile.email);
  if (!key) throw new Error("A valid email is required to save a learner profile.");
  const users = await loadUsers();
  const existing = users[key];
  const user: StoredUser = {
    ...profile,
    email: key,
    passwordHash: passwordHash ?? existing?.passwordHash
  };
  users[key] = user;
  await persistUsers(users);
  return publicProfile(user);
}
