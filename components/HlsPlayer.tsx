"use client";

import React, { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

interface HlsPlayerProps {
  src: string;
  title?: string;
  className?: string;
}

export default function HlsPlayer({ src, title = "Live Stream", className = "" }: HlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  // Video State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isBuffering, setIsBuffering] = useState(true);

  // Controls UI state
  const [showControls, setShowControls] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showStats, setShowStats] = useState(false);
  
  // HLS levels & statistics
  const [levels, setLevels] = useState<{ index: number; width: number; height: number; bitrate: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState(-1); // -1 is Auto
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState({
    bitrate: 0,
    bufferLength: 0,
    fps: 0,
    droppedFrames: 0,
    resolution: "Unknown",
    latency: 0,
  });

  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const retryCountRef = useRef(0);

  // Reset states when source changes
  useEffect(() => {
    setError(null);
    setIsBuffering(true);
    setCurrentLevel(-1);
    setLevels([]);
    retryCountRef.current = 0;
  }, [src]);

  // Handle stream initialization
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleLoadedMetadata = () => {
      setIsBuffering(false);
      setError(null);
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
          })
          .catch((err) => {
            console.warn("Autoplay prevented:", err);
            setIsPlaying(false);
          });
      }
    };

    const handleNativeError = () => {
      setError("Playback failed. The HLS stream could not be loaded natively.");
    };

    // Destroy existing hls instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 60,
        maxBufferLength: 30,
        liveSyncDuration: 3,
        liveMaxLatencyDuration: 10,
      });
      hlsRef.current = hls;

      hls.loadSource(src);
      hls.attachMedia(video);

      // Manifest Parsed
      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        setIsBuffering(false);
        setError(null);
        
        // Extract quality levels
        const streamLevels = data.levels.map((level, index) => ({
          index,
          width: level.width || 0,
          height: level.height || 0,
          bitrate: level.bitrate || 0,
        }));
        setLevels(streamLevels);

        // Auto-play when manifest is parsed
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              setIsPlaying(true);
            })
            .catch((err) => {
              console.warn("Autoplay prevented:", err);
              setIsPlaying(false);
            });
        }
      });

      // Level Switched
      hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
        setCurrentLevel(hls?.currentLevel ?? -1);
        const activeLevel = hls?.levels[data.level];
        if (activeLevel) {
          setStats((prev) => ({
            ...prev,
            resolution: `${activeLevel.width}x${activeLevel.height}`,
            bitrate: activeLevel.bitrate,
          }));
        }
      });

      // Error handling
      hls.on(Hls.Events.ERROR, (_, data) => {
        console.error("HLS Error:", data);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              if (retryCountRef.current < 3) {
                retryCountRef.current += 1;
                console.warn(`Fatal network error, attempting recovery (retry ${retryCountRef.current}/3)...`);
                hls?.startLoad();
              } else {
                setError("Fatal network error: The stream is offline or unresponsive (404/403).");
                hls?.destroy();
              }
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.warn("Fatal media error, attempting recovery...");
              hls?.recoverMediaError();
              break;
            default:
              setError(`Fatal playback error: ${data.details || "unknown source"}`);
              hls?.destroy();
              break;
          }
        } else {
          // Non-fatal errors, monitor buffering
          if (data.details === "bufferStalledError") {
            setIsBuffering(true);
          }
        }
      });

      // Realtime Frag Buffered / statistics update
      hls.on(Hls.Events.FRAG_BUFFERED, () => {
        if (!hls) return;
        const buffered = video.buffered;
        let bufferLength = 0;
        if (buffered.length > 0) {
          // Find the buffer range covering the current time
          for (let i = 0; i < buffered.length; i++) {
            if (video.currentTime >= buffered.start(i) && video.currentTime <= buffered.end(i)) {
              bufferLength = buffered.end(i) - video.currentTime;
              break;
            }
          }
        }

        // Live latency calculation
        let latency = 0;
        if (hls.liveSyncPosition) {
          latency = hls.liveSyncPosition - video.currentTime;
        }

        setStats((prev) => ({
          ...prev,
          bufferLength: Math.round(bufferLength * 10) / 10,
          latency: Math.round(latency * 10) / 10,
        }));
      });

    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      // Native HLS support (Safari)
      video.src = src;
      video.addEventListener("loadedmetadata", handleLoadedMetadata);
      video.addEventListener("error", handleNativeError);
    } else {
      setError("Your browser does not support HLS playback natively or via HLS.js.");
    }

    // Standard Video Event Listeners
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };
    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      setDuration(video.duration || 0);

      // Track frame statistics if supported
      if (video.getVideoPlaybackQuality) {
        const quality = video.getVideoPlaybackQuality();
        setStats((prev) => ({
          ...prev,
          droppedFrames: quality.droppedVideoFrames,
          fps: Math.round(quality.totalVideoFrames / (video.currentTime || 1)),
        }));
      }
    };
    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => {
      setIsBuffering(false);
      retryCountRef.current = 0; // Reset retry count on successful playback
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("volumechange", handleVolumeChange);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);

    // Initial state setup
    video.muted = isMuted;
    video.volume = volume;

    return () => {
      if (hls) {
        hls.destroy();
      }
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("volumechange", handleVolumeChange);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("error", handleNativeError);
    };
  }, [src]);

  // Controls auto-hide timer
  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !showSettings && !showStats) {
        setShowControls(false);
      }
    }, 3000);
  };

  useEffect(() => {
    resetControlsTimeout();
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [isPlaying, showSettings, showStats]);

  // Handle Fullscreen
  const toggleFullscreen = async () => {
    const container = containerRef.current;
    if (!container) return;

    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch (err) {
      console.error("Fullscreen toggle failed:", err);
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const handlePlayPause = () => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) {
      video.pause();
    } else {
      video.play().catch(console.error);
    }
    resetControlsTimeout();
  };

  const handleMuteToggle = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !isMuted;
    setIsMuted(!isMuted);
    resetControlsTimeout();
  };

  const handleVolumeChangeSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const value = parseFloat(e.target.value);
    video.volume = value;
    setVolume(value);
    video.muted = value === 0;
    setIsMuted(value === 0);
    resetControlsTimeout();
  };

  const changeQuality = (index: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = index;
      setCurrentLevel(index);
    }
    setShowSettings(false);
    resetControlsTimeout();
  };

  const syncToLive = () => {
    const video = videoRef.current;
    if (!video) return;
    
    if (hlsRef.current && hlsRef.current.liveSyncPosition) {
      video.currentTime = hlsRef.current.liveSyncPosition;
    } else {
      video.currentTime = video.duration - 0.1;
    }
    video.play().catch(console.error);
    resetControlsTimeout();
  };

  // Helper formatting for time
  const formatTime = (time: number) => {
    if (isNaN(time) || !isFinite(time)) return "00:00";
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={resetControlsTimeout}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      onClick={resetControlsTimeout}
      className={`relative group flex items-center justify-center bg-black overflow-hidden select-none border border-zinc-800 rounded-2xl shadow-2xl shadow-indigo-500/5 transition-all duration-300 aspect-video ${className}`}
    >
      {/* Actual Video Tag */}
      <video
        ref={videoRef}
        playsInline
        onClick={(e) => {
          e.stopPropagation();
          handlePlayPause();
        }}
        className="w-full h-full cursor-pointer object-contain"
      />

      {/* Glassmorphic Gradient Overlay on Hover/Pause */}
      <div
        className={`absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/40 pointer-events-none transition-opacity duration-300 ${
          showControls || !isPlaying ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* TOP OVERLAY - Title & Indicators */}
      <div
        className={`absolute top-0 inset-x-0 p-4 flex justify-between items-start transition-all duration-300 transform ${
          showControls || !isPlaying ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0 pointer-events-none"
        }`}
      >
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-white/90 drop-shadow">{title}</span>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-[11px] font-semibold tracking-wider text-emerald-400 uppercase">
              LIVE
            </span>
          </div>
        </div>

        {/* Right side options: Toggle Stats */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setShowStats(!showStats);
          }}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 backdrop-blur-md transition-all duration-200 ${
            showStats
              ? "bg-indigo-600/90 border-indigo-400 text-white shadow-lg shadow-indigo-500/20"
              : "bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"
          }`}
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" />
          </svg>
          Stats
        </button>
      </div>

      {/* STATS FLOATING PANEL */}
      {showStats && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-16 right-4 p-4 rounded-xl border border-white/10 bg-black/80 backdrop-blur-xl text-white/90 text-[11px] font-mono w-60 z-20 flex flex-col gap-2 shadow-2xl animate-fade-in"
        >
          <div className="flex justify-between items-center pb-1.5 border-b border-white/5 font-semibold text-xs text-indigo-400 tracking-wider">
            <span>STREAM DIAGNOSTICS</span>
            <button onClick={() => setShowStats(false)} className="hover:text-white text-white/40">✕</button>
          </div>
          <div className="flex justify-between"><span className="text-white/40">Resolution:</span> <span>{stats.resolution}</span></div>
          <div className="flex justify-between">
            <span className="text-white/40">Bitrate:</span> 
            <span>{stats.bitrate ? `${(stats.bitrate / 1000000).toFixed(2)} Mbps` : "Auto"}</span>
          </div>
          <div className="flex justify-between"><span className="text-white/40">Buffer Size:</span> <span>{stats.bufferLength}s</span></div>
          <div className="flex justify-between"><span className="text-white/40">Live Latency:</span> <span>{stats.latency}s</span></div>
          {stats.fps > 0 && (
            <div className="flex justify-between"><span className="text-white/40">Frames (FPS):</span> <span>{stats.fps} fps</span></div>
          )}
          <div className="flex justify-between">
            <span className="text-white/40">Dropped Frames:</span> 
            <span className={stats.droppedFrames > 0 ? "text-amber-400" : ""}>{stats.droppedFrames}</span>
          </div>
        </div>
      )}

      {/* CENTER STATE - Buffering / Error / Large Play Button */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
        {error ? (
          <div
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto max-w-sm m-4 p-5 rounded-2xl border border-red-500/20 bg-black/80 backdrop-blur-xl shadow-2xl text-center flex flex-col items-center gap-3 animate-scale-up"
          >
            <div className="p-3 bg-red-500/10 rounded-full border border-red-500/20 text-red-400">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h4 className="text-sm font-semibold text-white">Stream Error</h4>
              <p className="text-xs text-white/50 mt-1 leading-relaxed">
                {error.includes("CORS") || error.includes("natively")
                  ? "This stream might have CORS restrictions, be geo-blocked, or be offline."
                  : error}
              </p>
            </div>
            <button
              onClick={() => {
                setError(null);
                setIsBuffering(true);
                if (videoRef.current) {
                  videoRef.current.load();
                  videoRef.current.play().catch(console.error);
                }
              }}
              className="mt-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white rounded-xl transition-all duration-200 flex items-center gap-2 border border-zinc-700 hover:border-zinc-600"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H18.2" />
              </svg>
              Retry Connection
            </button>
          </div>
        ) : isBuffering ? (
          <div className="flex flex-col items-center gap-3">
            <div className="relative flex items-center justify-center">
              <div className="w-12 h-12 rounded-full border-2 border-white/5 border-t-indigo-500 animate-spin"></div>
              <div className="absolute w-8 h-8 rounded-full bg-indigo-500/10 border border-indigo-500/20 animate-pulse"></div>
            </div>
            <span className="text-xs font-semibold text-white/60 tracking-wider drop-shadow">
              BUFFERING...
            </span>
          </div>
        ) : !isPlaying ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              handlePlayPause();
            }}
            className="pointer-events-auto p-5 rounded-full bg-white/10 hover:bg-indigo-600/90 text-white backdrop-blur-md border border-white/10 hover:border-indigo-400 hover:scale-110 active:scale-95 shadow-2xl transition-all duration-300"
          >
            <svg className="w-8 h-8 fill-current ml-0.5" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        ) : null}
      </div>

      {/* BOTTOM CONTROLS PANEL */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`absolute bottom-0 inset-x-0 p-4 flex flex-col gap-3 transition-all duration-300 transform z-20 ${
          showControls || !isPlaying ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 pointer-events-none"
        }`}
      >
        {/* Progress Bar / Seek Timeline */}
        <div className="relative group/timeline w-full flex items-center cursor-pointer">
          {/* Custom seek is only relevant if it's not a real-time infinite stream, but for a live stream we show relative buffer */}
          <div className="w-full h-1.5 rounded-full bg-white/10 relative overflow-hidden transition-all group-hover/timeline:h-2">
            {/* Live Buffer range fill */}
            <div
              style={{
                width: `${stats.bufferLength > 0 ? Math.min(100, (stats.bufferLength / 20) * 100) : 0}%`,
              }}
              className="h-full bg-indigo-500/30 rounded-full transition-all duration-300"
            />
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3">
            {/* Play/Pause */}
            <button
              onClick={handlePlayPause}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/90 hover:text-white transition-all"
            >
              {isPlaying ? (
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                </svg>
              ) : (
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>

            {/* Mute/Volume controls */}
            <div className="flex items-center gap-1 group/volume">
              <button
                onClick={handleMuteToggle}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/90 hover:text-white transition-all"
              >
                {isMuted || volume === 0 ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                  </svg>
                ) : volume < 0.5 ? (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M7 9v6h4l5 5V4l-5 5H7zm11.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                    <path d="M3 9v6h4l5 5V4l-5 5H7zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.74 2.5-2.25 2.5-4.02zM18.5 12c0 2.82-1.6 5.27-3.92 6.5l1.3 1.3C19.29 17.89 21 15.17 21 12s-1.71-5.89-4.12-7.8l-1.3 1.3c2.32 1.23 3.92 3.68 3.92 6.5z" />
                  </svg>
                )}
              </button>
              
              {/* Expandable slider */}
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChangeSlider}
                className="w-0 overflow-hidden group-hover/volume:w-16 h-1 bg-white/25 rounded-full appearance-none cursor-pointer transition-all duration-300 accent-indigo-500 hover:accent-indigo-400 group-hover/volume:mx-1"
              />
            </div>

            {/* Time / Live indicators */}
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="text-white/60">{formatTime(currentTime)}</span>
              <span className="text-white/30">/</span>
              {duration === Infinity || duration === 0 ? (
                <button
                  onClick={syncToLive}
                  className="flex items-center gap-1 hover:text-emerald-300 text-emerald-400 transition-colors"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </button>
              ) : (
                <span className="text-white/60">{formatTime(duration)}</span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            {/* Resolution/Quality Settings */}
            {levels.length > 0 && (
              <div>
                <button
                  onClick={() => setShowSettings(!showSettings)}
                  className={`p-2 rounded-lg backdrop-blur-md transition-all ${
                    showSettings ? "bg-white/15 text-white" : "bg-white/5 hover:bg-white/15 text-white/70 hover:text-white"
                  }`}
                  title="Quality"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>

                {showSettings && (
                  <div className="absolute bottom-12 right-0 bg-zinc-950/95 border border-white/10 rounded-xl p-1.5 w-36 shadow-2xl z-30 flex flex-col gap-1 backdrop-blur-xl animate-fade-in">
                    <span className="text-[10px] font-bold text-white/40 px-2 py-1 uppercase tracking-wider">
                      Quality
                    </span>
                    <button
                      onClick={() => changeQuality(-1)}
                      className={`text-left text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${
                        currentLevel === -1 ? "bg-indigo-600/90 text-white font-bold" : "text-white/70 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      Auto
                    </button>
                    {levels.map((lvl) => (
                      <button
                        key={lvl.index}
                        onClick={() => changeQuality(lvl.index)}
                        className={`text-left text-xs font-semibold px-2.5 py-1.5 rounded-lg transition-colors ${
                          currentLevel === lvl.index
                            ? "bg-indigo-600/90 text-white font-bold"
                            : "text-white/70 hover:bg-white/5 hover:text-white"
                        }`}
                      >
                        {lvl.height}p ({Math.round(lvl.bitrate / 1000)}k)
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Fullscreen */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-white/90 hover:text-white transition-all"
            >
              {isFullscreen ? (
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 9L4 4m0 0l5 0m-5 0l0 5m11 0l5-5m0 0l-5 0m5 0l0 5m-16 6l5 5m0 0l-5 0m5 0l0-5m11 0l5 5m0 0l-5 0m5 0l0-5" />
                </svg>
              ) : (
                <svg className="w-5 h-5 fill-none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scaleUp {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fade-in {
          animation: fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .animate-scale-up {
          animation: scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
      `}</style>
    </div>
  );
}
