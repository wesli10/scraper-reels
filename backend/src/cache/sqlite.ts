import Database from "better-sqlite3";
import path from "path";
import fs from "fs";
import { Reel } from "../types/reel";

const DATA_DIR = process.env.DB_PATH || path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "cache.db");

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (db) return db;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS cache (
      username TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      scraped_at INTEGER NOT NULL
    )
  `);

  return db;
}

const TTL = parseInt(process.env.CACHE_TTL || "3600", 10);

export function getCached(
  username: string
): { reels: Reel[]; scraped_at: string } | null {
  const db = getDb();
  const now = Math.floor(Date.now() / 1000);

  const row = db
    .prepare("SELECT data, scraped_at FROM cache WHERE username = ?")
    .get(username) as { data: string; scraped_at: number } | undefined;

  if (!row) return null;

  if (row.scraped_at + TTL < now) {
    // Expired
    db.prepare("DELETE FROM cache WHERE username = ?").run(username);
    return null;
  }

  return {
    reels: JSON.parse(row.data),
    scraped_at: new Date(row.scraped_at * 1000).toISOString(),
  };
}

export function setCache(username: string, reels: Reel[]): void {
  const db = getDb();
  const now = Math.floor(Date.now() / 1000);

  db.prepare(
    "INSERT OR REPLACE INTO cache (username, data, scraped_at) VALUES (?, ?, ?)"
  ).run(username, JSON.stringify(reels), now);
}

export function clearCache(): void {
  const db = getDb();
  db.exec("DELETE FROM cache");
}

/** For testing: use an in-memory database */
export function useInMemoryDb(): void {
  if (db) db.close();
  db = new Database(":memory:");
  db.exec(`
    CREATE TABLE IF NOT EXISTS cache (
      username TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      scraped_at INTEGER NOT NULL
    )
  `);
}

export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
  }
}
