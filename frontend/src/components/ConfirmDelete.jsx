import React, { useState, useRef, useEffect } from "react";
import { Trash, Check } from "@phosphor-icons/react";

/**
 * Two-click delete confirmation. First click arms the button (turns red + "Confirm?").
 * Second click within 4 seconds fires onConfirm. Any outside click / timeout resets.
 */
export default function ConfirmDelete({ onConfirm, label = "", size = "sm", testId, className = "", disabled = false }) {
  const [armed, setArmed] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handle = (e) => {
    e.stopPropagation();
    if (disabled) return;
    if (!armed) {
      setArmed(true);
      timerRef.current = setTimeout(() => setArmed(false), 4000);
      return;
    }
    clearTimeout(timerRef.current);
    setArmed(false);
    onConfirm?.();
  };

  const compact = size === "xs";
  const box = compact ? "w-7 h-7 text-[10px]" : "px-3 py-1.5 text-xs";

  if (armed) {
    return (
      <button
        data-testid={testId}
        onClick={handle}
        className={`${compact ? "px-2 h-7 text-[10px]" : "px-3 py-1.5 text-xs"} rounded font-semibold bg-red-500 hover:bg-red-600 text-white flex items-center gap-1 whitespace-nowrap animate-pulse ${className}`}
      >
        <Check size={12} weight="bold" /> Confirm?
      </button>
    );
  }

  return (
    <button
      data-testid={testId}
      onClick={handle}
      disabled={disabled}
      title="Delete"
      className={`${box} rounded font-semibold bg-white/5 hover:bg-red-500/20 border border-white/10 hover:border-red-500/40 text-zinc-400 hover:text-red-400 flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40 ${className}`}
    >
      <Trash size={compact ? 12 : 12} /> {label && <span>{label}</span>}
    </button>
  );
}
