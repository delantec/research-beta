import React, { useState, useEffect } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import {
  LayoutDashboard, ClipboardList, PlusCircle, Users, ScrollText,
  Activity, Cpu, FileOutput, ShieldAlert, Globe,
  LogOut, Menu, X, TrendingUp, GraduationCap, ClipboardCheck,
  ListChecks, Zap, MessageCircle
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getUserRoles } from "@/lib/roles";
import CASSIEChat from "@/components/cas/CASSIEChat";

const NAV_ITEMS = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/" },
  { label: "Assessments", icon: ClipboardList, path: "/assessments" },
  { label: "New Assessment", icon: PlusCircle, path: "/new-assessment", roles: ["admin","assessor","authority","researcher"] },
  { label: "Assessor Queue", icon: ListChecks, path: "/assessor-queue", roles: ["admin","assessor","authority"] },
  { label: "Approval Queue", icon: ClipboardCheck, path: "/approval-queue", roles: ["admin","authority"] },
  { label: "SIA Dashboard", icon: Globe, path: "/sia-dashboard", roles: ["admin","assessor","authority"] },
  { label: "Social Pressure", icon: TrendingUp, path: "/social-pressure", roles: ["admin","assessor","authority"] },
  { label: "ASM Scorer", icon: Activity, path: "/scorer-control", roles: ["admin","assessor","authority"] },
  { label: "Algorithm Detection", icon: ShieldAlert, path: "/algorithm-detection", roles: ["admin","authority"] },
  { label: "TikTok CAS", icon: Zap, path: "/tiktok-assessment", roles: ["admin","assessor","authority"] },
  { label: "Export Center", icon: FileOutput, path: "/export-center", roles: ["admin","authority"] },
  { label: "Users", icon: Users, path: "/users", roles: ["admin"] },
  { label: "Audit Log", icon: ScrollText, path: "/audit-log", roles: ["admin","authority"] },
];

export default function Layout({ user: initialUser }) {
  const [user, setUser] = useState(initialUser || null);
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cassieOpen, setCassieOpen] = useState(false);

  useEffect(() => {
    if (!initialUser) {
      base44.auth.me().then(setUser).catch(console.error);
    }
    const handler = () => base44.auth.me().then(setUser).catch(console.error);
    window.addEventListener("userProfileUpdated", handler);
    return () => window.removeEventListener("userProfileUpdated", handler);
  }, []);

  const userRoles = getUserRoles(user);

  const visibleNav = NAV_ITEMS.filter(item => {
    if (!item.roles) return true;
    if (!user) return false;
    return item.roles.some(r => userRoles.includes(r));
  });

  const handleLogout = () => base44.auth.logout("/");

  return (
    <div className="min-h-screen bg-background flex">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={cn(
        "fixed top-0 left-0 h-full w-60 bg-slate-900 z-50 flex flex-col transition-transform duration-200",
        sidebarOpen ? "translate-x-0" : "-translate-x-full",
        "lg:translate-x-0 lg:static lg:z-auto"
      )}>
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-bold text-sm">CAS Platform</p>
              <p className="text-slate-400 text-xs">Cognitive Attentional Standard</p>
            </div>
            <button className="lg:hidden text-slate-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {visibleNav.map(item => {
            const active = location.pathname === item.path || (item.path !== "/" && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm mb-0.5 transition-colors",
                  active ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="px-2 pb-2">
          <button
            onClick={() => setCassieOpen(v => !v)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Ask CASSIE
          </button>
        </div>

        {user && (
          <div className="p-3 border-t border-slate-700">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-white text-xs font-medium truncate">{user.full_name || user.email}</p>
                <p className="text-slate-400 text-xs truncate">{userRoles[0] || user.role}</p>
              </div>
              <button onClick={handleLogout} className="text-slate-400 hover:text-white ml-2">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b bg-white dark:bg-slate-900">
          <button onClick={() => setSidebarOpen(true)}><Menu className="w-5 h-5" /></button>
          <p className="font-semibold text-sm">CAS Platform</p>
          <div />
        </header>

        <main className="flex-1 overflow-auto">
          <Outlet />
        </main>
      </div>

      {cassieOpen && <CASSIEChat onClose={() => setCassieOpen(false)} />}
    </div>
  );
}