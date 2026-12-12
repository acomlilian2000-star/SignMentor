export type AnimationPreset =
  | "wave"
  | "point"
  | "tap_chest"
  | "circular_motion"
  | "two_hand_meet"
  | "chin_forward"
  | "fingerspell";

export type ResolvedMedia =
  | {
      gloss: string;
      type: "video";
      streamUrl: string;
      source: "StartASL";
    }
  | {
      gloss: string;
      type: "fingerspell";
      letters: string[];
      letterImages: Record<string, string>;
      source: "Wikimedia Commons";
    };

export type SignCard = {
  id: string;
  phrase: string;
  gloss: string;
  resolvedMedia?: ResolvedMedia;
  resolvedMediaSequence?: ResolvedMedia[];
  fingerspellTarget?: string;
  fingerspellWord?: string;
  isProperNounOrTechnical?: boolean;
  isProperName?: boolean;
  handshape: string;
  location: string;
  movement: string;
  facialExpression: string;
  memoryTip: string;
  animationPreset: AnimationPreset;
  category?: string;
};

export function tokenizeGloss(gloss: string): string[] {
  return gloss.toLocaleUpperCase().match(/[A-Z0-9]+(?:-[A-Z0-9]+)*/g) ?? [];
}

export type UserProfile = {
  fullName: string;
  email: string;
  pace: "Relaxed" | "Fast-Track";
  masteredSigns: string[];
  customLessons: SignCard[][];
  createdAt: string;
};

export type AgentEvent =
  | "USER_SIGNED_UP"
  | "STUDY_PAUSE"
  | "SIGN_MASTERED"
  | "CHECKPOINT_QUIZ"
  | "QUIZ_MISTAKE";

const firstName = (name: string) => name.trim().split(/\s+/)[0] || "friend";

export const coreLessons: SignCard[] = [
  {
    id: "hello",
    phrase: "Hello",
    gloss: "HELLO",
    handshape: "Open B-hand, fingers together and thumb relaxed.",
    location: "Beside the forehead, palm facing outward.",
    movement: "Move your hand outward in a small, friendly wave.",
    facialExpression: "Warm eye contact with a gentle eyebrow raise.",
    memoryTip: "Think of a small salute that travels outward to greet someone.",
    animationPreset: "wave",
    category: "Greetings"
  },
  {
    id: "my-name-is",
    phrase: "My name is [your name]",
    gloss: "MY NAME",
    handshape: "Flat hand for MY, then two relaxed index fingers for NAME.",
    location: "Tap your chest, then meet hands at the center of your chest.",
    movement: "Tap chest for MY, meet hands for NAME, then fingerspell your name.",
    facialExpression: "Friendly, open expression; look toward your conversation partner.",
    memoryTip: "Introduce yourself in three parts: MY, NAME, then spell it clearly.",
    animationPreset: "fingerspell",
    category: "Introductions"
  },
  {
    id: "nice-to-meet-you",
    phrase: "Nice to meet you",
    gloss: "NICE MEET YOU",
    handshape: "Flat hand glides across an upturned palm; index fingers finish together.",
    location: "In front of the torso, around mid-chest height.",
    movement: "Slide one flat hand across the other palm, then bring index fingers together.",
    facialExpression: "Smile naturally and maintain friendly eye contact.",
    memoryTip: "The hands come together just as two people do when they meet.",
    animationPreset: "two_hand_meet",
    category: "Introductions"
  },
  {
    id: "how-are-you",
    phrase: "How are you?",
    gloss: "YOU HOW",
    handshape: "Two curved hands, followed by a relaxed index-point.",
    location: "At chest height, then point gently toward your conversation partner.",
    movement: "Rotate curved hands forward, then point toward the person you are asking.",
    facialExpression: "Furrow your brows for the WH-question; hold eye contact.",
    memoryTip: "Raised brows often mark yes/no questions; furrowed brows mark WH-questions.",
    animationPreset: "two_hand_meet",
    category: "Conversation"
  },
  {
    id: "im-good",
    phrase: "I'm good / fine",
    gloss: "GOOD",
    handshape: "Open hand with fingers together, palm angled toward you.",
    location: "Begin near the chin and move forward over the supporting palm.",
    movement: "Touch fingertips near your chin and move the hand forward onto a flat palm.",
    facialExpression: "A relaxed smile communicates a positive answer.",
    memoryTip: "Start at the chin and let the positive feeling travel outward.",
    animationPreset: "chin_forward",
    category: "Conversation"
  },
  {
    id: "please",
    phrase: "Please",
    gloss: "PLEASE",
    handshape: "Flat, open hand with fingers together.",
    location: "On the center of your chest.",
    movement: "Rub your open palm gently in a small circle on your chest.",
    facialExpression: "Soft, sincere expression; pair it with the context of your request.",
    memoryTip: "The small circle on your chest is a gentle, polite request.",
    animationPreset: "circular_motion",
    category: "Polite phrases"
  },
  {
    id: "thank-you",
    phrase: "Thank you",
    gloss: "THANK-YOU",
    handshape: "Flat hand with fingertips together.",
    location: "Fingertips begin at your chin.",
    movement: "Move your fingertips forward toward the listener.",
    facialExpression: "Add an appreciative nod and warm expression.",
    memoryTip: "Send your thanks outward from your chin to the other person.",
    animationPreset: "chin_forward",
    category: "Polite phrases"
  },
  {
    id: "goodbye",
    phrase: "Goodbye",
    gloss: "GOODBYE",
    handshape: "Open palm facing outward, fingers relaxed.",
    location: "Around shoulder height, facing your conversation partner.",
    movement: "Fold your fingers down and open them again in a friendly wave.",
    facialExpression: "Smile and keep your gaze with the person you are leaving.",
    memoryTip: "A familiar wave becomes goodbye when you share it with someone.",
    animationPreset: "wave",
    category: "Greetings"
  }
];

export function personalizeLessonsForUser(name: string): SignCard {
  const learner = firstName(name);
  const letters = Array.from(learner.toLocaleUpperCase()).filter((letter) => /[A-Z]/.test(letter));
  return {
    ...coreLessons[1],
    phrase: `My name is ${learner}`,
    gloss: "MY NAME",
    movement: `Tap your chest for MY, bring your hands together for NAME, then fingerspell ${learner} one letter at a time.`,
    memoryTip: `${learner} has ${letters.length} letter${letters.length === 1 ? "" : "s"}. Pause briefly between each letter.`,
    fingerspellTarget: learner,
    fingerspellWord: learner,
    isProperNounOrTechnical: true,
    isProperName: true,
  };
}

export function lessonsForUser(name: string): SignCard[] {
  return coreLessons.map((lesson) => lesson.id === "my-name-is" ? personalizeLessonsForUser(name) : lesson);
}
