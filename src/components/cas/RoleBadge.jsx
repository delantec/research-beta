import React from "react";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS, ROLE_COLORS } from "@/lib/roles";
import { ShieldCheck, Microscope, Building2, Eye, FlaskConical, GraduationCap } from "lucide-react";

const ROLE_ICONS = {
  admin: ShieldCheck,
  assessor: Microscope,
  participant: Building2,
  observer: Eye,
  researcher: FlaskConical,
  ideas_researcher: GraduationCap,
  trainee: GraduationCap,
};

export default function RoleBadge({ role, showIcon = true }) {
  const label = ROLE_LABELS[role] || role;
  const colorClass = ROLE_COLORS[role] || "bg-slate-100 text-slate-600";
  const Icon = ROLE_ICONS[role];

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${colorClass}`}>
      {showIcon && Icon && <Icon className="w-3.5 h-3.5" />}
      {label}
    </span>
  );
}