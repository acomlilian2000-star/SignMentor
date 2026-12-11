import { NextResponse } from "next/server";
import { tokenizeGloss, type AnimationPreset, type ResolvedMedia, type SignCard } from "@/data/lessons";
import { generateAgentResponse } from "@/lib/llm";
import { resolveGlossMedia } from "@/lib/sign-video";

export const runtime = "nodejs";

const presets: AnimationPreset[] = ["wave", "point", "tap_chest", "circular_motion", "two_hand_meet", "chin_forward", "fingerspell"];
const cardFields = ["phrase", "gloss", "handshape", "location", "movement", "facialExpression", "memoryTip"] as const;

function toSignCard(value: unknown, index: number): SignCard | null {
  if (!value || typeof value !== "object") return null;
  const card = value as Record<string, unknown>;
  if (!cardFields.every((field) => typeof card[field] === "string" && card[field])) return null;
  if (typeof card.isProperNounOrTechnical !== "boolean") return null;
  const animationPreset = typeof card.animationPreset === "string" && presets.includes(card.animationPreset as AnimationPreset)
    ? card.animationPreset as AnimationPreset
    : "fingerspell";
  const isProperName = card.isProperName === true;
  const fingerspellWord = isProperName && typeof card.fingerspellWord === "string"
    ? card.fingerspellWord
    : isProperName && typeof card.fingerspellTarget === "string" ? card.fingerspellTarget : undefined;
  return {
    id: typeof card.id === "string" ? card.id : `custom-${index + 1}`,
    phrase: card.phrase as string,
    gloss: card.gloss as string,
    handshape: card.handshape as string,
    location: card.location as string,
    movement: card.movement as string,
    facialExpression: card.facialExpression as string,
    memoryTip: card.memoryTip as string,
    animationPreset,
    isProperNounOrTechnical: card.isProperNounOrTechnical,
    ...(typeof card.isProperName === "boolean" ? { isProperName: card.isProperName } : {}),
    ...(fingerspellWord ? { fingerspellTarget: fingerspellWord, fingerspellWord } : {})
  };
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Request body must be a JSON object." }, { status: 400 });
  }
  const requestBody = body as { prompt?: unknown; userName?: unknown };
  const prompt = typeof requestBody.prompt === "string" ? requestBody.prompt.trim() : "";
  if (!prompt) return NextResponse.json({ error: "Enter a phrase or scenario to build a lesson." }, { status: 400 });
  if (prompt.length > 500) return NextResponse.json({ error: "Keep your prompt to 500 characters or fewer." }, { status: 400 });

  const result = await generateAgentResponse({
    systemPrompt: "Create a respectful, beginner-friendly American Sign Language study aid. Return a JSON object with a cards array of 2 to 5 sequential ASL gloss cards. Prefer one concise word-level ASL gloss per card; multiword glosses will be played as separate word clips. Use natural ASL gloss rather than English word order, and omit English articles and copulas when ASL does not sign them separately. Each card needs phrase, gloss, isProperNounOrTechnical (boolean), handshape, location, movement, facialExpression, memoryTip, and animationPreset (wave, point, tap_chest, circular_motion, two_hand_meet, chin_forward, or fingerspell). Set isProperName and fingerspellWord only for actual names that should be fingerspelled; technical words without a matching video are automatically fingerspelled individually. Be transparent that signs vary by region and generated breakdowns should be checked with Deaf instructors.",
    userPrompt: `Create a custom lesson for ${typeof requestBody.userName === "string" ? requestBody.userName : "the learner"}.\nPhrase: ${prompt}`,
    jsonMode: true
  });

  try {
    const parsed = JSON.parse(result.content) as { cards?: unknown };
    const generatedCards = Array.isArray(parsed.cards)
      ? parsed.cards.map(toSignCard).filter((card): card is SignCard => card !== null).slice(0, 5)
      : [];
    if (generatedCards.length < 2) throw new Error("The generated lesson did not contain at least two valid sign cards.");

    const wordTokens = generatedCards.flatMap((card) => tokenizeGloss(card.gloss));
    if (wordTokens.length > 40) throw new Error("The generated lesson contains too many gloss words.");
    const cards = await Promise.all(generatedCards.map(async (card) => {
      const glosses = tokenizeGloss(card.gloss);
      const words = glosses.length ? glosses : [card.gloss];
      const mediaRequests = words.map((gloss) => resolveGlossMedia(gloss, {
        isProperName: !card.fingerspellWord && !card.fingerspellTarget && card.isProperName
      }));
      const name = card.fingerspellWord ?? card.fingerspellTarget;
      if (name) {
        mediaRequests.push(resolveGlossMedia(name, { fingerspellTarget: name, isProperName: true }));
      }
      const resolvedMediaSequence: ResolvedMedia[] = await Promise.all(mediaRequests);
      return { ...card, resolvedMediaSequence };
    }));
    const mediaSequence = cards.flatMap((card) => card.resolvedMediaSequence ?? []);
    const videoCards = mediaSequence.filter((media) => media.type === "video");
    const fingerspelledCards = mediaSequence.filter((media) => media.type === "fingerspell");
    const telemetry = {
      observation: `${mediaSequence.length} word-level glosses were generated and sent for live media discovery.`,
      decision: "Prefer StartASL instructor videos; use Wikimedia hand guides when a word has no StartASL clip.",
      action: `Resolved ${videoCards.length} StartASL video${videoCards.length === 1 ? "" : "s"}; fingerspelled ${fingerspelledCards.length} gloss${fingerspelledCards.length === 1 ? "" : "es"}.`,
      videoCount: videoCards.length,
      fingerspelledGlosses: fingerspelledCards.map((media) => media.gloss)
    };

    return NextResponse.json({ cards, provider: result.provider, latencyMs: result.latencyMs, telemetry });
  } catch (error) {
    console.error("Could not construct a valid custom lesson.", error);
    return NextResponse.json({ error: "The lesson could not be generated. Please try a shorter phrase." }, { status: 502 });
  }
}
