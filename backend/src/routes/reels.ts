import { Router, Request, Response } from "express";
import { getCached, setCache } from "../cache/sqlite";
import {
  scrapeReels,
  ProfileNotFoundError,
  ProfilePrivateError,
} from "../scraper/instagram";

const router = Router();

const USERNAME_REGEX = /^[a-zA-Z0-9._]{1,30}$/;

// Simple in-memory rate limiter: max 10 requests per minute
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60_000;
const RATE_LIMIT_MAX = 10;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) || [];
  const recent = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW);
  rateLimitMap.set(ip, recent);

  if (recent.length >= RATE_LIMIT_MAX) return true;

  recent.push(now);
  return false;
}

router.get(
  "/:username",
  async (req: Request<{ username: string }>, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";

    if (isRateLimited(ip)) {
      res.status(429).json({ error: "Too many requests. Try again later." });
      return;
    }

    const { username } = req.params;

    if (!USERNAME_REGEX.test(username)) {
      res.status(400).json({ error: "Invalid username format" });
      return;
    }

    // Check cache first
    const cached = getCached(username);
    if (cached) {
      res.json({
        username,
        scraped_at: cached.scraped_at,
        from_cache: true,
        reels: cached.reels,
      });
      return;
    }

    // Scrape
    try {
      const reels = await scrapeReels(username);
      setCache(username, reels);

      res.json({
        username,
        scraped_at: new Date().toISOString(),
        from_cache: false,
        reels,
      });
    } catch (error) {
      if (error instanceof ProfileNotFoundError) {
        res
          .status(404)
          .json({ error: "Profile not found or does not exist" });
        return;
      }
      if (error instanceof ProfilePrivateError) {
        res.status(404).json({ error: "Profile is private" });
        return;
      }

      console.error("Scraper error:", error);
      res.status(500).json({ error: "Failed to scrape reels. Try again later." });
    }
  }
);

export { router as reelsRouter };
