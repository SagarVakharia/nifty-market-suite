"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  MotionConfig,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from "framer-motion";
import { usePathname } from "next/navigation";

export function MotionShell({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen w-full max-w-full overflow-x-hidden flex flex-col">
        {/* Ambient ocean-teal & cyan depth orbs behind frosted glass panels */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        >
          <div className="absolute inset-0 bg-market-grid opacity-55 dark:opacity-45" />
          <motion.div
            animate={{
              x: [0, 36, -20, 0],
              y: [0, -28, 18, 0],
              scale: [1, 1.09, 0.96, 1],
            }}
            transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-40 -left-24 h-[520px] w-[520px] rounded-full bg-cyan-300/25 dark:bg-cyan-500/18 blur-[120px]"
          />
          <motion.div
            animate={{
              x: [0, -32, 24, 0],
              y: [0, 28, -18, 0],
              scale: [1, 0.94, 1.08, 1],
            }}
            transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
            className="absolute bottom-[-120px] left-1/4 h-[500px] w-[500px] rounded-full bg-teal-300/25 dark:bg-teal-500/15 blur-[130px]"
          />
          <motion.div
            animate={{
              x: [0, 22, -26, 0],
              y: [0, -20, 24, 0],
            }}
            transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
            className="absolute top-1/4 -right-28 h-[460px] w-[460px] rounded-full bg-sky-300/22 dark:bg-indigo-500/15 blur-[125px]"
          />
        </div>
        {children}
      </div>
    </MotionConfig>
  );
}

/**
 * Smooth Code-XII route bloom transition.
 * Never sets opacity: 0 on first SSR paint; animates cleanly on every route switch.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const firstPathRef = useRef<string | null>(null);
  const [hasNavigated, setHasNavigated] = useState(false);

  useEffect(() => {
    if (firstPathRef.current === null) {
      firstPathRef.current = pathname;
    } else if (firstPathRef.current !== pathname) {
      setHasNavigated(true);
    }
  }, [pathname]);

  return (
    <motion.div
      key={pathname}
      initial={
        hasNavigated
          ? { opacity: 0.25, y: 14, scale: 0.988, filter: "blur(5px)" }
          : { y: 8 }
      }
      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className="min-w-0"
    >
      {children}
    </motion.div>
  );
}

/**
 * Smooth animated count-up / value interpolation matching the Code-XII KPI cards.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  locale = "en-IN",
  durationMs = 650,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value * 0.82);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!Number.isFinite(value)) return;
    const from = hasMountedRef.current ? prevRef.current : value * 0.78;
    hasMountedRef.current = true;
    const to = value;
    if (Math.abs(to - from) < 1e-6) {
      setDisplay(to);
      prevRef.current = to;
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = to;
    };
  }, [value, durationMs]);

  const formatted = display.toLocaleString(locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

type GlowTone = "indigo" | "emerald" | "rose" | "amber" | "cyan";

const GLOW_RGBA: Record<GlowTone, string> = {
  indigo: "rgba(56, 189, 248, 0.16)",
  emerald: "rgba(16, 185, 129, 0.16)",
  rose: "rgba(244, 63, 94, 0.15)",
  amber: "rgba(245, 158, 11, 0.16)",
  cyan: "rgba(14, 165, 233, 0.18)",
};

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  glow?: GlowTone;
  maxTilt?: number;
  delay?: number;
  as?: "div" | "article" | "section";
}

export function TiltCard3D({
  children,
  className = "",
  glow = "cyan",
  maxTilt = 4.5,
  delay = 0,
  as = "div",
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);
  const spotOpacity = useMotionValue(0);

  const rotateX = useSpring(rawX, { stiffness: 260, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawY, { stiffness: 260, damping: 24, mass: 0.6 });
  const glowOpacity = useSpring(spotOpacity, { stiffness: 220, damping: 26 });

  const spotlight = useMotionTemplate`radial-gradient(280px circle at ${spotX}% ${spotY}%, ${GLOW_RGBA[glow]}, transparent 72%)`;

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      rawX.set((0.5 - py) * 2 * maxTilt);
      rawY.set((px - 0.5) * 2 * maxTilt);
      spotX.set(px * 100);
      spotY.set(py * 100);
      spotOpacity.set(1);
    },
    [maxTilt, rawX, rawY, spotOpacity, spotX, spotY]
  );

  const handleMouseLeave = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
    spotOpacity.set(0);
  }, [rawX, rawY, spotOpacity]);

  const Component =
    as === "article" ? motion.article : as === "section" ? motion.section : motion.div;

  return (
    <div style={{ perspective: 1000 }} className="min-w-0">
      <Component
        ref={ref}
        initial={{ y: 14, scale: 0.98 }}
        animate={{ y: 0, scale: 1 }}
        transition={{
          type: "spring",
          stiffness: 260,
          damping: 24,
          delay,
        }}
        whileHover={{ y: -4, scale: 1.006 }}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className={`relative overflow-hidden will-change-transform ${className}`}
      >
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 transition-opacity"
          style={{
            background: spotlight,
            opacity: glowOpacity,
          }}
        />
        <div className="relative z-10 h-full flex flex-col justify-between">
          {children}
        </div>
      </Component>
    </div>
  );
}

export function RevealSection({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.section
      initial={{ y: 12, scale: 0.99 }}
      animate={{ y: 0, scale: 1 }}
      transition={{ duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

export function AnimatedBarFill({
  pct,
  className = "",
}: {
  pct: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <motion.div
      initial={{ width: 0 }}
      animate={{ width: `${clamped}%` }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    />
  );
}

export function LivePulseDot({
  color = "emerald",
}: {
  color?: "emerald" | "amber" | "indigo" | "cyan";
}) {
  const bg =
    color === "emerald"
      ? "bg-emerald-500 dark:bg-emerald-400"
      : color === "amber"
      ? "bg-amber-500 dark:bg-amber-400"
      : color === "cyan"
      ? "bg-sky-500 dark:bg-sky-400"
      : "bg-indigo-500 dark:bg-indigo-400";
  return (
    <span className="relative inline-flex h-2.5 w-2.5 items-center justify-center shrink-0">
      <motion.span
        aria-hidden="true"
        animate={{ scale: [1, 2.1, 1], opacity: [0.65, 0, 0.65] }}
        transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        className={`absolute inline-flex h-full w-full rounded-full ${bg}`}
      />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${bg}`} />
    </span>
  );
}
