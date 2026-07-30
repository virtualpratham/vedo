import React, { useEffect, useState } from "react";
import { Sun, Moon } from "@phosphor-icons/react";

const KEY = "vedo-theme";

function apply(theme) {
  if (theme === "light") document.documentElement.setAttribute("data-theme", "light");
  else document.documentElement.removeAttribute("data-theme");
}

export default function ThemeToggle({ className = "" }) {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "dark";
    return localStorage.getItem(KEY) || "dark";
  });

  useEffect(() => { apply(theme); localStorage.setItem(KEY, theme); }, [theme]);

  const toggle = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <button
      data-testid="theme-toggle"
      onClick={toggle}
      title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={`w-9 h-9 rounded-md border border-white/10 hover:border-white/30 flex items-center justify-center transition-colors ${className}`}
    >
      {theme === "dark" ? <Sun size={16} weight="fill" className="text-amber-300" /> : <Moon size={16} weight="fill" className="text-indigo-500" />}
    </button>
  );
}
