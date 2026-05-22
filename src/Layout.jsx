import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  Users,
  ScrollText,
  LogOut,
  User,
  ShieldCheck,
  Sun,
  Moon,
  Activity,
  Download,
  ScanSearch,
  BarChart2,
  ClipboardCheck,
  RotateCcw,
  Tv2,
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import RoleBadge from "@/components/cas/RoleBadge";
import ObserverBanner from "@/components/cas/ObserverBanner";
import { isObserverUser } from "@/lib/roles";
import CassieChat from "@/components/cassie/CassieChat";

const navItems = [
  { title: "Dashboard", url: "/cas-dashboard", icon: LayoutDashboard },
  { title: "New Assessment", url: "/new-assessment", icon: PlusCircle },
  { title: "Assessments", url: "/assessments", icon: ClipboardList },
  { title: "User Management", url: "/user-management", icon: Users },
  { title: "Audit Log", url: "/audit-log", icon: ScrollText },
  { title: "Social Pressure", url: "/social-pressure", icon: Activity },
  { title: "Scorer Control", url: "/scorer-control", icon: ShieldCheck },
  { title: "Export Center", url: "/export", icon: Download },
  { title: "Algorithm Detection", url: "/algorithm-detection", icon: ScanSearch },
  { title: "SIA Dashboard", url: "/sia-dashboard", icon: BarChart2 },
  { title: "Approval Queue", url: "/approval-queue", icon: ClipboardCheck },
  { title: "My Assessor Queue", url: "/assessor-queue", icon: RotateCcw },
  { title: "TikTok Assessment", url: "/tiktok-cas", icon: Tv2 },
];

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("cas-theme");
    if (saved) return saved === "dark";
    return true;
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cas-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);
    const handler = (e) => setUser((u) => ({ ...u, full_name: e.detail.full_name }));
    window.addEventListener("userProfileUpdated", handler);
    return () => window.removeEventListener("userProfileUpdated", handler);
  }, []);

  const isActive = (url) => location.pathname === url;

  const sidebar = (
    <div className="w-64 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-full">
      {/* Brand */}
      <div className="p-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <img
            src="https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/ade99f808_caslogo.png"
            alt="CAS Logo"
            className="w-10 h-10 rounded-xl object-cover flex-shrink-0"
          />
          <h2 className="font-bold text-slate-100 text-sm leading-tight">Assessment &amp; Certification System</h2>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">Navigation</p>
        {navItems.map((item) => {
          const active = isActive(item.url);
          return (
            <Link
              key={item.url}
              to={item.url}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                active
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              }`}
            >
              <item.icon className="w-4 h-4 flex-shrink-0" />
              <span>{item.title}</span>
            </Link>
          );
        })}

        {/* Role badge */}
        {user && (
          <div className="pt-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">Your Role</p>
            <div className="px-3 py-1">
              <RoleBadge role={user.role} />
              {user.status && user.status !== "active" && (
                <div className="mt-2 px-2 py-1 bg-red-900/30 border border-red-700 rounded text-xs text-red-400 font-medium">
                  Account {user.status}
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Footer */}
      <div className="border-t border-slate-800 p-4 space-y-2">
        <button
          onClick={() => setDark((d) => !d)}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
        >
          {dark ? <Sun className="w-4 h-4 text-yellow-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
          {dark ? "Light Mode" : "Dark Mode"}
        </button>

        <div className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-lg border border-slate-700">
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
            <User className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-slate-100 text-xs truncate">{user?.full_name || "User"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.email}</p>
          </div>
          <button
            onClick={() => base44.auth.logout()}
            className="p-1.5 rounded hover:bg-red-900/40 hover:text-red-400 text-slate-500 transition-colors"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex w-full bg-slate-950 text-slate-100">
      {/* Desktop sidebar */}
      <div className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:w-64 z-30">
        {sidebar}
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="relative flex flex-col w-64 h-full z-50">
            {sidebar}
          </div>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col md:pl-64 min-h-screen">
        {/* Mobile header */}
        <header className="md:hidden bg-slate-900 border-b border-slate-800 px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-400 hover:bg-slate-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <img
            src="https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/ade99f808_caslogo.png"
            alt="CAS Logo"
            className="w-7 h-7 rounded-lg object-cover"
          />
          <h1 className="text-sm font-bold text-slate-100">Assessment &amp; Certification System</h1>
        </header>

        {isObserverUser(user) && <ObserverBanner />}
        <div className="flex-1 overflow-auto">{children}</div>
      </div>

      <CassieChat />
    </div>
  );
}