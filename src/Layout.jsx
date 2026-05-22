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
  ChevronRight,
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
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import RoleBadge from "@/components/cas/RoleBadge";
import ObserverBanner from "@/components/cas/ObserverBanner";
import { isObserverUser } from "@/lib/roles";
import CassieChat from "@/components/cassie/CassieChat";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("cas-theme");
    if (saved) return saved === "dark";
    return true; // default to dark mode
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("cas-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);

    const handler = (e) => {
      setUser((u) => ({ ...u, full_name: e.detail.full_name }));
    };
    window.addEventListener("userProfileUpdated", handler);
    return () => window.removeEventListener("userProfileUpdated", handler);
  }, []);

  const role = user?.role;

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

  const isActive = (url) => location.pathname === url;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
        <Sidebar className="border-r border-slate-200/60 bg-white/90 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/90">
          {/* Brand */}
          <SidebarHeader className="border-b border-slate-100 dark:border-slate-700 p-5">
            <div className="flex items-center gap-3">
              <img
                src="https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/ade99f808_caslogo.png"
                alt="CAS Logo"
                className="w-12 h-12 rounded-xl object-cover"
              />
              <div>
                <h2 className="font-bold text-slate-900 dark:text-slate-100 text-base leading-tight">Assessment & Certification System</h2>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent className="p-3">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-3 py-2">
                Navigation
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        className={`
                          transition-all duration-200 rounded-xl mb-0.5
                          ${isActive(item.url)
                            ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/25"
                            : "text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-700 dark:hover:text-indigo-300"
                          }
                        `}
                      >
                        <Link to={item.url} className="flex items-center gap-3 px-4 py-3">
                          <item.icon className="w-4 h-4 flex-shrink-0" />
                          <span className="font-semibold text-sm">{item.title}</span>
                          {isActive(item.url) && <ChevronRight className="w-3 h-3 ml-auto opacity-70" />}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {/* Role Panel */}
            {user && (
              <SidebarGroup className="mt-4">
                <SidebarGroupLabel className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider px-3 py-2">
                  Your Role
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="px-3 py-2">
                    <RoleBadge role={user.role} />
                    {user.status && user.status !== "active" && (
                      <div className="mt-2 px-2 py-1 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 font-medium">
                        Account {user.status}
                      </div>
                    )}
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-100 dark:border-slate-700 p-4 space-y-2">
            {/* Dark mode toggle */}
            <button
              onClick={() => setDark((d) => !d)}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {dark ? <Sun className="w-4 h-4 text-yellow-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
              {dark ? "Light Mode" : "Dark Mode"}
            </button>

            {/* User card */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800">
              <div className="w-9 h-9 bg-gradient-to-br from-indigo-400 to-purple-500 rounded-full flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 dark:text-slate-100 text-sm truncate">{user?.full_name || "User"}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => base44.auth.logout()}
                className="hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 transition-colors flex-shrink-0"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Mobile header */}
          <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/60 dark:border-slate-700/60 px-5 py-4 md:hidden shadow-sm">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="hover:bg-slate-100 dark:hover:bg-slate-800 p-2 rounded-lg transition-colors" />
              <div className="flex items-center gap-2">
                <img
                  src="https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/ade99f808_caslogo.png"
                  alt="CAS Logo"
                  className="w-7 h-7 rounded-lg object-cover"
                />
                <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">Assessment & Certification System</h1>
              </div>
            </div>
          </header>

          {isObserverUser(user) && <ObserverBanner />}
          <div className="flex-1 overflow-auto">{children}</div>
        </main>
        <CassieChat />
      </div>
    </SidebarProvider>
  );
}