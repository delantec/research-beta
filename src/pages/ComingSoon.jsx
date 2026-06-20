import React, { useState, useEffect, useMemo } from "react";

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

function CircuitLine({ top, left, width, angle, delay, duration }) {
  return (
    <div
      className="absolute h-px opacity-30"
      style={{
        top: `${top}%`, left: `${left}%`, width: `${width}px`,
        transform: `rotate(${angle}deg)`,
        animation: `circuitPulse ${duration}s ease-in-out ${delay}s infinite`,
        background: "linear-gradient(90deg, transparent, rgba(0,242,255,0.8), transparent)",
      }}
    />
  );
}

function Particle({ top, left, delay, size }) {
  return (
    <div
      className="absolute rounded-full"
      style={{
        top: `${top}%`, left: `${left}%`, width: size, height: size,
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

  const particles = useMemo(() => [
    { top: 12, left: 8, delay: 0, size: 3 },
    { top: 22, left: 85, delay: 1, size: 2 },
    { top: 78, left: 12, delay: 2, size: 3 },
    { top: 85, left: 92, delay: 0.5, size: 2 },
    { top: 45, left: 6, delay: 1.5, size: 4 },
    { top: 65, left: 90, delay: 2.5, size: 3 },
    { top: 35, left: 94, delay: 0.8, size: 2 },
    { top: 15, left: 50, delay: 1.8, size: 3 },
  ], []);

  const circuits = useMemo(() => [
    { top: 18, left: 5, width: 120, angle: 15, delay: 0, duration: 3 },
    { top: 82, left: 70, width: 100, angle: -10, delay: 1.5, duration: 3.5 },
    { top: 25, left: 80, width: 80, angle: -25, delay: 2, duration: 4 },
    { top: 75, left: 10, width: 90, angle: 5, delay: 0.7, duration: 3.2 },
  ], []);

  return (
    <div className="fixed inset-0 bg-[#0a0d14] select-none overflow-hidden">
      <style>{`
        html, body, #root {
          background: #0a0d14 !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        @keyframes traceC {
          0%   { stroke-dashoffset: 1570; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes traceCReverse {
          0%   { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: 1570; }
        }
        @keyframes traceGlow {
          0%, 100% { opacity: 0.3; filter: blur(3px); }
          50% { opacity: 1; filter: blur(1px); }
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

      {/* Background pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(0,242,255,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(0,242,255,0.15) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      {circuits.map((c, i) => <CircuitLine key={`c-${i}`} {...c} />)}
      {particles.map((p, i) => <Particle key={`p-${i}`} {...p} />)}

      {/* Logo layer */}
      <div className="absolute inset-0 overflow-hidden z-10">
        <div
          style={{
            position: "absolute",
            top: "-15vw", left: "-15vw",
            width: "130vw", height: "130vw",
          }}
        >
          <img
            src="https://media.base44.com/images/public/6a367aa595bf3981c6d0a12e/ee94a9ec9_ChatGPTImageJun20202610_39_37AM.png"
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />

          {/* C-tracing: SVG arc that traces the "C" portion of the ring */}
          <svg
            className="absolute pointer-events-none"
            style={{
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              width: "52%", height: "52%",
            }}
            viewBox="0 0 500 500"
          >
            <defs>
              <filter id="cGlow">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* C arc path: from ~8 o'clock to ~4 o'clock going clockwise through the top */}
            <path
              d="M 145 400 A 105 105 0 1 1 355 400"
              fill="none"
              stroke="rgba(235,235,245,0.25)"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Tracing light on the C arc — draws forward then reverses */}
            <path
              d="M 145 400 A 105 105 0 1 1 355 400"
              fill="none"
              stroke="rgba(235,235,245,0.9)"
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray="1570"
              strokeDashoffset="1570"
              filter="url(#cGlow)"
              style={{
                animation: "traceC 3s ease-in-out infinite alternate",
              }}
            />
          </svg>
        </div>
      </div>

      {/* Bottom fade overlay */}
      <div
        className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none"
        style={{
          height: "50vh",
          background: "linear-gradient(to bottom, transparent 0%, rgba(10,13,20,0.8) 40%, #0a0d14 100%)",
        }}
      />

      {/* Bottom content */}
      <div className="absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center pb-8 px-4">
        <div className="text-center mb-4" style={{ color: "#c5a059", textShadow: "0 0 24px rgba(197,160,89,0.25)" }}>
          <h2 className="text-sm md:text-lg font-semibold tracking-[0.15em] uppercase">
            Cognitive Attentional Standard
          </h2>
          <h3 className="text-xs md:text-sm font-medium tracking-[0.2em] uppercase mt-1 opacity-80">
            Research Platform
          </h3>
        </div>

        <div className="mb-4">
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
                  className="text-2xl md:text-4xl font-bold tabular-nums"
                  style={{ color: "#c5a059", textShadow: "0 0 20px rgba(197,160,89,0.3)" }}
                >
                  {pad(unit.value)}
                </span>
                <span className="text-[10px] md:text-xs uppercase tracking-[0.2em] mt-2 text-slate-500">
                  {unit.label}
                </span>
              </div>
              {i < 3 && <span className="text-xl md:text-3xl font-light text-slate-600 mb-4">:</span>}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}