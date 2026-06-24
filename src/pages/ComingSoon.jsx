import React, { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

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
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => navigate('/cas-dashboard'), 2500);
    return () => clearTimeout(timer);
  }, [navigate]);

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
        @keyframes metallicSweep {
          0%   { left: -60%; }
          100% { left: 120%; }
        }
        @keyframes radialBreathe {
          0%, 100% { opacity: 0.15; transform: scale(0.92); }
          50% { opacity: 0.35; transform: scale(1.05); }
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

          {/* Breathing radial glow behind the logo */}
          <div
            className="absolute pointer-events-none"
            style={{
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              width: "45%", height: "45%",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(197,160,89,0.25) 0%, transparent 70%)",
              animation: "radialBreathe 4s ease-in-out infinite",
            }}
          />

          {/* Metallic light sweep across the logo */}
          <div
            className="absolute pointer-events-none overflow-hidden"
            style={{
              top: "12%", left: "12%",
              width: "76%", height: "76%",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: "-60%",
                width: "30%",
                height: "200%",
                transform: "skewX(-25deg)",
                background: "linear-gradient(90deg, transparent, rgba(235,235,245,0.12) 40%, rgba(235,235,245,0.25) 50%, rgba(235,235,245,0.12) 60%, transparent)",
                animation: "metallicSweep 5s ease-in-out infinite",
              }}
            />
          </div>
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
      <div className="absolute bottom-0 left-0 right-0 z-30 flex flex-col items-center pb-6 px-2 sm:px-4">
        <div className="text-center mb-4 px-2" style={{ color: "#c5a059", textShadow: "0 0 24px rgba(197,160,89,0.25)" }}>
          <h2 className="text-[11px] sm:text-sm md:text-lg font-semibold tracking-[0.1em] sm:tracking-[0.15em] uppercase whitespace-nowrap">
            Cognitive Attentional Standard
          </h2>
          <h3 className="text-[10px] sm:text-xs md:text-sm font-medium tracking-[0.15em] sm:tracking-[0.2em] uppercase mt-1 opacity-80">
            Research Platform
          </h3>
        </div>

        <div className="mb-6">
          <span
            className="px-4 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold tracking-[0.15em] sm:tracking-[0.25em] uppercase rounded-full border"
            style={{
              color: "rgba(0,242,255,0.9)",
              borderColor: "rgba(0,242,255,0.25)",
              background: "rgba(0,242,255,0.05)",
            }}
          >
            Loading
          </span>
        </div>

        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0s" }} />
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0.2s" }} />
            <div className="w-2 h-2 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0.4s" }} />
          </div>
          <p className="text-xs sm:text-sm text-slate-400 tracking-wider">Initializing Cognitive Attentional Standard...</p>
        </div>
      </div>
    </div>
  );
}