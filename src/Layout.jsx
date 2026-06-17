import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sun, Moon, LogOut } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ObserverBanner from "@/components/cas/ObserverBanner";
import { isObserverUser, getUserRoles } from "@/lib/roles";
import CassieChat from "@/components/cassie/CassieChat";

const ENTERPRISE_ONLY_ROLES = new Set([
  "super_admin",
  "lead_enterprise_assessor",
  "enterprise_assessor",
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
  { icon: "✉️", label: "Messages", url: "/messaging" },
  { icon: "🏢", label: "Enterprise Dashboard", url: "/enterprise-dashboard", enterpriseOnly: true },
  { icon: "🏛️", label: "Enterprise Assessments", url: "/enterprise-assessments", enterpriseOnly: true },
  { icon: "💰", label: "Economic Impact Analysis", url: "/economic-impact-analyses", enterpriseOnly: true },
  { icon: "⚖️", label: "Economic Impact Comparisons", url: "/economic-impact-comparisons", enterpriseOnly: true },
  { icon: "🛡️", label: "Export Approvals", url: "/export-approvals", enterpriseOnly: true },
];

function canSeeEnterprise(user) {
  const roles = getUserRoles(user);
  return roles.some((r) => ENTERPRISE_ONLY_ROLES.has(r));
}

function SidebarContent({ activePath, dark, toggleTheme, user, onNavClick }) {
  const enterpriseVisible = canSeeEnterprise(user);
  const visibleItems = navItems.filter((item) => !item.enterpriseOnly || enterpriseVisible);
  return (
    <div className="w-64 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-full">
      <nav className="flex-1 p-6 overflow-y-auto min-h-0">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Navigation</p>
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

  return (
    <div className="min-h-screen flex w-full bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:w-64 z-30">
        <SidebarContent
          activePath={location.pathname}
          dark={dark}
          toggleTheme={toggleTheme}
          user={user}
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
          <h1 className="text-sm font-bold text-slate-100">Assessment &amp; Certification System</h1>
        </header>

        {isObserverUser(user) && <ObserverBanner />}
        <div className="flex-1 overflow-auto">{children}</div>
      </div>

      <CassieChat />
    </div>
  );
}