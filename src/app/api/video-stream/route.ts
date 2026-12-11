import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedDomains = ["signasl.org", "signbsl.com", "handspeak.com", "wikimedia.org"];
const userAgent = "Mozilla/5.0 (compatible; SignMentor/1.0; +https://signmentor.ai)";

function isAllowedVideoUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    const allowedHost = allowedDomains.some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    if (url.protocol !== "https:" || url.username || url.password || !allowedHost || !/\.(mp4|webm)$/i.test(url.pathname)) {
      return null;
    }
    return url;
  } catch {
    return null;
  }
}

async function fetchStream(url: URL, range: string | null, signal: AbortSignal): Promise<Response> {
  let currentUrl = url;
  for (let redirectCount = 0; redirectCount <= 3; redirectCount++) {
    const headers = new Headers({
      Accept: "video/mp4,video/webm,video/*;q=0.9,*/*;q=0.1",
      Referer: "https://www.signasl.org/",
      "User-Agent": userAgent
    });
    if (range) headers.set("Range", range);

    const response = await fetch(currentUrl, { headers, signal, redirect: "manual", cache: "no-store" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;

    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || redirectCount === 3) throw new Error("The video source redirected too many times.");
    const redirectedUrl = isAllowedVideoUrl(new URL(location, currentUrl).toString());
    if (!redirectedUrl) throw new Error("The video source redirected to an untrusted host.");
    currentUrl = redirectedUrl;
  }
  throw new Error("The video source could not be reached.");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sourceUrl = searchParams.get("url");
  if (!sourceUrl || sourceUrl.length > 4096) {
    return NextResponse.json({ error: "A video URL is required." }, { status: 400 });
  }
  const videoUrl = isAllowedVideoUrl(sourceUrl);
  if (!videoUrl) {
    return NextResponse.json({ error: "The video URL must be a supported HTTPS media source." }, { status: 400 });
  }

  const range = request.headers.get("range");
  if (range && !/^bytes=\d*-\d*$/.test(range)) {
    return NextResponse.json({ error: "Only a single byte range is supported." }, { status: 416 });
  }

  try {
    const upstream = await fetchStream(videoUrl, range, request.signal);
    if (upstream.status !== 200 && upstream.status !== 206 && upstream.status !== 416) {
      await upstream.body?.cancel();
      return NextResponse.json({ error: "The video source could not provide a playable stream." }, { status: 502 });
    }
    const sourceType = upstream.headers.get("content-type")?.split(";")[0].trim();
    const contentType = sourceType?.startsWith("video/")
      ? sourceType
      : videoUrl.pathname.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600"
    });
    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    if (contentLength) headers.set("Content-Length", contentLength);
    if (contentRange) headers.set("Content-Range", contentRange);
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    console.error("Video proxy request failed.", error);
    return NextResponse.json({ error: "The video stream could not be loaded." }, { status: 502 });
  }
}
