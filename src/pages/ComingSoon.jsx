import React, { useState, useEffect, useMemo } from "react";

// ── Countdown target: June 24, 2026 at 12:00 PM Eastern ──
const TARGET = new Date("2026-06-24T12:00:00-04:00").getTime();

function pad(n) {
  return String(Math.max(0, n)).padStart(2, "0");
}

function calcRemaining() {
  const now = Date.now();
  const diff = Math.max(0, TARGET - now);
  return {
    days: Math.floor(diff / (1000 * 60 * 60 * 24)),
    hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
    minutes: Math.floor((diff / (1000 * 60)) % 60),
    seconds: Math.floor((diff / 1000) % 60),
  };
}

// ── Animated circuit line component ──
function CircuitLine({ top, left, width, angle, delay, duration }) {
  return (
    <div
      className="absolute h-px opacity-30"
      style={{
        top: `${top}%`,
        left: `${left}%`,
        width: `${width}px`,
        transform: `rotate(${angle}deg)`,
        animation: `circuitPulse ${duration}s ease-in-out ${delay}s infinite`,
        background:
          "linear-gradient(90deg, transparent, rgba(0,242,255,0.8), transparent)",
      }}
    />
  );
}

// ── Particle dot ──  
function Particle({ top, left, delay, size }) {
  return (
    <div
      className="absolute rounded-full"
      style={{
        top: `${top}%`,
        left: `${left}%`,
        width: size,
        height: size,
        background: "rgba(0,242,255,0.6)",
        animation: `particleFloat 4s ease-in-out ${delay}s infinite`,
      }}
    />
  );
}

export default function ComingSoon() {
  const [remaining, setRemaining] = useState(calcRemaining);

  useEffect(() => {
    const t = setInterval(() => setRemaining(calcRemaining), 1000);
    return () => clearInterval(t);
  }, []);

  // Memoize static particle/circuit positions
  const particles = useMemo(
    () => [
      { top: 12, left: 8, delay: 0, size: 3 },
      { top: 22, left: 85, delay: 1, size: 2 },
      { top: 78, left: 12, delay: 2, size: 3 },
      { top: 85, left: 92, delay: 0.5, size: 2 },
      { top: 45, left: 6, delay: 1.5, size: 4 },
      { top: 65, left: 90, delay: 2.5, size: 3 },
      { top: 35, left: 94, delay: 0.8, size: 2 },
      { top: 15, left: 50, delay: 1.8, size: 3 },
    ],
    []
  );

  const circuits = useMemo(
    () => [
      { top: 18, left: 5, width: 120, angle: 15, delay: 0, duration: 3 },
      { top: 82, left: 70, width: 100, angle: -10, delay: 1.5, duration: 3.5 },
      { top: 25, left: 80, width: 80, angle: -25, delay: 2, duration: 4 },
      { top: 75, left: 10, width: 90, angle: 5, delay: 0.7, duration: 3.2 },
    ],
    []
  );

  return (
    <div className="fixed inset-0 bg-[#0a0d14] overflow-hidden flex flex-col items-center justify-center select-none">
      {/* ── Background pattern ── */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,242,255,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(0,242,255,0.15) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {/* ── Subtle radial glow behind logo ── */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(0,242,255,0.06) 0%, transparent 70%)",
          animation: "glowPulse 4s ease-in-out infinite",
        }}
      />

      {/* ── Circuit lines ── */}
      {circuits.map((c, i) => (
        <CircuitLine key={`c-${i}`} {...c} />
      ))}

      {/* ── Floating particles ── */}
      {particles.map((p, i) => (
        <Particle key={`p-${i}`} {...p} />
      ))}

      {/* ── Logo container ── */}
      <div className="relative z-10 flex flex-col items-center px-4">
        {/* Logo image with tracing overlays */}
        <div className="relative w-full max-w-[520px] mx-auto">
          {/* Main logo */}
          <img
            src="https://media.base44.com/images/public/6a367aa595bf3981c6d0a12e/bd7d7f937_ChatGPTImageJun20202610_29_26AM.png"
            alt="Cognitive Attentional Standard"
            className="w-full h-auto"
          />

          {/* ── Ring tracing animation ── */}
          {/* Overlay positioned over the circular ring area */}
          <div
            className="absolute pointer-events-none"
            style={{
              top: "8%",
              left: "50%",
              transform: "translateX(-50%)",
              width: "52%",
              height: "52%",
            }}
          >
            <div
              className="w-full h-full rounded-full"
              style={{
                animation: "ringTrace 3s linear infinite",
                background:
                  "conic-gradient(from 0deg, transparent 0deg, rgba(0,242,255,0.7) 15deg, transparent 30deg, transparent 360deg)",
                mask: "radial-gradient(circle, transparent 55%, black 56%, black 68%, transparent 69%)",
                WebkitMask:
                  "radial-gradient(circle, transparent 55%, black 56%, black 68%, transparent 69%)",
              }}
            />
          </div>

          {/* ── Text shimmer overlay ── */}
          {/* Positioned over the bottom text area */}
          <div
            className="absolute pointer-events-none overflow-hidden"
            style={{
              bottom: "2%",
              left: "5%",
              width: "90%",
              height: "12%",
            }}
          >
            <div
              className="w-full h-full"
              style={{
                animation: "textShimmer 2.5s ease-in-out infinite",
                background:
                  "linear-gradient(105deg, transparent 35%, rgba(0,242,255,0.25) 42%, rgba(255,255,255,0.15) 45%, rgba(0,242,255,0.3) 48%, transparent 55%)",
                backgroundSize: "200% 100%",
              }}
            />
          </div>
        </div>

        {/* ── Coming Soon badge ── */}
        <div className="mt-8 mb-6">
          <span
            className="px-5 py-2 text-sm font-semibold tracking-[0.25em] uppercase rounded-full border"
            style={{
              color: "rgba(0,242,255,0.9)",
              borderColor: "rgba(0,242,255,0.25)",
              background: "rgba(0,242,255,0.05)",
              letterSpacing: "0.3em",
            }}
          >
            Coming Soon
          </span>
        </div>

        {/* ── Countdown timer ── */}
        <div className="flex items-center gap-3 md:gap-5">
          {[
            { label: "Days", value: remaining.days },
            { label: "Hours", value: remaining.hours },
            { label: "Minutes", value: remaining.minutes },
            { label: "Seconds", value: remaining.seconds },
          ].map((unit, i) => (
            <React.Fragment key={unit.label}>
              <div className="flex flex-col items-center min-w-[64px] md:min-w-[80px]">
                <span
                  className="text-3xl md:text-5xl font-bold tabular-nums"
                  style={{
                    color: "#c5a059",
                    textShadow: "0 0 20px rgba(197,160,89,0.3)",
                  }}
                >
                  {pad(unit.value)}
                </span>
                <span className="text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 text-slate-500">
                  {unit.label}
                </span>
              </div>
              {i < 3 && (
                <span className="text-2xl md:text-4xl font-light text-slate-600 mb-5">
                  :
                </span>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* ── Date label ── */}
        <p className="mt-6 text-sm text-slate-500 tracking-wide">
          Wednesday, June 24 &middot; 12:00 PM Eastern
        </p>
      </div>

      {/* ── Global keyframe styles ── */}
      <style>{`
        @keyframes ringTrace {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes textShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        @keyframes glowPulse {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
        @keyframes circuitPulse {
          0%, 100% { opacity: 0.1; }
          50% { opacity: 0.5; }
        }
        @keyframes particleFloat {
          0%, 100% { opacity: 0.2; transform: translateY(0); }
          50% { opacity: 0.7; transform: translateY(-8px); }
        }
      `}</style>
    </div>
  );
}