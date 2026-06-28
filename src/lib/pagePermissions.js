/**
 * C.A.S. Per-User Page Permissions
 *
 * Admins always have access to everything.
 * Researchers get a fixed set of DEFAULT pages, plus any additional
 * pages an admin explicitly grants them via `page_permissions`.
 */

import { isAdmin } from "@/lib/roles";

// All gateable pages, keyed by a stable permission id.
// `path` matches the route in App.jsx; `label`/`icon` mirror the sidebar.
export const PAGE_REGISTRY = [
  { id: "profile_settings", label: "My Profile", icon: "👤", path: "/profile-settings" },
  { id: "research_dashboard", label: "Research Dashboard", icon: "🔬", path: "/research-dashboard" },
  { id: "research_portal", label: "Research Portal", icon: "📝", path: "/research-portal" },
  { id: "dashboard", label: "Dashboard", icon: "📊", path: "/cas-dashboard" },
  { id: "new_assessment", label: "New Assessment", icon: "➕", path: "/new-assessment" },
  { id: "assessments", label: "Assessments", icon: "📋", path: "/assessments" },
  { id: "asm_scoring", label: "ASM Scoring", icon: "📡", path: "/asm-scoring" },
  { id: "export_center", label: "Export Center", icon: "📥", path: "/export" },
  { id: "comparison", label: "Comparison Dashboard", icon: "⚖️", path: "/comparison" },
  { id: "algorithm_detection", label: "Algorithm Detection", icon: "🔍", path: "/algorithm-detection" },
  { id: "sia_dashboard", label: "SIA Dashboard", icon: "📊", path: "/sia-dashboard" },
  { id: "social_pressure", label: "Social Pressure", icon: "📈", path: "/social-pressure" },
  { id: "cas_api", label: "C.A.S. API", icon: "🌐", path: "/tiktok-cas" },
  { id: "dsa_risk", label: "DSA Risk Module", icon: "🇪🇺", path: "/dsa-risk" },
  { id: "messaging", label: "Message Center", icon: "💬", path: "/messaging" },
  { id: "analytics", label: "Analytics", icon: "📈", path: "/analytics" },
  { id: "audit_log", label: "Audit Log", icon: "📜", path: "/audit-log" },
  { id: "approval_queue", label: "Approval Queue", icon: "✅", path: "/approval-queue" },
  { id: "assessor_queue", label: "My Assessor Queue", icon: "🔄", path: "/assessor-queue" },
  { id: "user_management", label: "User Management", icon: "👥", path: "/user-management" },
];

// Pages every researcher gets by default (no admin action needed).
export const DEFAULT_RESEARCHER_PAGES = [
  "profile_settings",
  "research_dashboard",
  "research_portal",
  "dashboard",
  "new_assessment",
  "assessments",
  "export_center",
  "comparison",
  "asm_scoring",
  "messaging",
];

// Pages that only admins may ever access (never grantable to researchers).
export const ADMIN_ONLY_PAGES = new Set([
  "analytics",
  "audit_log",
  "approval_queue",
  "assessor_queue",
  "user_management",
]);

// Pages an admin can optionally open up to a researcher.
export const GRANTABLE_PAGES = PAGE_REGISTRY.filter(
  (p) => !ADMIN_ONLY_PAGES.has(p.id) && !DEFAULT_RESEARCHER_PAGES.includes(p.id)
);

const PATH_TO_ID = PAGE_REGISTRY.reduce((acc, p) => {
  acc[p.path] = p.id;
  return acc;
}, {});

/** The full set of page ids a user is allowed to access. */
export function getAllowedPageIds(user) {
  if (!user) return [];
  if (isAdmin(user)) return PAGE_REGISTRY.map((p) => p.id);
  const granted = Array.isArray(user.page_permissions) ? user.page_permissions : [];
  const allowed = new Set(DEFAULT_RESEARCHER_PAGES);
  granted.forEach((id) => {
    if (!ADMIN_ONLY_PAGES.has(id)) allowed.add(id);
  });
  return Array.from(allowed);
}

/** Whether a user can access a given page id. */
export function canAccessPage(user, pageId) {
  if (isAdmin(user)) return true;
  return getAllowedPageIds(user).includes(pageId);
}

/** Whether a user can access a given route path. */
export function canAccessPath(user, path) {
  const id = PATH_TO_ID[path];
  if (!id) return true; // unmanaged routes (e.g. detail pages) stay open
  return canAccessPage(user, id);
}