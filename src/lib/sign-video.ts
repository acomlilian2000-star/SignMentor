import type { ResolvedMedia } from "@/data/lessons";

type ResolveOptions = {
  fingerspellTarget?: string;
  isProperName?: boolean;
};

const mediaCache = new Map<string, ResolvedMedia>();
const dictionaryOrigin = "https://www.signasl.org";
const maximumCacheEntries = 512;

function normalizeGloss(gloss: string): string {
  return gloss.trim().replace(/\s+/g, " ").toUpperCase();
}

function slugifyGloss(gloss: string): string {
  return gloss.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function fingerspellResult(gloss: string, word = gloss): ResolvedMedia {
  return {
    gloss,
    type: "fingerspell",
    letters: Array.from(word.toUpperCase())
  };
}

function isMp4Url(value: string): boolean {
  return /\.mp4(?:[?#]|$)/i.test(value);
}

function absoluteVideoUrl(value: string, pageUrl: string): string | null {
  try {
    const url = new URL(value.trim().replace(/&amp;/gi, "&"), pageUrl);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || !isMp4Url(url.href)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function extractMp4(html: string, pageUrl: string): string | null {
  const sourceTags = html.match(/<source\b[^>]*>/gi) ?? [];
  for (const tag of sourceTags) {
    const match = tag.match(/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i);
    const source = match?.[1] ?? match?.[2] ?? match?.[3];
    if (!source || !isMp4Url(source)) continue;
    const url = absoluteVideoUrl(source, pageUrl);
    if (url) return url;
  }

  const directUrl = html.match(/(?:https?:)?\/\/[^"'<> \t\r\n]+\.mp4(?:[?#][^"'<> \t\r\n]*)?|\/[^"'<> \t\r\n]*\.mp4(?:[?#][^"'<> \t\r\n]*)?/i)?.[0];
  return directUrl ? absoluteVideoUrl(directUrl, pageUrl) : null;
}

function cacheResult(key: string, result: ResolvedMedia): ResolvedMedia {
  if (mediaCache.size >= maximumCacheEntries) {
    const oldestKey = mediaCache.keys().next().value;
    if (oldestKey) mediaCache.delete(oldestKey);
  }
  mediaCache.set(key, result);
  return result;
}

export async function resolveGlossMedia(glossInput: string, options: ResolveOptions = {}): Promise<ResolvedMedia> {
  const gloss = normalizeGloss(glossInput);
  const slug = slugifyGloss(gloss);
  const fingerspellTarget = options.fingerspellTarget?.trim() || (options.isProperName ? gloss : "");
  const cacheKey = `${slug}:${fingerspellTarget.toLocaleUpperCase("en-US")}`;
  const cached = mediaCache.get(cacheKey);
  if (cached) return cached;

  if (fingerspellTarget) {
    return cacheResult(cacheKey, fingerspellResult(gloss, fingerspellTarget));
  }
  if (!slug) return cacheResult(cacheKey, fingerspellResult(gloss));

  const pageUrl = `${dictionaryOrigin}/sign/${slug}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(pageUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "Mozilla/5.0 (compatible; SignMentor/1.0; +https://signmentor.ai)"
      },
      signal: controller.signal,
      cache: "no-store"
    });
    if (!response.ok) return cacheResult(cacheKey, fingerspellResult(gloss));
    const html = await response.text();
    const videoUrl = extractMp4(html, pageUrl);
    if (!videoUrl) return cacheResult(cacheKey, fingerspellResult(gloss));
    return cacheResult(cacheKey, {
      gloss,
      type: "video",
      videoUrl,
      source: "SignASL Live"
    });
  } catch {
    return cacheResult(cacheKey, fingerspellResult(gloss));
  } finally {
    clearTimeout(timeout);
  }
}

export function normalizeVideoGloss(gloss: string): string {
  return normalizeGloss(gloss);
}
