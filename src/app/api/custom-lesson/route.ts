import { NextResponse } from "next/server";
import type { AnimationPreset, SignCard } from "@/data/lessons";
import { generateAgentResponse } from "@/lib/llm";

export const runtime = "nodejs";

const presets: AnimationPreset[] = ["wave", "point", "tap_chest", "circular_motion", "two_hand_meet", "chin_forward", "fingerspell"];
const cardFields = ["phrase", "gloss", "handshape", "location", "movement", "facialExpression", "memoryTip"] as const;

function isSignCard(value: unknown): value is SignCard {
  if (!value || typeof value !== "object") return false;
  const card = value as Record<string, unknown>;
  return cardFields.every((field) => typeof card[field] === "string" && card[field]) &&
    typeof card.animationPreset === "string" && presets.includes(card.animationPreset as AnimationPreset);
}

export async function POST(request: Request) {
  let body: { prompt?: unknown; userName?: unknown };
  try {
    body = await request.json() as typeof body;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "Enter a phrase or scenario to build a lesson." }, { status: 400 });
  if (prompt.length > 500) return NextResponse.json({ error: "Keep your prompt to 500 characters or fewer." }, { status: 400 });

  const result = await generateAgentResponse({
    systemPrompt: "Create a respectful, beginner-friendly sign-language study aid. Return a JSON object with a cards array of 2 to 5 objects. Each card needs phrase, gloss, handshape, location, movement, facialExpression, memoryTip, and animationPreset (wave, point, tap_chest, circular_motion, two_hand_meet, chin_forward, or fingerspell). Be transparent that signs vary by region and generated breakdowns should be checked with Deaf instructors.",
    userPrompt: `Create a custom lesson for ${typeof body.userName === "string" ? body.userName : "the learner"}.\nPhrase: ${prompt}`,
    jsonMode: true
  });

  try {
    const parsed = JSON.parse(result.content) as { cards?: unknown };
    const cards = Array.isArray(parsed.cards) ? parsed.cards.filter(isSignCard).slice(0, 5) : [];
    if (cards.length < 2) throw new Error("The generated lesson did not contain at least two valid sign cards.");
    return NextResponse.json({ cards, provider: result.provider, latencyMs: result.latencyMs });
  } catch (error) {
    console.error("Could not construct a valid custom lesson.", error);
    return NextResponse.json({ error: "The lesson could not be generated. Please try a shorter phrase." }, { status: 502 });
  }
}
