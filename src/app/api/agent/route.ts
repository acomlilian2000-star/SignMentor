import { NextResponse } from "next/server";
import type { AgentEvent, UserProfile } from "@/data/lessons";
import { generateAgentResponse } from "@/lib/llm";

export const runtime = "nodejs";

const validEvents: AgentEvent[] = ["USER_SIGNED_UP", "STUDY_PAUSE", "SIGN_MASTERED", "CHECKPOINT_QUIZ", "QUIZ_MISTAKE"];

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const eventType = body.eventType;
  if (typeof eventType !== "string" || !validEvents.includes(eventType as AgentEvent)) {
    return NextResponse.json({ error: "A supported eventType is required." }, { status: 400 });
  }

  const user = body.user as Partial<UserProfile> | undefined;
  const name = user?.fullName?.trim().split(/\s+/)[0] || "friend";
  const result = await generateAgentResponse({
    systemPrompt: "You are SignMentor, an encouraging, culturally respectful sign-language practice coach. Return one JSON object with observation, decision, actionType, spokenMessage, and visualTip. Do not claim that generated signs are authoritative; encourage learners to verify regional variation with Deaf teachers.",
    userPrompt: JSON.stringify({
      eventType,
      learnerName: name,
      currentSign: body.currentSign,
      elapsedSeconds: body.elapsedSeconds,
      quizContext: body.quizContext
    }),
    jsonMode: true
  });

  let advice: Record<string, unknown>;
  try {
    advice = JSON.parse(result.content) as Record<string, unknown>;
  } catch {
    advice = {
      observation: "The learner is practicing.",
      decision: "Offer a short, encouraging cue.",
      actionType: eventType,
      spokenMessage: result.content,
      visualTip: "Watch the handshape, location, movement, and facial expression."
    };
  }

  const response = {
    observation: advice.observation ?? "The learner is practicing a sign.",
    decision: advice.decision ?? "Offer a supportive practice cue.",
    actionType: advice.actionType ?? eventType,
    spokenMessage: advice.spokenMessage ?? `Nice work, ${name}. Keep practicing at your own pace.`,
    visualTip: advice.visualTip ?? "Notice the handshape and facial expression together.",
    provider: result.provider,
    latencyMs: result.latencyMs
  };
  return NextResponse.json(response);
}
