import { Reel } from "../types/reel";
import ReelCard from "./ReelCard";

interface ReelGridProps {
  reels: Reel[];
  username: string;
  scrapedAt: string;
  fromCache: boolean;
}

export default function ReelGrid({ reels, username, scrapedAt, fromCache }: ReelGridProps) {
  const totalViews = reels.reduce((sum, r) => sum + r.views, 0);
  const totalLikes = reels.reduce((sum, r) => sum + r.likes, 0);
  const totalComments = reels.reduce((sum, r) => sum + r.comments, 0);

  function formatCompact(n: number): string {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
    return n.toString();
  }

  return (
    <div className="w-full max-w-6xl">
      {/* Profile header bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 pb-6 border-b border-neutral-800/50">
        <div>
          <h2 className="font-serif text-3xl text-white">
            @{username}
          </h2>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-xs text-neutral-500">
              {reels.length} reels
            </span>
            <span className="text-neutral-700">·</span>
            <span className="text-xs text-neutral-500">
              {new Date(scrapedAt).toLocaleString("pt-BR")}
            </span>
            {fromCache && (
              <>
                <span className="text-neutral-700">·</span>
                <span className="text-[10px] tracking-wider uppercase text-neutral-600 bg-neutral-900 px-2 py-0.5 rounded-full border border-neutral-800/50">
                  cache
                </span>
              </>
            )}
          </div>
        </div>

        {/* Aggregate stats */}
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="text-lg font-medium text-white tabular-nums">{formatCompact(totalViews)}</p>
            <p className="text-[10px] uppercase tracking-wider text-neutral-600">views</p>
          </div>
          <div className="w-px h-8 bg-neutral-800" />
          <div className="text-right">
            <p className="text-lg font-medium text-white tabular-nums">{formatCompact(totalLikes)}</p>
            <p className="text-[10px] uppercase tracking-wider text-neutral-600">likes</p>
          </div>
          <div className="w-px h-8 bg-neutral-800" />
          <div className="text-right">
            <p className="text-lg font-medium text-white tabular-nums">{formatCompact(totalComments)}</p>
            <p className="text-[10px] uppercase tracking-wider text-neutral-600">comments</p>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {reels.map((reel, i) => (
          <div
            key={reel.id}
            className="animate-card-enter"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <ReelCard reel={reel} />
          </div>
        ))}
      </div>
    </div>
  );
}
