export type LlmProvider = "openai" | "ollama" | "fallback";

export type AgentResponse = {
  content: string;
  provider: LlmProvider;
  latencyMs: number;
};

type GenerateOptions = {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
};

function deterministicFallback({ systemPrompt, userPrompt, jsonMode }: GenerateOptions): string {
  if (!jsonMode) {
    return "Let's make this easy to remember. Watch the handshape first, then practice the movement slowly. Keep your face and eyebrows engaged because expression is part of the message.";
  }

  if (/Phrase:\s*/i.test(userPrompt) && /custom lesson|create a respectful/i.test(systemPrompt)) {
    const phraseMatch = userPrompt.match(/(?:phrase|scenario|learn):\s*["“]?(.+?)["”]?(?:\n|$)/i);
    const requested = phraseMatch?.[1]?.trim() || "your phrase";
    const cleanPhrase = requested.replace(/^how do i say\s+/i, "").replace(/[?.!]+$/, "").trim() || requested;
    const words = cleanPhrase.split(/\s+/).filter(Boolean);
    const chunkSize = Math.max(1, Math.ceil(words.length / 5));
    const chunks = Array.from({ length: Math.ceil(words.length / chunkSize) }, (_, index) =>
      words.slice(index * chunkSize, (index + 1) * chunkSize).join(" ")
    ).filter(Boolean);
    if (chunks.length === 1) chunks.push(`Practice ${cleanPhrase}`);
    const cards = chunks.slice(0, 5).map((part, index) => ({
      id: `custom-${index + 1}`,
      phrase: part,
      gloss: part.toUpperCase(),
      isProperNounOrTechnical: /\b(software|developer|engineer|python|react|javascript|emergency|medical|technical)\b/i.test(part),
      handshape: "Use a relaxed, clear handshape and keep your fingers comfortably formed.",
      location: "Keep the sign in your comfortable signing space in front of your torso.",
      movement: "Move smoothly and deliberately; pause briefly between key ideas.",
      facialExpression: "Use natural facial expression that matches the meaning and intent.",
      memoryTip: "Practice the idea in context, then repeat it once without looking.",
      animationPreset: index === 0 ? "point" : "two_hand_meet"
    }));
    return JSON.stringify({ cards });
  }

  let event: { eventType?: string; learnerName?: string; currentSign?: { phrase?: string; memoryTip?: string; facialExpression?: string; movement?: string }; quizContext?: { selectedAnswer?: string; correctAnswer?: string } } = {};
  try {
    event = JSON.parse(userPrompt) as typeof event;
  } catch {
    // Keep malformed prompts on the general coaching response.
  }
  const name = event.learnerName || "friend";
  const sign = event.currentSign?.phrase || "this sign";
  let coaching = {
    observation: `The learner is practicing ${sign}.`,
    decision: "Offer a concise, supportive coaching cue.",
    actionType: event.eventType || "COACH",
    spokenMessage: `Nice work, ${name}. Watch the handshape, then try the movement again.`,
    visualTip: event.currentSign?.memoryTip || "Notice the handshape, location, movement, and facial expression together."
  };
  if (event.eventType === "USER_SIGNED_UP") {
    coaching = {
      observation: `${name} has joined the learning studio.`,
      decision: "Welcome the learner and begin with a friendly greeting sign.",
      actionType: "START_LESSON",
      spokenMessage: `Welcome, ${name}! I'm glad you're here. Let's begin with Hello, then we'll personalize your introduction.`,
      visualTip: "Watch the open hand move outward from the forehead in a warm greeting."
    };
  } else if (event.eventType === "STUDY_PAUSE") {
    coaching = {
      observation: `${name} has spent a little time with ${sign}.`,
      decision: "Offer a targeted memory and expression cue without interrupting practice.",
      actionType: "PRACTICE_NUDGE",
      spokenMessage: `Want a quick reminder for ${sign}? Try the movement slowly once, then add your natural expression.`,
      visualTip: event.currentSign?.facialExpression || event.currentSign?.memoryTip || "Take one relaxed breath and rehearse the movement slowly."
    };
  } else if (event.eventType === "SIGN_MASTERED") {
    coaching = {
      observation: `${name} has practiced ${sign}.`,
      decision: "Celebrate progress and reinforce the learning.",
      actionType: "CELEBRATE",
      spokenMessage: `You did it, ${name}! That's another sign in your toolkit.`,
      visualTip: "Try it once more in a short conversation to help it stick."
    };
  } else if (event.eventType === "CHECKPOINT_QUIZ") {
    coaching = {
      observation: `${name} is ready for a quick recall checkpoint.`,
      decision: "Invite the learner to identify a sign from its visual movement.",
      actionType: "QUIZ",
      spokenMessage: "Quick checkpoint time. Watch the hands and expression, then choose the meaning that fits.",
      visualTip: "Look at the sign's location and movement before deciding."
    };
  } else if (event.eventType === "QUIZ_MISTAKE") {
    coaching = {
      observation: `The learner chose ${event.quizContext?.selectedAnswer || "a different answer"} for ${sign}.`,
      decision: "Coach through the difference without judging the learner.",
      actionType: "RETEACH",
      spokenMessage: `Good try, ${name}. The answer is ${event.quizContext?.correctAnswer || sign}. Compare the handshape and movement, then take another look.`,
      visualTip: event.currentSign?.movement || "Notice where the hands begin and the direction they travel."
    };
  }
  return JSON.stringify(coaching);

}

export async function generateAgentResponse(options: GenerateOptions): Promise<AgentResponse> {
  const started = Date.now();
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const openAiModel = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

  if (apiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: openAiModel,
          messages: [
            { role: "system", content: options.systemPrompt },
            { role: "user", content: options.userPrompt }
          ],
          ...(options.jsonMode ? { response_format: { type: "json_object" } } : {})
        }),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error(`OpenAI returned ${response.status}`);
      const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content;
      if (!content) throw new Error("OpenAI response did not contain message content");
      return { content, provider: "openai", latencyMs: Date.now() - started };
    } catch (error) {
      console.warn("OpenAI request failed; trying the local provider.", error);
    }
  }

  const baseUrl = (process.env.OLLAMA_BASE_URL?.trim() || "http://localhost:11434").replace(/\/+$/, "");
  const model = process.env.OLLAMA_MODEL?.trim() || "llama3.2:3b";
  try {
    const response = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt }
        ],
        stream: false,
        ...(options.jsonMode ? { format: "json" } : {})
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
    const data = await response.json() as { message?: { content?: string } };
    const content = data.message?.content;
    if (!content) throw new Error("Ollama response did not contain message content");
    return { content, provider: "ollama", latencyMs: Date.now() - started };
  } catch (error) {
    console.warn("Ollama request failed; using the deterministic coaching fallback.", error);
  }

  return {
    content: deterministicFallback(options),
    provider: "fallback",
    latencyMs: Date.now() - started
  };
}
