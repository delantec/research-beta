import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sun, Moon, LogOut, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { isAdmin } from "@/lib/roles";

const adminOnlyItems = new Set([
  "/user-management",
  "/audit-log",
  "/approval-queue",
  "/assessor-queue",
]);

const navItems = [
  { icon: "📊", label: "Dashboard", url: "/cas-dashboard" },
  { icon: "➕", label: "New Assessment", url: "/new-assessment" },
  { icon: "📋", label: "Assessments", url: "/assessments" },
  { icon: "👥", label: "User Management", url: "/user-management" },
  { icon: "📜", label: "Audit Log", url: "/audit-log" },
  { icon: "📡", label: "ASM Scoring", url: "/asm-scoring" },
  { icon: "📥", label: "Export Center", url: "/export" },
  { icon: "🔍", label: "Algorithm Detection", url: "/algorithm-detection" },
  { icon: "📊", label: "SIA Dashboard", url: "/sia-dashboard" },
  { icon: "✅", label: "Approval Queue", url: "/approval-queue" },
  { icon: "🔄", label: "My Assessor Queue", url: "/assessor-queue" },
  { icon: "🌐", label: "C.A.S. API", url: "/tiktok-cas" },
  { icon: "🇪🇺", label: "DSA Risk Module", url: "/dsa-risk" },
  { icon: "⚖️", label: "Comparison Dashboard", url: "/comparison" },
  { icon: "💬", label: "Feedback", url: "/messaging" },
];

function SidebarContent({ activePath, dark, toggleTheme, user, researcherCounts, onNavClick }) {
  const adminUser = isAdmin(user);
  const visibleItems = navItems.filter((item) => {
    if (adminOnlyItems.has(item.url)) return adminUser;
    return true;
  });

  return (
    <div className="w-64 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-full">
      <div className="p-4 border-b border-slate-800">
        <h1 className="text-sm font-bold text-indigo-400 tracking-wide">C.A.S. Research Beta v1.0</h1>
      </div>

      <nav className="flex-1 p-4 overflow-y-auto min-h-0">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">Navigation</p>
        <div className="space-y-1">
          {visibleItems.map((item) => {
            const active = activePath === item.url;
            return (
              <Link
                key={item.url}
                to={item.url}
                onClick={onNavClick}
                className={`flex items-center gap-2 text-xs py-2 px-3 rounded transition-colors ${
                  active
                    ? "text-indigo-300 bg-indigo-900/40 font-semibold border border-indigo-600/40"
                    : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-100"
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Admin: Researcher Assessment Counts */}
        {adminUser && researcherCounts && researcherCounts.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <Users className="w-3 h-3" /> Researcher Counts
            </p>
            <div className="space-y-1">
              {researcherCounts.map((r) => (
                <div key={r.email} className="flex items-center justify-between text-xs py-1.5 px-2 rounded hover:bg-slate-800/30">
                  <span className="text-slate-300 truncate flex-1">{r.full_name || r.email}</span>
                  <span className="text-indigo-400 font-mono ml-2 flex-shrink-0">
                    {r.count}/{r.limit ?? "∞"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-800 p-4 space-y-3">
        <button
          onClick={toggleTheme}
          className="w-full text-xs text-slate-400 py-2 px-3 rounded hover:bg-slate-800/50 transition-colors text-left flex items-center gap-2"
        >
          {dark ? <Sun className="w-4 h-4 text-yellow-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
          {dark ? "Light Mode" : "Dark Mode"}
        </button>

        {user && (
          <div className="flex items-center gap-3 p-3 bg-slate-800/30 rounded-lg border border-slate-700">
            <div className="w-7 h-7 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-100 truncate">{user?.full_name || "User"}</p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
            <button
              onClick={() => base44.auth.logout()}
              className="p-1 rounded hover:bg-red-900/40 hover:text-red-400 text-slate-500 transition-colors flex-shrink-0"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("cas-theme");
    return saved ? saved === "dark" : false;
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [researcherCounts, setResearcherCounts] = useState([]);

  useEffect(() => {
    const isDark = localStorage.getItem("cas-theme") === "dark";
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("cas-theme", next ? "dark" : "light");
      return next;
    });
  };

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);
    const handler = (e) => setUser((u) => ({ ...u, full_name: e.detail.full_name }));
    window.addEventListener("userProfileUpdated", handler);
    return () => window.removeEventListener("userProfileUpdated", handler);
  }, []);

  // Load researcher counts for admin sidebar
  useEffect(() => {
    if (!user || !isAdmin(user)) return;
    (async () => {
      try {
        const users = await base44.entities.User.list();
        const researchers = users.filter((u) => u.role === "researcher");
        const counts = await Promise.all(
          researchers.map(async (r) => {
            const assessments = await base44.entities.Assessment.filter({ created_by_id: r.id });
            return {
              email: r.email,
              full_name: r.full_name || `${r.first_name || ""} ${r.last_name || ""}`.trim(),
              count: assessments.length,
              limit: r.assessment_limit ?? 5,
            };
          })
        );
        setResearcherCounts(counts);
      } catch (e) { /* silent */ }
    })();
  }, [user]);

  return (
    <div className="min-h-screen flex w-full bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:w-64 z-30">
        <SidebarContent
          activePath={location.pathname}
          dark={dark}
          toggleTheme={toggleTheme}
          user={user}
          researcherCounts={researcherCounts}
          onNavClick={() => {}}
        />
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative flex flex-col w-64 h-full z-50">
            <SidebarContent
              activePath={location.pathname}
              dark={dark}
              toggleTheme={toggleTheme}
              user={user}
              researcherCounts={researcherCounts}
              onNavClick={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col md:pl-64 min-h-screen">
        <header className="md:hidden bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-sm font-bold text-slate-100">C.A.S. Research Beta v1.0</h1>
        </header>

        <div className="flex-1 overflow-auto">{children}</div>
      </div>
    </div>
  );
}