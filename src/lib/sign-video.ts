import type { ResolvedMedia } from "@/data/lessons";

type ResolveOptions = {
  fingerspellTarget?: string;
  isProperName?: boolean;
};

type VideoCandidate = {
  url: string;
  source: "SignASL Live" | "Handspeak" | "Wikimedia Commons";
};

type WikimediaPage = {
  title?: string;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    mime?: string;
  }>;
};

const mediaCache = new Map<string, ResolvedMedia>();
const letterImageCache = new Map<string, Promise<string | null>>();
const maximumCacheEntries = 512;
const allowedMediaDomains = ["signasl.org", "signbsl.com", "handspeak.com", "wikimedia.org"];
const userAgent = "Mozilla/5.0 (compatible; SignMentor/1.0; +https://signmentor.ai)";

function normalizeGloss(gloss: string): string {
  return gloss.trim().replace(/\s+/g, " ").toUpperCase();
}

function slugifyGloss(gloss: string): string {
  return gloss.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function supportedVideoUrl(value: string, pageUrl: string): string | null {
  try {
    const url = new URL(value.trim().replace(/&amp;/gi, "&"), pageUrl);
    const isAllowedDomain = allowedMediaDomains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    const isVideo = /\.(mp4|webm)$/i.test(url.pathname);
    if (url.protocol !== "https:" || url.username || url.password || !isAllowedDomain || !isVideo) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function extractVideoUrl(html: string, pageUrl: string): string | null {
  const attributes = html.matchAll(/(?:src|contentURL|content)\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/gi);
  for (const match of attributes) {
    const value = match[1] ?? match[2] ?? match[3];
    if (!value || !/\.(mp4|webm)(?:[?#]|$)/i.test(value)) continue;
    const url = supportedVideoUrl(value, pageUrl);
    if (url) return url;
  }

  const directUrl = html.match(/(?:https?:)?\/\/[^"'<> \t\r\n]+\.?(?:mp4|webm)(?:[?#][^"'<> \t\r\n]*)?/i)?.[0];
  return directUrl ? supportedVideoUrl(directUrl, pageUrl) : null;
}

async function fetchDictionaryVideo(pageUrl: string, source: VideoCandidate["source"]): Promise<VideoCandidate | null> {
  try {
    const response = await fetch(pageUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": userAgent,
        Referer: "https://www.signasl.org/"
      },
      signal: AbortSignal.timeout(4000),
      cache: "no-store"
    });
    if (!response.ok) return null;
    const html = await response.text();
    const url = extractVideoUrl(html, response.url || pageUrl);
    return url ? { url, source } : null;
  } catch {
    return null;
  }
}

async function searchWikimediaVideo(slug: string): Promise<VideoCandidate | null> {
  const apiUrl = new URL("https://commons.wikimedia.org/w/api.php");
  apiUrl.search = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: `ASL ${slug} filetype:video`,
    gsrnamespace: "6",
    gsrlimit: "10",
    prop: "imageinfo",
    iiprop: "url|mime",
    format: "json"
  }).toString();

  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(5000),
      cache: "no-store"
    });
    if (!response.ok) return null;
    const data = await response.json() as { query?: { pages?: Record<string, WikimediaPage> } };
    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      const url = info?.url ? supportedVideoUrl(info.url, "https://commons.wikimedia.org/") : null;
      if (url && (info?.mime?.startsWith("video/") || /\.(mp4|webm)$/i.test(new URL(url).pathname))) {
        return { url, source: "Wikimedia Commons" };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function cacheResult(key: string, result: ResolvedMedia): ResolvedMedia {
  if (mediaCache.size >= maximumCacheEntries) {
    const oldestKey = mediaCache.keys().next().value;
    if (oldestKey) mediaCache.delete(oldestKey);
  }
  mediaCache.set(key, result);
  return result;
}

function proxyStreamUrl(url: string): string {
  return `/api/video-stream?${new URLSearchParams({ url })}`;
}

function letterFromTitle(title: string): string | null {
  const match = title.match(/(?:ASL[_ ]letter[_ ]|ASL[_ ]|letter[_ ])([A-Z])(?:[_. ]|$)/i);
  return match?.[1]?.toUpperCase() ?? null;
}

function commonsImageUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const isWikimediaHost = url.hostname === "wikimedia.org" || url.hostname.endsWith(".wikimedia.org");
    return url.protocol === "https:" && isWikimediaHost ? url.toString() : null;
  } catch {
    return null;
  }
}

async function requestExactLetterImages(letters: string[]): Promise<Record<string, string>> {
  const images: Record<string, string> = {};
  const titleToLetter = new Map<string, string>();
  const titles = letters.flatMap((letter) => {
    const candidates = [
      `File:ASL_letter_${letter}.jpg`,
      `File:ASL_letter_${letter}.svg`,
      `File:ASL letter ${letter}.jpg`,
      `File:ASL letter ${letter}.svg`
    ];
    for (const title of candidates) titleToLetter.set(title.toLowerCase(), letter);
    return candidates;
  });

  for (let offset = 0; offset < titles.length; offset += 45) {
    const batch = titles.slice(offset, offset + 45);
    const apiUrl = new URL("https://commons.wikimedia.org/w/api.php");
    apiUrl.search = new URLSearchParams({
      action: "query",
      titles: batch.join("|"),
      prop: "imageinfo",
      iiprop: "url",
      iiurlwidth: "360",
      format: "json"
    }).toString();

    try {
      const response = await fetch(apiUrl, {
        headers: { Accept: "application/json", "User-Agent": userAgent },
        signal: AbortSignal.timeout(5000),
        cache: "no-store"
      });
      if (!response.ok) continue;
      const data = await response.json() as {
        query?: {
          pages?: Record<string, WikimediaPage>;
          normalized?: Array<{ from: string; to: string }>;
          redirects?: Array<{ from: string; to: string }>;
        };
      };
      const aliasToLetter = new Map(titleToLetter);
      for (const alias of [...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])]) {
        const letter = aliasToLetter.get(alias.from.toLowerCase()) ?? aliasToLetter.get(alias.to.toLowerCase());
        if (letter) {
          aliasToLetter.set(alias.from.toLowerCase(), letter);
          aliasToLetter.set(alias.to.toLowerCase(), letter);
        }
      }
      for (const page of Object.values(data.query?.pages ?? {})) {
        if (!page.title) continue;
        const letter = aliasToLetter.get(page.title.toLowerCase()) ?? letterFromTitle(page.title);
        const imageUrl = commonsImageUrl(page.imageinfo?.[0]?.thumburl ?? page.imageinfo?.[0]?.url);
        if (letter && imageUrl) images[letter] = imageUrl;
      }
    } catch {
      continue;
    }
  }
  return images;
}

async function searchWikimediaLetterImage(letter: string): Promise<string | null> {
  const apiUrl = new URL("https://commons.wikimedia.org/w/api.php");
  apiUrl.search = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: `ASL alphabet letter ${letter} handshape fingerspelling`,
    gsrnamespace: "6",
    gsrlimit: "10",
    prop: "imageinfo",
    iiprop: "url",
    iiurlwidth: "360",
    format: "json"
  }).toString();

  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json", "User-Agent": userAgent },
      signal: AbortSignal.timeout(5000),
      cache: "no-store"
    });
    if (!response.ok) return null;
    const data = await response.json() as { query?: { pages?: Record<string, WikimediaPage> } };
    const matchingPage = Object.values(data.query?.pages ?? {}).find((page) =>
      page.title && letterFromTitle(page.title) === letter
    );
    return commonsImageUrl(matchingPage?.imageinfo?.[0]?.thumburl ?? matchingPage?.imageinfo?.[0]?.url);
  } catch {
    return null;
  }
}

function getWikimediaLetterImage(letter: string): Promise<string | null> {
  const cached = letterImageCache.get(letter);
  if (cached) return cached;
  const lookup = searchWikimediaLetterImage(letter);
  letterImageCache.set(letter, lookup);
  return lookup;
}

async function resolveLetterImages(letters: string[]): Promise<Record<string, string>> {
  const uniqueLetters = [...new Set(letters.filter((letter) => /^[A-Z]$/.test(letter)))];
  if (!uniqueLetters.length) return {};

  const images = await requestExactLetterImages(uniqueLetters);
  const unresolved = uniqueLetters.filter((letter) => !images[letter]);
  const lookups = await Promise.all(unresolved.map(async (letter) => [letter, await getWikimediaLetterImage(letter)] as const));
  for (const [letter, url] of lookups) {
    if (url) images[letter] = url;
  }
  return images;
}

async function fingerspellResult(gloss: string, word = gloss): Promise<ResolvedMedia> {
  const letters = Array.from(word.toUpperCase()).filter((letter) => /^[A-Z]$/.test(letter));
  return {
    gloss,
    type: "fingerspell",
    letters,
    letterImages: await resolveLetterImages(letters),
    source: "Wikimedia Commons"
  };
}

export async function resolveGlossMedia(glossInput: string, options: ResolveOptions = {}): Promise<ResolvedMedia> {
  const gloss = normalizeGloss(glossInput);
  const slug = slugifyGloss(gloss);
  const fingerspellTarget = options.fingerspellTarget?.trim() || (options.isProperName ? gloss : "");
  const cacheKey = `${slug}:${fingerspellTarget.toLocaleUpperCase("en-US")}`;
  const cached = mediaCache.get(cacheKey);
  if (cached) return cached;

  if (fingerspellTarget) return cacheResult(cacheKey, await fingerspellResult(gloss, fingerspellTarget));
  if (!slug) return cacheResult(cacheKey, await fingerspellResult(gloss));

  const signAsl = await fetchDictionaryVideo(`https://www.signasl.org/sign/${slug}`, "SignASL Live");
  const handspeakUrl = new URL("https://www.handspeak.com/word/search/index.php");
  handspeakUrl.searchParams.set("id", slug);
  const video = signAsl ?? await fetchDictionaryVideo(handspeakUrl.toString(), "Handspeak") ?? await searchWikimediaVideo(slug);
  if (video) {
    return cacheResult(cacheKey, {
      gloss,
      type: "video",
      streamUrl: proxyStreamUrl(video.url),
      source: video.source
    });
  }
  return cacheResult(cacheKey, await fingerspellResult(gloss));
}
