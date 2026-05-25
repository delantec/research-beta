import React from "react";
import { RISK_COLOR } from "@/lib/dsaRiskEngine";

export default function DSARiskGauge({ score, label, size = "md" }) {
  const { text, bg, border } = RISK_COLOR(score);
  const radius = size === "lg" ? 54 : 38;
  const stroke = size === "lg" ? 8 : 6;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const svgSize = (radius + stroke + 4) * 2;

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={svgSize} height={svgSize} className="-rotate-90">
        <circle cx={svgSize / 2} cy={svgSize / 2} r={radius}
          fill="none" stroke="#1e293b" strokeWidth={stroke} />
        <circle cx={svgSize / 2} cy={svgSize / 2} r={radius}
          fill="none"
          stroke={score >= 81 ? "#f87171" : score >= 61 ? "#fb923c" : score >= 31 ? "#facc15" : "#34d399"}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
        <text x="50%" y="50%" dominantBaseline="middle" textAnchor="middle"
          className="rotate-90" style={{ transform: `rotate(90deg) translate(0, -${svgSize}px)` }}
          fontSize={size === "lg" ? 18 : 13} fontWeight="700"
          fill={score >= 81 ? "#f87171" : score >= 61 ? "#fb923c" : score >= 31 ? "#facc15" : "#34d399"}
        >
        </text>
      </svg>
      {/* Score text below SVG */}
      <div className={`text-center`}>
        <div className={`font-bold ${size === "lg" ? "text-3xl" : "text-xl"} ${text}`}>{score}</div>
        {label && <div className="text-xs text-slate-400 mt-0.5">{label}</div>}
      </div>
    </div>
  );
}