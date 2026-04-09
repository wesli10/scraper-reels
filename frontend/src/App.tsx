import { useState } from "react";
import SearchBar from "./components/SearchBar";
import ReelGrid from "./components/ReelGrid";
import { ScrapeResult } from "./types/reel";

type AppState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: ScrapeResult };

export default function App() {
  const [state, setState] = useState<AppState>({ status: "idle" });

  const handleSearch = async (username: string) => {
    setState({ status: "loading" });

    try {
      const res = await fetch(`/api/reels/${encodeURIComponent(username)}`);
      const json = await res.json();

      if (!res.ok) {
        setState({ status: "error", message: json.error || "Erro desconhecido" });
        return;
      }

      setState({ status: "success", data: json });
    } catch {
      setState({ status: "error", message: "Falha na conexão com o servidor" });
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center px-4 py-16 sm:py-20 z-10">
      {/* Ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-coral-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="mb-10 text-center">
        <h1 className="font-serif text-5xl sm:text-6xl text-gradient leading-tight tracking-tight">
          Reels Scraper
        </h1>
        <p className="mt-3 text-sm text-neutral-500 tracking-wide uppercase">
          Explore os 20 reels mais recentes de qualquer perfil público
        </p>
      </header>

      {/* Search */}
      <SearchBar onSearch={handleSearch} isLoading={state.status === "loading"} />

      {/* Content */}
      <main className="mt-12 w-full flex flex-col items-center">
        {state.status === "loading" && (
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 rounded-full border-2 border-coral-500/30 border-t-coral-500 animate-spin animate-pulse-glow" />
            <p className="text-neutral-500 text-sm">
              Buscando reels, isso pode levar alguns segundos...
            </p>
          </div>
        )}

        {state.status === "error" && (
          <div className="bg-red-950/40 border border-red-900/50 rounded-xl px-6 py-4 max-w-md text-center backdrop-blur-sm">
            <p className="text-red-400 text-sm">{state.message}</p>
          </div>
        )}

        {state.status === "success" && state.data.reels.length === 0 && (
          <p className="text-neutral-500 text-sm">Nenhum reel encontrado para este perfil.</p>
        )}

        {state.status === "success" && state.data.reels.length > 0 && (
          <ReelGrid
            reels={state.data.reels}
            username={state.data.username}
            scrapedAt={state.data.scraped_at}
            fromCache={state.data.from_cache}
          />
        )}

        {state.status === "idle" && (
          <div className="mt-8 text-center max-w-xs">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-neutral-900 border border-neutral-800/50 flex items-center justify-center">
              <svg className="w-7 h-7 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
              </svg>
            </div>
            <p className="text-neutral-600 text-xs leading-relaxed">
              Digite o username de um perfil público do Instagram acima para visualizar seus reels
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
