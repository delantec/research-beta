
import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  LayoutDashboard, 
  Ticket, 
  PlusCircle, 
  FileText,
  Menu,
  X,
  LogOut,
  User,
  BarChart,
  Settings as SettingsIcon, // Added SettingsIcon import
  Code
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
import { Badge } from "@/components/ui/badge";

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [user, setUser] = useState(null);
  const [ticketCounts, setTicketCounts] = useState({
    open: 0,
    in_progress: 0,
    total: 0
  });

  useEffect(() => {
    loadUser();
    loadTicketCounts();
  }, []);

  const loadUser = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const loadTicketCounts = async () => {
    try {
      const tickets = await base44.entities.Ticket.list();
      setTicketCounts({
        open: tickets.filter(t => t.status === 'open').length,
        in_progress: tickets.filter(t => t.status === 'in_progress').length,
        total: tickets.length
      });
    } catch (error) {
      console.error("Error loading ticket counts:", error);
    }
  };

  const isStaff = user?.role === 'admin';

  const navigationItems = [
    {
      title: "Dashboard",
      url: createPageUrl("Dashboard"),
      icon: LayoutDashboard,
    },
    {
      title: "Submit Ticket",
      url: createPageUrl("SubmitTicket"),
      icon: PlusCircle,
    },
    {
      title: "My Tickets",
      url: createPageUrl("MyTickets"),
      icon: FileText,
    },
    ...(isStaff ? [
      {
        title: "All Tickets",
        url: createPageUrl("AllTickets"),
        icon: Ticket,
      },
      {
        title: "Analytics",
        url: createPageUrl("Analytics"),
        icon: BarChart,
      },
      {
        title: "Settings", // Added Settings navigation item
        url: createPageUrl("Settings"),
        icon: SettingsIcon,
      },
      {
        title: "Developer",
        url: createPageUrl("Developer"),
        icon: Code,
      }
    ] : [])
  ];

  return (
    <SidebarProvider>
      <style>{`
        :root {
          --navy-950: #0a1628;
          --navy-900: #0f2744;
          --navy-800: #1a3a5c;
          --cyan-500: #06b6d4;
          --cyan-400: #22d3ee;
          --amber-500: #f59e0b;
          --emerald-500: #10b981;
        }
      `}</style>
      
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 via-white to-slate-100">
        <Sidebar className="border-r border-slate-200/60 backdrop-blur-xl bg-white/80">
          <SidebarHeader className="border-b border-slate-200/60 p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-cyan-500/20">
                <Ticket className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900 text-lg tracking-tight">ServiceDesk</h2>
                <p className="text-xs text-slate-500 font-medium">IT Support Portal</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className="p-3">
            <SidebarGroup>
              <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                Navigation
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navigationItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton 
                        asChild 
                        className={`
                          hover:bg-gradient-to-r hover:from-cyan-50 hover:to-blue-50 
                          hover:text-cyan-700 transition-all duration-300 rounded-xl mb-1
                          ${location.pathname === item.url 
                            ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30' 
                            : 'text-slate-600'
                          }
                        `}
                      >
                        <Link to={item.url} className="flex items-center gap-3 px-4 py-3">
                          <item.icon className="w-5 h-5" />
                          <span className="font-semibold">{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup className="mt-4">
              <SidebarGroupLabel className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-3 py-2">
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className="px-4 py-3 space-y-3">
                  <div className="flex items-center justify-between p-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-200/50">
                    <span className="text-sm font-medium text-slate-700">Open</span>
                    <Badge className="bg-amber-500 text-white font-bold shadow-md">
                      {ticketCounts.open}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl border border-blue-200/50">
                    <span className="text-sm font-medium text-slate-700">In Progress</span>
                    <Badge className="bg-blue-500 text-white font-bold shadow-md">
                      {ticketCounts.in_progress}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-gradient-to-r from-slate-50 to-gray-50 rounded-xl border border-slate-200/50">
                    <span className="text-sm font-medium text-slate-700">Total</span>
                    <Badge className="bg-slate-600 text-white font-bold shadow-md">
                      {ticketCounts.total}
                    </Badge>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-200/60 p-4">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-slate-50 to-gray-50">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-full flex items-center justify-center shadow-md">
                <User className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 text-sm truncate">
                  {user?.full_name || "User"}
                </p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => base44.auth.logout()}
                className="hover:bg-red-50 hover:text-red-600 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col">
          <header className="bg-white/80 backdrop-blur-xl border-b border-slate-200/60 px-6 py-4 md:hidden shadow-sm">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors duration-200" />
              <h1 className="text-xl font-bold text-slate-900">ServiceDesk</h1>
            </div>
          </header>

          <div className="flex-1 overflow-auto">
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}
