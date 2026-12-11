import { NextResponse } from "next/server";
import { resolveGlossMedia } from "@/lib/sign-video";

export const runtime = "nodejs";

type VideoRequest = {
  gloss: string;
  fingerspellTarget?: string;
  fingerspellWord?: string;
  isProperName?: boolean;
};

function isGloss(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 120;
}

function readBatchItem(value: unknown): VideoRequest | null {
  if (isGloss(value)) return { gloss: value };
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  if (!isGloss(item.gloss)) return null;
  return {
    gloss: item.gloss,
    ...(typeof item.fingerspellTarget === "string" ? { fingerspellTarget: item.fingerspellTarget.slice(0, 80) } : {}),
    ...(typeof item.fingerspellWord === "string" ? { fingerspellWord: item.fingerspellWord.slice(0, 80) } : {}),
    ...(item.isProperName === true ? { isProperName: true } : {})
  };
}

async function resolve(item: VideoRequest) {
  return resolveGlossMedia(item.gloss, {
    fingerspellTarget: item.fingerspellWord ?? item.fingerspellTarget,
    isProperName: item.isProperName
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const gloss = searchParams.get("gloss");
  if (!isGloss(gloss)) {
    return NextResponse.json({ error: "A gloss between 1 and 120 characters is required." }, { status: 400 });
  }
  const media = await resolve({
    gloss,
    fingerspellTarget: searchParams.get("fingerspellWord") ?? searchParams.get("fingerspellTarget") ?? undefined,
    isProperName: searchParams.get("isProperName") === "true"
  });
  return NextResponse.json(media);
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
  const glosses = (body as { glosses?: unknown }).glosses;
  if (!Array.isArray(glosses) || glosses.length < 1 || glosses.length > 40) {
    return NextResponse.json({ error: "Provide between 1 and 40 glosses to resolve." }, { status: 400 });
  }
  const requests = glosses.map(readBatchItem);
  if (requests.some((item) => item === null)) {
    return NextResponse.json({ error: "Every gloss must be a non-empty string of at most 120 characters." }, { status: 400 });
  }

  const validRequests = requests.filter((item): item is VideoRequest => item !== null);
  const results = await Promise.all(validRequests.map(resolve));
  return NextResponse.json({
    results,
    telemetry: {
      observation: `${results.length} glosses were submitted for live media discovery.`,
      decision: "Search StartASL first, then accept only StartASL clips embedded on SignASL; fingerspell when no clip is available.",
      action: "StartASL media discovery, fingerspelling fallback, and proxy URL generation completed.",
      videoCount: results.filter((result) => result.type === "video").length,
      fingerspelledGlosses: results.filter((result) => result.type === "fingerspell").map((result) => result.gloss)
    }
  });
}
