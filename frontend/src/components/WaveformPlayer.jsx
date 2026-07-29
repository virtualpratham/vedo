import React, { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import { Play, Pause, LockKey, Waveform as WaveIcon } from "@phosphor-icons/react";

export default function WaveformPlayer({ src, artistBlocked = false, filename = "" }) {
  const containerRef = useRef(null);
  const wsRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (!containerRef.current || !src) return;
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
    ws.load(src);
    ws.on("ready", () => { setReady(true); setDuration(ws.getDuration()); });
    ws.on("audioprocess", () => setCurrent(ws.getCurrentTime()));
    ws.on("seeking", () => setCurrent(ws.getCurrentTime()));
    ws.on("play", () => setPlaying(true));
    ws.on("pause", () => setPlaying(false));
    ws.on("finish", () => setPlaying(false));
    return () => { ws.destroy(); };
  }, [src]);

  const toggle = () => wsRef.current?.playPause();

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
      <div className="flex items-center gap-4">
        <button data-testid="wave-toggle" onClick={toggle} disabled={!ready} className="w-11 h-11 rounded-full bg-[#E11D48] hover:bg-[#F43F5E] disabled:opacity-40 flex items-center justify-center active:scale-95 flex-shrink-0">
          {playing ? <Pause weight="fill" size={16} /> : <Play weight="fill" size={16} className="ml-0.5" />}
        </button>
        <div className="flex-1 min-w-0">
          <div ref={containerRef} data-testid="waveform" />
        </div>
        <div className="font-mono-jb text-xs text-zinc-400 whitespace-nowrap">{fmt(current)} / {fmt(duration)}</div>
      </div>
      {artistBlocked && <p className="text-xs text-zinc-500 mt-3">Download unlocks once final 50% payment is complete.</p>}
    </div>
  );
}
