import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { UserProfile } from "@/data/lessons";

const filePath = path.join(process.cwd(), "data", "users.json");
const inMemoryUsers = new Map<string, UserProfile>();

async function loadUsers(): Promise<Record<string, UserProfile>> {
  try {
    const raw = await readFile(filePath, "utf8");
    const users = JSON.parse(raw) as Record<string, UserProfile>;
    Object.entries(users).forEach(([key, user]) => inMemoryUsers.set(key, user));
    return users;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn("User profile storage is unavailable; using in-memory profiles.", error);
    }
    return Object.fromEntries(inMemoryUsers);
  }
}

async function persistUsers(users: Record<string, UserProfile>): Promise<void> {
  Object.entries(users).forEach(([key, user]) => inMemoryUsers.set(key, user));
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, JSON.stringify(users, null, 2), "utf8");
  } catch (error) {
    console.warn("Could not persist user profiles; changes remain in memory for this process.", error);
  }
}

export async function getUser(username: string): Promise<UserProfile | null> {
  const key = username.trim().toLocaleLowerCase();
  if (!key) return null;
  const users = await loadUsers();
  return users[key] ?? null;
}

export async function saveUser(profile: UserProfile): Promise<UserProfile> {
  const users = await loadUsers();
  const key = profile.username.trim().toLocaleLowerCase();
  users[key] = profile;
  await persistUsers(users);
  return profile;
}
