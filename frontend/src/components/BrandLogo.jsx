import React from "react";
import logoUrl from "../assets/vedo-logo.png";

/**
 * VEDO INDUSTRIES PVT LTD brand lockup.
 * Renders the custom Vedo wordmark image next to the sub-brand text.
 * PVT LTD is rendered as a subscript per the brand direction.
 *
 * Sizes:
 *  - "sm"  → compact nav (default)
 *  - "md"  → header
 *  - "lg"  → hero
 *  - "icon"→ image only (no text)
 */
export default function BrandLogo({ size = "sm", className = "", showSub = true }) {
  const dims = {
    sm:   { h: "h-6",  main: "text-[11px]", sub: "text-[8px]"  },
    md:   { h: "h-8",  main: "text-sm",     sub: "text-[9px]"  },
    lg:   { h: "h-12", main: "text-lg",     sub: "text-[11px]" },
    icon: { h: "h-8",  main: "",            sub: "" },
  }[size] || {};

  return (
    <span className={`vedo-brand inline-flex items-center gap-2 ${className}`}>
      <img
        src={logoUrl}
        alt="Vedo"
        className={`vedo-brand__img w-auto ${dims.h} shrink-0 select-none`}
        draggable={false}
      />
      {size !== "icon" && showSub && (
        <span className="vedo-brand__text leading-tight flex flex-col justify-center">
          <span className={`font-display font-black tracking-[0.14em] uppercase ${dims.main}`}>Industries</span>
          <span className={`font-mono-jb tracking-[0.28em] uppercase text-[#E11D48] ${dims.sub}`}>
            <sub className="align-baseline">Pvt Ltd</sub>
          </span>
        </span>
      )}
    </span>
  );
}
