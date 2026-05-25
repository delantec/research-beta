import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  TrendingUp, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Users,
  ArrowRight
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import StatsCard from "../components/dashboard/StatsCard";
import RecentTickets from "../components/dashboard/RecentTickets";
import CategoryChart from "../components/dashboard/CategoryChart";
import PriorityDistribution from "../components/dashboard/PriorityDistribution";

export default function Dashboard() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    loadUser();
  }, []);

  const loadUser = async () => {
    try {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    } catch (error) {
      console.error("Error loading user:", error);
    }
  };

  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets'],
    queryFn: () => base44.entities.Ticket.list('-created_date'),
    initialData: [],
  });

  const isStaff = user?.role === 'admin';
  const myTickets = tickets.filter(t => t.created_by === user?.email);
  const displayTickets = isStaff ? tickets : myTickets;

  const stats = {
    total: displayTickets.length,
    open: displayTickets.filter(t => t.status === 'open').length,
    in_progress: displayTickets.filter(t => t.status === 'in_progress').length,
    resolved: displayTickets.filter(t => t.status === 'resolved' || t.status === 'closed').length,
  };

  const avgResolutionTime = () => {
    const resolved = displayTickets.filter(t => t.resolved_at);
    if (resolved.length === 0) return "N/A";
    
    const totalTime = resolved.reduce((sum, ticket) => {
      const created = new Date(ticket.created_date);
      const resolvedDate = new Date(ticket.resolved_at);
      return sum + (resolvedDate - created);
    }, 0);
    
    const avgHours = totalTime / resolved.length / 1000 / 60 / 60;
    return `${avgHours.toFixed(1)}h`;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight">
              Welcome back{user?.full_name ? `, ${user.full_name.split(' ')[0]}` : ''}
            </h1>
            <p className="text-slate-600 mt-2 text-lg">
              {isStaff ? "Manage and resolve support tickets" : "Track your support requests"}
            </p>
          </div>
          <Link to={createPageUrl("SubmitTicket")}>
            <Button className="bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white shadow-lg shadow-cyan-500/30 transition-all duration-300 hover:shadow-xl hover:shadow-cyan-500/40">
              <AlertCircle className="w-5 h-5 mr-2" />
              Report New Issue
            </Button>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatsCard
            title="Total Tickets"
            value={stats.total}
            icon={Users}
            gradient="from-violet-500 to-purple-600"
            description={isStaff ? "All tickets" : "Your tickets"}
          />
          <StatsCard
            title="Open"
            value={stats.open}
            icon={AlertCircle}
            gradient="from-amber-500 to-orange-600"
            description="Awaiting response"
          />
          <StatsCard
            title="In Progress"
            value={stats.in_progress}
            icon={Clock}
            gradient="from-blue-500 to-cyan-600"
            description="Being worked on"
          />
          <StatsCard
            title="Resolved"
            value={stats.resolved}
            icon={CheckCircle2}
            gradient="from-emerald-500 to-green-600"
            description="Completed tickets"
          />
        </div>

        {/* Charts Row */}
        {isStaff && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CategoryChart tickets={tickets} isLoading={isLoading} />
            <PriorityDistribution tickets={tickets} isLoading={isLoading} />
          </div>
        )}

        {/* Average Resolution Time Card */}
        <Card className="border-none shadow-xl bg-gradient-to-br from-slate-50 to-white">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <TrendingUp className="w-5 h-5 text-cyan-500" />
              Performance Metrics
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 mb-1">Average Resolution Time</p>
                <p className="text-3xl font-bold text-slate-900">{avgResolutionTime()}</p>
              </div>
              <div className="w-16 h-16 bg-gradient-to-br from-cyan-100 to-blue-100 rounded-2xl flex items-center justify-center">
                <Clock className="w-8 h-8 text-cyan-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Tickets */}
        <RecentTickets tickets={displayTickets} isLoading={isLoading} isStaff={isStaff} />

        {/* View All Link */}
        <div className="flex justify-center">
          <Link to={createPageUrl(isStaff ? "AllTickets" : "MyTickets")}>
            <Button variant="outline" className="group border-slate-300 hover:border-cyan-500 hover:bg-cyan-50 transition-all duration-300">
              View All Tickets
              <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}