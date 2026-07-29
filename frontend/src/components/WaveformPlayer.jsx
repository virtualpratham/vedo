import React, { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause, LockKey, Waveform as WaveIcon, WarningCircle } from "@phosphor-icons/react";

export default function WaveformPlayer({ src, artistBlocked = false, filename = "" }) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [decodeFailed, setDecodeFailed] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!containerRef.current || !src) return;
    let cancelled = false;
    setReady(false); setDecodeFailed(false);

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: "rgba(255,255,255,0.25)",
      progressColor: "#E11D48",
      cursorColor: "#F43F5E",
      barWidth: 2,
      barGap: 2,
      barRadius: 2,
      height: 72,
      normalize: true,
    });
    wsRef.current = ws;

    ws.on("ready", () => { if (!cancelled) { setReady(true); setDuration(ws.getDuration()); } });
    ws.on("audioprocess", () => !cancelled && setCurrent(ws.getCurrentTime()));
    ws.on("seeking", () => !cancelled && setCurrent(ws.getCurrentTime()));
    ws.on("play", () => !cancelled && setPlaying(true));
    ws.on("pause", () => !cancelled && setPlaying(false));
    ws.on("finish", () => !cancelled && setPlaying(false));
    const swallowAbort = (e) => {
      if (cancelled) return;
      if (e && (e.name === "AbortError" || String(e).includes("AbortError") || String(e).includes("aborted"))) return;
      setDecodeFailed(true);
    };

    ws.on("error", swallowAbort);

    // ws.load() returns a Promise — attach .catch to swallow async rejections
    // ('signal is aborted without reason' on destroy, 'Unable to decode audio data' on bad WAV)
    const loadPromise = ws.load(src);
    if (loadPromise && typeof loadPromise.catch === "function") {
      loadPromise.catch(swallowAbort);
    }

    return () => {
      cancelled = true;
      try {
        const destroyResult = ws.destroy();
        if (destroyResult && typeof destroyResult.catch === "function") destroyResult.catch(() => {});
      } catch (_) { /* AbortError from an in-flight load — safe to swallow */ }
    };
  }, [src]);

  const toggle = () => { try { wsRef.current?.playPause(); } catch (_) {} };

  const fmt = (s) => {
    if (!s || Number.isNaN(s)) return "0:00";
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r.toString().padStart(2, "0")}`;
  };

  return (
    <div className="rounded-lg border border-white/10 bg-black/40 p-4" onContextMenu={(e) => e.preventDefault()}>
      <div className="flex items-center gap-3 mb-3">
        <WaveIcon weight="duotone" size={18} className="text-[#E11D48]" />
        <div className="text-sm font-semibold truncate flex-1">{filename || "Deliverable"}</div>
        {artistBlocked && (
          <span className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-amber-400 border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 rounded">
            <LockKey size={10} /> Preview only
          </span>
        )}
      </div>
      {decodeFailed ? (
        <div data-testid="waveform-error" className="flex items-center gap-3 py-6 text-sm text-zinc-400">
          <WarningCircle size={20} weight="duotone" className="text-amber-400" />
          Preview unavailable — the audio file couldn't be decoded. Try re-uploading a valid WAV/MP3.
        </div>
      ) : (
        <div className="flex items-center gap-4">
          <button data-testid="wave-toggle" onClick={toggle} disabled={!ready} className="w-11 h-11 rounded-full bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-40 flex items-center justify-center active:scale-95 flex-shrink-0">
            {playing ? <Pause weight="fill" size={16} /> : <Play weight="fill" size={16} className="ml-0.5" />}
          </button>
          <div className="flex-1 min-w-0">
            <div ref={containerRef} data-testid="waveform" />
          </div>
          <div className="font-mono-jb text-xs text-zinc-400 whitespace-nowrap">{fmt(current)} / {fmt(duration)}</div>
        </div>
      )}
      {artistBlocked && !decodeFailed && <p className="text-xs text-zinc-500 mt-3">Download unlocks once final 50% payment is complete.</p>}
    </div>
  );
}
