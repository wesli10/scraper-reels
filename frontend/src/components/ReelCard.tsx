import { useState } from "react";
import { Reel } from "../types/reel";

interface ReelCardProps {
  reel: Reel;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "K";
  return n.toString();
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
  });
}

export default function ReelCard({ reel }: ReelCardProps) {
  const [showCaption, setShowCaption] = useState(false);

  return (
    <div className="card-hover group rounded-xl overflow-hidden bg-neutral-900 border border-neutral-800/40">
      {/* Thumbnail */}
      <a href={reel.url} target="_blank" rel="noopener noreferrer" className="block">
        <div className="relative aspect-[9/16] bg-neutral-950 overflow-hidden">
          {reel.thumbnail_url ? (
            <img
              src={reel.thumbnail_url}
              alt={`Reel ${reel.id}`}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-neutral-700">
              <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          )}

          {/* Dark gradient overlay at bottom */}
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent" />

          {/* Metrics overlay */}
          <div className="absolute bottom-2 inset-x-2 flex items-center justify-between text-[11px] text-white/90">
            <div className="flex items-center gap-2.5">
              {reel.views > 0 && (
                <span className="flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  {formatNumber(reel.views)}
                </span>
              )}
              {reel.likes > 0 && (
                <span className="flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                  {formatNumber(reel.likes)}
                </span>
              )}
              {reel.comments > 0 && (
                <span className="flex items-center gap-1">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2v10z" />
                  </svg>
                  {formatNumber(reel.comments)}
                </span>
              )}
            </div>
            <span className="text-white/50">{formatDate(reel.published_at)}</span>
          </div>

          {/* FB cross-post indicator on thumbnail */}
          {reel.is_shared_to_fb && (
            <div className="absolute top-2 right-2 flex items-center gap-1.5 bg-[#1877F2] backdrop-blur-sm rounded-lg px-2 py-1 shadow-lg shadow-blue-500/20">
              <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              <span className="text-[10px] font-semibold text-white">Cross-post</span>
            </div>
          )}
        </div>
      </a>

      {/* Caption + FB metrics */}
      <div className="px-3 py-2.5 space-y-2">
        {reel.caption && (
          <div>
            <p className={`text-xs text-neutral-400 leading-relaxed ${showCaption ? "" : "line-clamp-2"}`}>
              {reel.caption}
            </p>
            {reel.caption.length > 80 && (
              <button
                onClick={() => setShowCaption(!showCaption)}
                className="text-[11px] text-coral-400 hover:text-coral-500 mt-1 transition-colors"
              >
                {showCaption ? "ver menos" : "ver mais"}
              </button>
            )}
          </div>
        )}

        {reel.is_shared_to_fb && (
          <div className="rounded-lg bg-[#1877F2]/10 border border-[#1877F2]/20 px-3 py-2">
            <div className="flex items-center gap-1.5 mb-1.5">
              <svg className="w-3.5 h-3.5 text-[#1877F2]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
              <span className="text-[11px] font-medium text-[#1877F2]">Compartilhado no Facebook</span>
            </div>
            {(reel.fb_views > 0 || reel.fb_likes > 0) && (
              <div className="flex items-center gap-3 text-[11px] text-neutral-300">
                {reel.fb_views > 0 && (
                  <span className="flex items-center gap-1">
                    <svg className="w-3 h-3 text-neutral-500" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    {formatNumber(reel.fb_views)}
                  </span>
                )}
                {reel.fb_likes > 0 && (
                  <span className="flex items-center gap-1">
                    <svg className="w-3 h-3 text-neutral-500" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                    {formatNumber(reel.fb_likes)}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
