import { useState } from "react";

interface SearchBarProps {
  onSearch: (username: string) => void;
  isLoading: boolean;
}

export default function SearchBar({ onSearch, isLoading }: SearchBarProps) {
  const [username, setUsername] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed) onSearch(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} className="relative flex items-center w-full max-w-lg group">
      {/* @ prefix */}
      <span className="absolute left-4 text-neutral-500 text-sm font-medium pointer-events-none select-none">
        @
      </span>
      <input
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="username"
        disabled={isLoading}
        maxLength={30}
        className="w-full pl-8 pr-28 py-3.5 rounded-xl bg-neutral-900 border border-neutral-700/60 text-white text-sm placeholder-neutral-600 focus:outline-none focus:border-coral-500/50 focus:ring-1 focus:ring-coral-500/25 disabled:opacity-40 transition-all"
      />
      <button
        type="submit"
        disabled={isLoading || !username.trim()}
        className="absolute right-2 px-5 py-2 rounded-lg bg-gradient-to-r from-coral-500 to-amber-400 text-sm font-medium text-neutral-900 hover:opacity-90 focus:outline-none disabled:opacity-30 disabled:cursor-not-allowed transition-opacity"
      >
        {isLoading ? (
          <span className="flex items-center gap-2">
            <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Buscando
          </span>
        ) : (
          "Buscar"
        )}
      </button>
    </form>
  );
}
