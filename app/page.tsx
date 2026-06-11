"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";

// Dynamically import the HlsPlayer to prevent server-side rendering issues
const HlsPlayer = dynamic(() => import("@/components/HlsPlayer"), {
  ssr: false,
  loading: () => (
    <div className="w-full aspect-video flex flex-col items-center justify-center bg-zinc-950 border border-zinc-800 rounded-2xl">
      <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
      <span className="text-zinc-400 text-xs font-medium mt-4">
        Loading Player Engine...
      </span>
    </div>
  ),
});

interface Channel {
  id: string;
  name: string;
  category: string;
  url: string;
  logo: string;
  description: string;
  viewers: string;
}

// Chat interfaces removed

const FALLBACK_CHANNEL: Channel = {
  id: "channel-0",
  name: "T Sports (720p)",
  category: "Bangla TV (Public)",
  url: "https://tvsen7.aynaott.com/tsports-hd/index.m3u8",
  logo: "https://i.imgur.com/2JzlorD.png",
  description:
    "Live public CDN stream of T Sports (720p). High browser compatibility.",
  viewers: "13K",
};

const CATEGORY_ICONS: Record<string, string> = {
  "Bangla TV (Public)": "🇧🇩",
  "News (Public)": "📰",
  "Sports (Public)": "⚽",
  "Music (Public)": "🎵",
  "Infotainment & English": "🌍",
  "Hindi & Indian (Public)": "🇮🇳",
  Devotional: "✨",
  "BDIX - Bangla TV": "🇧🇩 🔌",
  "BDIX - Sports": "⚽ 🔌",
  "BDIX - News": "📰 🔌",
  "BDIX - Music": "🎵 🔌",
  "BDIX - Infotainment": "🌍 🔌",
  "BDIX - Regional": "📡 🔌",
  Favorites: "⭐",
};

// Chat simulation constants removed

export default function Home() {
  // Channel lists & active stream
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] =
    useState<Channel>(FALLBACK_CHANNEL);
  const [customUrl, setCustomUrl] = useState("");
  const [loading, setLoading] = useState(true);

  // Guide Navigation & EPG State
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCategory, setExpandedCategory] = useState<string | null>(
    "Bangla TV (Public)",
  );
  const [visibleLimit, setVisibleLimit] = useState<Record<string, number>>({});
  const [favorites, setFavorites] = useState<string[]>([]);

  // Fetch parsed channels from the generated channels.json file
  useEffect(() => {
    fetch("/channels.json?t=" + Date.now(), { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load channel guide");
        return res.json();
      })
      .then((data: Channel[]) => {
        setChannels(data);
        // Default play T Sports (720p) if present, otherwise fallback
        const defaultChan = data.find(
          (ch) =>
            ch.id === "channel-0" ||
            ch.name.toLowerCase().includes("t sports"),
        );
        const activeDefault = defaultChan || (data.length > 0 ? data[0] : FALLBACK_CHANNEL);

        setSelectedChannel(activeDefault);
        setExpandedCategory(activeDefault.category);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Guide fetch error:", err);
        setLoading(false);
      });
  }, []);

  // Fetch favorites from localStorage
  useEffect(() => {
    const savedFavs = localStorage.getItem("aura_tv_favorites");
    if (savedFavs) {
      try {
        setFavorites(JSON.parse(savedFavs));
      } catch (e) {
        console.error("Failed parsing favorites", e);
      }
    }
  }, []);



  const handleCustomUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;

    try {
      new URL(customUrl);
    } catch (_) {
      alert(
        "Please enter a valid absolute URL starting with http:// or https://",
      );
      return;
    }

    const newChannel: Channel = {
      id: `custom-${Date.now()}`,
      name: customUrl.split("/").pop() || "Custom Stream",
      category: "User Custom Stream",
      url: customUrl.trim(),
      logo: "🔗",
      description: `User-provided custom stream: ${customUrl}`,
      viewers: "1",
    };

    setSelectedChannel(newChannel);
    setCustomUrl("");
  };

  // Chat messaging functions removed

  const toggleFavorite = (channelId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    let updated: string[];
    if (favorites.includes(channelId)) {
      updated = favorites.filter((id) => id !== channelId);
    } else {
      updated = [...favorites, channelId];
    }
    setFavorites(updated);
    localStorage.setItem("aura_tv_favorites", JSON.stringify(updated));
  };

  // Channel grouping & filtering
  const favoriteChannels = channels.filter((ch) => favorites.includes(ch.id));
  const categoriesList = [
    "Bangla TV (Public)",
    "News (Public)",
    "Sports (Public)",
    "Music (Public)",
    "Infotainment & English",
    "Hindi & Indian (Public)",
    "Devotional",
    "BDIX - Bangla TV",
    "BDIX - Sports",
    "BDIX - News",
    "BDIX - Music",
    "BDIX - Infotainment",
    "BDIX - Regional",
  ];

  // Perform search filter if active
  const filteredChannels = searchQuery.trim()
    ? channels.filter(
        (ch) =>
          ch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ch.category.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : [];

  const handleToggleCategory = (cat: string) => {
    setExpandedCategory(expandedCategory === cat ? null : cat);
  };

  const incrementLimit = (cat: string) => {
    setVisibleLimit((prev) => ({
      ...prev,
      [cat]: (prev[cat] || 40) + 40,
    }));
  };

  return (
    <div className="relative min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans overflow-x-hidden selection:bg-indigo-500/30">
      {/* GLOW DECORATIONS */}
      <div
        className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-gradient-to-tr from-indigo-900/40 to-violet-800/40 blur-[150px] rounded-full pointer-events-none -z-10 animate-pulse"
        style={{ animationDuration: "8s" }}
      />
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-gradient-to-br from-cyan-900/30 to-blue-900/30 blur-[150px] rounded-full pointer-events-none -z-10 animate-pulse"
        style={{ animationDuration: "12s" }}
      />

      {/* HEADER SECTION */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.5}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-white via-zinc-200 to-indigo-400 bg-clip-text text-transparent">
              AURA LIVE TV
            </h1>
            <p className="text-[10px] text-zinc-500 font-semibold tracking-widest uppercase">
              Streaming Center
            </p>
          </div>
        </div>

        <div className="text-xs font-semibold text-zinc-400 px-3 py-1.5 rounded-full border border-zinc-800 bg-zinc-900/40">
          {new Date().toLocaleDateString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
          })}
        </div>
      </header>

      {/* MAIN LAYOUT */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: Player & Metadata */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Dynamic Video Player */}
          <HlsPlayer src={selectedChannel.url} title={selectedChannel.name} />

          {/* Stream details */}
          <div className="p-6 rounded-2xl border border-zinc-900 bg-zinc-900/30 backdrop-blur-md flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-2.5 py-1 rounded-md">
                  {selectedChannel.category}
                </span>
                <h2 className="text-xl font-bold mt-2.5 text-white tracking-tight">
                  {selectedChannel.name}
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {selectedChannel.category.includes("BDIX") && (
                  <span className="text-[10px] font-bold text-amber-400 border border-amber-400/20 bg-amber-400/5 px-2.5 py-1 rounded-md animate-pulse">
                    BDIX LOCAL ISP ONLY
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-zinc-400 leading-relaxed border-t border-zinc-900/80 pt-4">
              {selectedChannel.description ||
                `Live broadcast of ${selectedChannel.name} channel.`}
            </p>

            {/* Diagnostics tip about BDIX */}
            {selectedChannel.category.includes("BDIX") && (
              <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 text-xs text-amber-200/80 leading-relaxed">
                <strong>💡 Note on BDIX Streams</strong>: This channel stream is
                hosted on a private Bangladesh Internet Exchange peering node
                (BDIX). It is extremely fast, but requires that your ISP Peers
                with BDIX. If this stream stalls, try switching to a{" "}
                <strong>Public</strong> CDN category stream in the Guide.
              </div>
            )}

            {/* Custom URL Input Panel */}
            <div className="mt-2 p-5 rounded-xl border border-indigo-500/10 bg-indigo-950/5 hover:bg-indigo-950/10 transition-colors duration-200">
              <h3 className="text-sm font-semibold text-indigo-300 flex items-center gap-2 mb-2">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                  />
                </svg>
                Stream Custom Playlist
              </h3>
              <p className="text-xs text-zinc-500 mb-3">
                Have another IPTV link or `.m3u8` playlist? Paste it below to
                run it inside the custom Hls player interface.
              </p>
              <form onSubmit={handleCustomUrlSubmit} className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://example.com/stream/index.m3u8"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  className="flex-1 px-4 py-2 text-sm bg-zinc-950 border border-zinc-800 rounded-xl focus:outline-none focus:border-indigo-500/80 focus:ring-1 focus:ring-indigo-500/40 text-white placeholder-zinc-600 transition-all"
                />
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-semibold text-xs tracking-wide uppercase rounded-xl transition-all shadow-lg shadow-indigo-500/10 hover:shadow-indigo-500/20"
                >
                  Load Stream
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sidebar (Channel Guide) */}
        <div className="flex flex-col h-[750px] rounded-2xl border border-zinc-900 bg-zinc-900/20 backdrop-blur-md overflow-hidden animate-fade-in">
          {/* Sidebar Header */}
          <div className="flex border-b border-zinc-900 bg-zinc-950/40 px-5 py-4 select-none items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
              Channel Guide
            </span>
            <span className="bg-indigo-500/20 text-indigo-300 text-[10px] px-2 py-0.5 rounded-full font-bold">
              {channels.length} Channels
            </span>
          </div>

          <div className="flex-1 flex flex-col min-h-0 bg-zinc-950/20">
            {/* Search Bar */}
            <div className="p-3 border-b border-zinc-900/80 bg-zinc-950/40">
              <div className="relative flex items-center">
                <span className="absolute left-3 text-zinc-500">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="Search 1,700+ channels..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-xs bg-zinc-900/80 border border-zinc-800 rounded-xl focus:outline-none focus:border-indigo-500 text-white placeholder-zinc-500 transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 text-zinc-500 hover:text-white text-xs border-0 bg-transparent cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Collapsible Category List */}
            <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3">
                  <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                  <span className="text-zinc-500 text-xs">
                    Loading Live Guide...
                  </span>
                </div>
              ) : searchQuery.trim() ? (
                // Rendering Search Results
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-1.5 mb-1.5 block">
                    Search Results ({filteredChannels.length})
                  </span>
                  {filteredChannels.length === 0 ? (
                    <span className="text-zinc-600 text-xs text-center py-8 block font-medium">
                      No channels match "{searchQuery}"
                    </span>
                  ) : (
                    filteredChannels
                      .slice(0, 100)
                      .map((ch) => (
                        <ChannelCard
                          key={ch.id}
                          channel={ch}
                          isActive={ch.id === selectedChannel.id}
                          isFavorite={favorites.includes(ch.id)}
                          onSelect={() => setSelectedChannel(ch)}
                          onToggleFavorite={(e) => toggleFavorite(ch.id, e)}
                        />
                      ))
                  )}
                  {filteredChannels.length > 100 && (
                    <span className="text-[10px] text-zinc-600 text-center py-2 block italic">
                      Showing first 100 matches. Refine search for more.
                    </span>
                  )}
                </div>
              ) : (
                // Standard Category View
                <>
                  {/* Favorites Category (if any exist) */}
                  {favoriteChannels.length > 0 && (
                    <div className="flex flex-col gap-1 bg-indigo-950/5 border border-indigo-500/10 rounded-xl p-2">
                      <button
                        onClick={() => handleToggleCategory("Favorites")}
                        className="w-full flex justify-between items-center text-xs font-bold text-indigo-400 py-1.5 px-1 bg-transparent border-0 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span>⭐</span>
                          <span>Favorites</span>
                          <span className="bg-indigo-500/20 text-indigo-300 text-[10px] px-2 py-0.5 rounded-full font-bold ml-1.5">
                            {favoriteChannels.length}
                          </span>
                        </div>
                        <span
                          className={`transform transition-transform duration-200 text-[10px] ${expandedCategory === "Favorites" ? "rotate-180" : ""}`}
                        >
                          ▼
                        </span>
                      </button>

                      {expandedCategory === "Favorites" && (
                        <div className="flex flex-col gap-1.5 mt-2 animate-fade-in">
                          {favoriteChannels.map((ch) => (
                            <ChannelCard
                              key={ch.id}
                              channel={ch}
                              isActive={ch.id === selectedChannel.id}
                              isFavorite={true}
                              onSelect={() => setSelectedChannel(ch)}
                              onToggleFavorite={(e) => toggleFavorite(ch.id, e)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* All Categories Accordion */}
                  {categoriesList.map((cat) => {
                    const catChannels = channels.filter(
                      (ch) => ch.category === cat,
                    );
                    if (catChannels.length === 0) return null;

                    const limit = visibleLimit[cat] || 45;
                    const isExpanded = expandedCategory === cat;
                    const renderedChannels = catChannels.slice(0, limit);

                    return (
                      <div
                        key={cat}
                        className={`flex flex-col bg-zinc-900/30 border border-zinc-900/60 rounded-xl p-2.5 hover:border-zinc-800/80 transition-colors ${cat.includes("Public") ? "shadow-sm shadow-indigo-500/5 border-indigo-950/20" : ""}`}
                      >
                        <button
                          onClick={() => handleToggleCategory(cat)}
                          className="w-full flex justify-between items-center text-xs font-bold text-zinc-300 py-1.5 px-1 bg-transparent border-0 cursor-pointer hover:text-white transition-colors animate-fade-in"
                        >
                          <div className="flex items-center gap-2">
                            <span>{CATEGORY_ICONS[cat] || "📡"}</span>
                            <span
                              className={
                                cat.includes("Public")
                                  ? "text-indigo-300 font-semibold"
                                  : ""
                              }
                            >
                              {cat}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ml-1.5 ${cat.includes("Public") ? "bg-indigo-500/20 text-indigo-300" : "bg-zinc-800/80 text-zinc-500"}`}
                            >
                              {catChannels.length}
                            </span>
                          </div>
                          <span
                            className={`transform transition-transform duration-200 text-zinc-500 text-[10px] ${isExpanded ? "rotate-180" : ""}`}
                          >
                            ▼
                          </span>
                        </button>

                        {isExpanded && (
                          <div className="flex flex-col gap-1.5 mt-3.5 animate-fade-in">
                            {renderedChannels.map((ch) => (
                              <ChannelCard
                                key={ch.id}
                                channel={ch}
                                isActive={ch.id === selectedChannel.id}
                                isFavorite={favorites.includes(ch.id)}
                                onSelect={() => setSelectedChannel(ch)}
                                onToggleFavorite={(e) =>
                                  toggleFavorite(ch.id, e)
                                }
                              />
                            ))}

                            {catChannels.length > limit && (
                              <button
                                onClick={() => incrementLimit(cat)}
                                className="mt-2 w-full py-2 bg-zinc-950/60 hover:bg-indigo-950/30 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 border border-zinc-900 hover:border-indigo-500/20 rounded-lg transition-all cursor-pointer"
                              >
                                Show More (+40 Channels)
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-zinc-900/60 bg-zinc-950/40 py-6 px-6 mt-auto text-center text-[10px] font-medium tracking-wide text-zinc-600 uppercase">
        Aura Live Streaming Service &bull; All Rights Reserved &copy;{" "}
        {new Date().getFullYear()}
      </footer>
    </div>
  );
}

// Subcomponent: Channel Card
interface ChannelCardProps {
  channel: Channel;
  isActive: boolean;
  isFavorite: boolean;
  onSelect: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
}

function ChannelCard({
  channel,
  isActive,
  isFavorite,
  onSelect,
  onToggleFavorite,
}: ChannelCardProps) {
  return (
    <div
      onClick={onSelect}
      role="button"
      className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between gap-3 group transition-all duration-150 cursor-pointer ${
        isActive
          ? "bg-indigo-600/10 border-indigo-500/40 hover:bg-indigo-600/15"
          : "bg-zinc-950/35 border-transparent hover:bg-zinc-900/50 hover:border-zinc-800"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Compact Logo Image / Text Avatar fallback */}
        <div
          className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-xs select-none shrink-0 overflow-hidden ${
            isActive
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/10"
              : "bg-zinc-900 text-zinc-500"
          }`}
        >
          {channel.logo.startsWith("http") ? (
            <img
              src={channel.logo}
              alt={channel.name}
              className="w-full h-full object-contain bg-zinc-950 p-0.5"
              onError={(e) => {
                // Remove img element and replace with text letter fallback
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
                const parent = target.parentElement;
                if (parent) {
                  const span = document.createElement("span");
                  span.innerText = channel.name.charAt(0).toUpperCase();
                  span.className = isActive
                    ? "text-white font-bold"
                    : "text-zinc-500 font-bold";
                  parent.appendChild(span);
                }
              }}
            />
          ) : (
            channel.logo
          )}
        </div>

        {/* Info */}
        <div className="min-w-0 flex flex-col justify-center">
          <span
            className={`text-[11px] font-bold truncate ${isActive ? "text-indigo-400 animate-pulse" : "text-zinc-200"}`}
          >
            {channel.name}
          </span>
          <span className="text-[9px] text-zinc-600 truncate mt-0.5">
            {channel.category}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* Live indicator if active */}
        {isActive && (
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
        )}

        {/* Star Fav Icon */}
        <button
          onClick={onToggleFavorite}
          className={`p-1.5 rounded-md hover:bg-white/5 transition-colors border-0 cursor-pointer ${
            isFavorite ? "text-amber-400" : "text-zinc-700 hover:text-zinc-400"
          }`}
          title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
        >
          <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
