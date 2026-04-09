import { execFile } from "child_process";
import { Reel } from "../types/reel";

// --- Config ---

const MOBILE_USER_AGENT = process.env.IG_USER_AGENT || "Instagram 275.0.0.27.98 Android";
const MOBILE_APP_ID = process.env.IG_APP_ID || "567067343352427";

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
];

function randomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelay(min = 1000, max = 3000): Promise<void> {
  return delay(min + Math.random() * (max - min));
}

// --- Types ---

interface ClipsItem {
  media: {
    code?: string;
    shortcode?: string;
    product_type?: string;
    play_count?: number;
    like_count?: number;
    comment_count?: number;
    taken_at?: number;
    image_versions2?: {
      candidates?: Array<{ url: string; width: number; height: number }>;
    };
    caption?: { text?: string } | null;
    has_shared_to_fb?: number;
    clips_metadata?: {
      is_shared_to_fb?: boolean;
    };
    fb_like_count?: number;
    fb_play_count?: number;
  };
}

// --- Step 1: Get user_id from web_profile_info ---

// Node.js native fetch (undici) gets blocked by Instagram's TLS fingerprinting.
// curl has a browser-like TLS fingerprint and bypasses this.
function curlJson(url: string, headers: Record<string, string>): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = ["-s", "-L", "--max-time", "15"];
    for (const [k, v] of Object.entries(headers)) {
      args.push("-H", `${k}: ${v}`);
    }
    args.push(url);

    execFile("curl", args, { maxBuffer: 5 * 1024 * 1024 }, (err, stdout) => {
      if (err) return reject(new Error(`curl failed: ${err.message}`));
      resolve(stdout);
    });
  });
}

async function fetchUserId(username: string): Promise<string> {
  const url = `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`;
  const text = await curlJson(url, {
    "User-Agent": MOBILE_USER_AGENT,
    "X-IG-App-ID": MOBILE_APP_ID,
    Accept: "*/*",
  });

  if (!text || text.includes("Page Not Found")) {
    throw new ProfileNotFoundError(username);
  }

  let json: {
    data?: {
      user?: {
        id?: string;
        is_private?: boolean;
      } | null;
    };
    message?: string;
  };

  try {
    json = JSON.parse(text);
  } catch {
    // Check if it's an error response
    if (text.includes("Please wait")) {
      throw new Error("Rate limited by Instagram. Try again in a few minutes.");
    }
    throw new Error(`Invalid response from Instagram: ${text.slice(0, 200)}`);
  }

  if (json.message === "useragent mismatch") {
    throw new Error("Instagram rejected the request (useragent mismatch)");
  }

  const user = json?.data?.user;
  if (!user || !user.id) {
    throw new ProfileNotFoundError(username);
  }

  if (user.is_private) {
    throw new ProfilePrivateError(username);
  }

  console.log(`[scraper] fetched user_id for ${username}: ${user.id}`);
  return user.id;
}

// --- Step 2: Fetch reels from mobile clips API ---

async function fetchClips(
  userId: string,
  maxId?: string
): Promise<{ items: ClipsItem[]; nextMaxId: string | null }> {
  const body = new URLSearchParams();
  body.set("target_user_id", userId);
  body.set("page_size", "12");
  body.set("include_feed_video", "true");
  if (maxId) body.set("max_id", maxId);

  const res = await fetch("https://i.instagram.com/api/v1/clips/user/", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": MOBILE_USER_AGENT,
      "X-IG-App-ID": MOBILE_APP_ID,
    },
    body: body.toString(),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.log(`[scraper] clips API failed: ${res.status} — ${text.slice(0, 200)}`);
    throw new Error(`Clips API failed with status ${res.status}`);
  }

  const json = (await res.json()) as {
    items?: ClipsItem[];
    paging_info?: { max_id?: string; more_available?: boolean };
  };

  const items = json.items || [];
  const paging = json.paging_info;
  const nextMaxId =
    paging?.more_available && paging?.max_id ? paging.max_id : null;

  return { items, nextMaxId };
}

// --- Main scraper ---

export async function scrapeReels(username: string): Promise<Reel[]> {
  const TARGET = 20;

  // Step 1: Get user_id
  const userId = await fetchUserId(username);

  // Step 2: Fetch reels with pagination
  const allReels: Reel[] = [];
  const seenIds = new Set<string>();
  let cursor: string | undefined;

  for (let page = 1; page <= 5; page++) {
    const { items, nextMaxId } = await fetchClips(userId, cursor);

    for (const item of items) {
      const m = item.media;
      const code = m.code || m.shortcode || "";
      if (!code || seenIds.has(code)) continue;
      
      seenIds.add(code);
      allReels.push({
        id: code,
        url: `https://www.instagram.com/reel/${code}/`,
        thumbnail_url: m.image_versions2?.candidates?.[0]?.url || "",
        caption: m.caption?.text || "",
        is_shared_to_fb: m.clips_metadata?.is_shared_to_fb === true || m.has_shared_to_fb === 1,
        fb_likes: m.fb_like_count || 0,
        fb_views: m.fb_play_count || 0,
        published_at: m.taken_at
          ? new Date(m.taken_at * 1000).toISOString()
          : new Date().toISOString(),
        views: m.play_count || 0,
        likes: m.like_count || 0,
        comments: m.comment_count || 0,
      });
    }

    console.log(
      `[scraper] page ${page}: +${items.length} items (total reels: ${allReels.length})${
        nextMaxId ? ` cursor=${nextMaxId.slice(0, 20)}...` : " (last page)"
      }`
    );

    if (allReels.length >= TARGET) break;
    if (!nextMaxId) break;

    cursor = nextMaxId;
    await randomDelay(1500, 3000);
  }

  console.log(`[scraper] FINAL: ${allReels.length} reels for ${username}`);
  return allReels.slice(0, TARGET);
}

// --- Utilities ---

export function parseMetricValue(value: string): number {
  if (!value || value === "0") return 0;

  const cleaned = value.trim().toLowerCase().replace(/,/g, "");

  const multipliers: Record<string, number> = {
    k: 1_000,
    m: 1_000_000,
    b: 1_000_000_000,
  };

  for (const [suffix, multiplier] of Object.entries(multipliers)) {
    if (cleaned.endsWith(suffix)) {
      const num = parseFloat(cleaned.slice(0, -1));
      return isNaN(num) ? 0 : Math.round(num * multiplier);
    }
  }

  const num = parseInt(cleaned, 10);
  return isNaN(num) ? 0 : num;
}

// --- Error classes ---

export class ProfileNotFoundError extends Error {
  constructor(username: string) {
    super(`Profile not found: ${username}`);
    this.name = "ProfileNotFoundError";
  }
}

export class ProfilePrivateError extends Error {
  constructor(username: string) {
    super(`Profile is private: ${username}`);
    this.name = "ProfilePrivateError";
  }
}
