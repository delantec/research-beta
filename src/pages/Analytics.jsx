
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Download, 
  TrendingUp, 
  BarChart3, 
  PieChart as PieChartIcon,
  Calendar,
  Users,
  FileText
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StatsCard from "../components/dashboard/StatsCard";
import CategoryChart from "../components/dashboard/CategoryChart";
import PriorityDistribution from "../components/dashboard/PriorityDistribution";
import MonthlyTrends from "../components/analytics/MonthlyTrends";
import ResolutionTime from "../components/analytics/ResolutionTime";
import TechnicianPerformance from "../components/analytics/TechnicianPerformance";
import StatusOverTime from "../components/analytics/StatusOverTime";
import ReportGenerator from "../components/analytics/ReportGenerator";
import { motion } from "framer-motion";
import { format } from "date-fns";

export default function Analytics() {
  const [user, setUser] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [showReport, setShowReport] = useState(false);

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

  const { data: comments = [] } = useQuery({
    queryKey: ['all-comments'],
    queryFn: () => base44.entities.Comment.list(),
    initialData: [],
  });

  const isStaff = user?.role === 'admin';

  // Calculate comprehensive stats
  const stats = React.useMemo(() => {
    const total = tickets.length;
    const open = tickets.filter(t => t.status === 'open').length;
    const inProgress = tickets.filter(t => t.status === 'in_progress').length;
    const resolved = tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length;
    
    const resolvedTickets = tickets.filter(t => t.resolved_at);
    let avgResolutionHours = 0;
    if (resolvedTickets.length > 0) {
      const totalTime = resolvedTickets.reduce((sum, ticket) => {
        const created = new Date(ticket.created_date);
        const resolvedDate = new Date(ticket.resolved_at);
        return sum + (resolvedDate - created);
      }, 0);
      avgResolutionHours = (totalTime / resolvedTickets.length / 1000 / 60 / 60).toFixed(1);
    }

    // Category breakdown
    const categoryStats = {};
    tickets.forEach(t => {
      categoryStats[t.category] = (categoryStats[t.category] || 0) + 1;
    });

    // Priority breakdown
    const priorityStats = {};
    tickets.forEach(t => {
      priorityStats[t.priority] = (priorityStats[t.priority] || 0) + 1;
    });

    // Technician stats
    const technicianStats = {};
    tickets.filter(t => t.assigned_to).forEach(t => {
      if (!technicianStats[t.assigned_to]) {
        technicianStats[t.assigned_to] = { total: 0, resolved: 0 };
      }
      technicianStats[t.assigned_to].total++;
      if (t.status === 'resolved' || t.status === 'closed') {
        technicianStats[t.assigned_to].resolved++;
      }
    });

    return {
      total,
      open,
      inProgress,
      resolved,
      avgResolutionHours,
      categoryStats,
      priorityStats,
      technicianStats,
      totalComments: comments.length,
    };
  }, [tickets, comments]);

  const generatePrintableReport = () => {
    setShowReport(true);
  };

  const exportToCSV = () => {
    setExporting(true);
    
    try {
      // Prepare ticket data
      const csvData = tickets.map(ticket => ({
        'Ticket ID': ticket.id,
        'Title': ticket.title,
        'Description': ticket.description,
        'Category': ticket.category,
        'Priority': ticket.priority,
        'Status': ticket.status,
        'Created By': ticket.created_by,
        'Assigned To': ticket.assigned_to || 'Unassigned',
        'Created Date': format(new Date(ticket.created_date), 'yyyy-MM-dd HH:mm:ss'),
        'Updated Date': ticket.updated_date ? format(new Date(ticket.updated_date), 'yyyy-MM-dd HH:mm:ss') : '',
        'Resolved Date': ticket.resolved_at ? format(new Date(ticket.resolved_at), 'yyyy-MM-dd HH:mm:ss') : '',
        'Resolution Notes': ticket.resolution_notes || '',
      }));

      // Convert to CSV
      const headers = Object.keys(csvData[0]);
      const csvContent = [
        headers.join(','),
        ...csvData.map(row => 
          headers.map(header => {
            const value = row[header]?.toString() || '';
            // Escape commas and quotes
            return `"${value.replace(/"/g, '""')}"`;
          }).join(',')
        )
      ].join('\n');

      // Create analytics summary
      const analyticsContent = [
        '\n\n=== ANALYTICS SUMMARY ===',
        `Report Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}`,
        '',
        'OVERALL STATISTICS',
        `Total Tickets: ${stats.total}`,
        `Open Tickets: ${stats.open}`,
        `In Progress: ${stats.inProgress}`,
        `Resolved/Closed: ${stats.resolved}`,
        `Average Resolution Time: ${stats.avgResolutionHours}h`,
        `Total Comments: ${stats.totalComments}`,
        '',
        'CATEGORY BREAKDOWN',
        ...Object.entries(stats.categoryStats).map(([cat, count]) => 
          `${cat}: ${count} (${((count / stats.total) * 100).toFixed(1)}%)`
        ),
        '',
        'PRIORITY BREAKDOWN',
        ...Object.entries(stats.priorityStats).map(([priority, count]) => 
          `${priority}: ${count} (${((count / stats.total) * 100).toFixed(1)}%)`
        ),
        '',
        'TECHNICIAN PERFORMANCE',
        ...Object.entries(stats.technicianStats).map(([tech, data]) => 
          `${tech}: ${data.total} total, ${data.resolved} resolved (${((data.resolved / data.total) * 100).toFixed(1)}%)`
        ),
      ].join('\n');

      const fullContent = csvContent + analyticsContent;

      // Download
      const blob = new Blob([fullContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `tickets_report_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Export error:", error);
      alert("Error exporting data. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const exportDetailedReport = async () => {
    setExporting(true);
    
    try {
      // Generate a comprehensive text report
      const reportLines = [
        '=' .repeat(80),
        'IT TICKETING SYSTEM - COMPREHENSIVE ANALYTICS REPORT',
        '='.repeat(80),
        `Generated: ${format(new Date(), 'MMMM d, yyyy - HH:mm:ss')}`,
        `Report Period: All Time`,
        '',
        '=' .repeat(80),
        'EXECUTIVE SUMMARY',
        '='.repeat(80),
        '',
        `Total Tickets Submitted: ${stats.total}`,
        `Currently Open: ${stats.open} (${((stats.open / stats.total) * 100).toFixed(1)}%)`,
        `In Progress: ${stats.inProgress} (${((stats.inProgress / stats.total) * 100).toFixed(1)}%)`,
        `Resolved/Closed: ${stats.resolved} (${((stats.resolved / stats.total) * 100).toFixed(1)}%)`,
        `Average Resolution Time: ${stats.avgResolutionHours} hours`,
        `Total Comments/Updates: ${stats.totalComments}`,
        '',
        '=' .repeat(80),
        'TICKET BREAKDOWN BY CATEGORY',
        '='.repeat(80),
        '',
        ...Object.entries(stats.categoryStats)
          .sort(([,a], [,b]) => b - a)
          .map(([cat, count]) => {
            const percentage = ((count / stats.total) * 100).toFixed(1);
            const bar = '█'.repeat(Math.floor(percentage / 2));
            return `${cat.padEnd(20)} | ${count.toString().padStart(4)} tickets | ${percentage.padStart(5)}% | ${bar}`;
          }),
        '',
        '=' .repeat(80),
        'TICKET BREAKDOWN BY PRIORITY',
        '='.repeat(80),
        '',
        ...Object.entries(stats.priorityStats)
          .sort(([,a], [,b]) => b - a)
          .map(([priority, count]) => {
            const percentage = ((count / stats.total) * 100).toFixed(1);
            const bar = '█'.repeat(Math.floor(percentage / 2));
            return `${priority.padEnd(20)} | ${count.toString().padStart(4)} tickets | ${percentage.padStart(5)}% | ${bar}`;
          }),
        '',
        '=' .repeat(80),
        'TECHNICIAN PERFORMANCE',
        '='.repeat(80),
        '',
        ...Object.entries(stats.technicianStats)
          .sort(([,a], [,b]) => b.resolved - a.resolved)
          .map(([tech, data]) => {
            const resolvedPercent = ((data.resolved / data.total) * 100).toFixed(1);
            return [
              `Technician: ${tech}`,
              `  Total Assigned: ${data.total}`,
              `  Resolved: ${data.resolved} (${resolvedPercent}%)`,
              `  Pending: ${data.total - data.resolved}`,
              ''
            ].join('\n');
          }),
        '=' .repeat(80),
        'RECENT TICKETS (Last 10)',
        '='.repeat(80),
        '',
        ...tickets.slice(0, 10).map(ticket => {
          return [
            `ID: ${ticket.id}`,
            `Title: ${ticket.title}`,
            `Status: ${ticket.status} | Priority: ${ticket.priority} | Category: ${ticket.category}`,
            `Created: ${format(new Date(ticket.created_date), 'MMM d, yyyy HH:mm')} by ${ticket.created_by}`,
            `Assigned to: ${ticket.assigned_to || 'Unassigned'}`,
            '-'.repeat(80),
            ''
          ].join('\n');
        }),
        '',
        '=' .repeat(80),
        'END OF REPORT',
        '='.repeat(80),
      ];

      const reportContent = reportLines.join('\n');

      // Download as text file
      const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `detailed_report_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.txt`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Export error:", error);
      alert("Error generating report. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
        <div className="max-w-7xl mx-auto">
          <Card className="p-12 text-center">
            <p className="text-slate-600">Analytics page is only accessible to IT staff.</p>
          </Card>
        </div>
      </div>
    );
  }

  if (showReport) {
    return (
      <ReportGenerator
        tickets={tickets}
        comments={comments}
        stats={stats}
        onClose={() => setShowReport(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div>
              <h1 className="text-4xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                <BarChart3 className="w-10 h-10 text-cyan-500" />
                Analytics Dashboard
              </h1>
              <p className="text-slate-600 mt-2 text-lg">
                Comprehensive ticket analytics and reporting
              </p>
            </div>
            <div className="flex gap-3 flex-wrap">
              <Button
                onClick={generatePrintableReport}
                disabled={exporting || tickets.length === 0}
                className="bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white shadow-lg shadow-emerald-500/30"
              >
                <FileText className="w-4 h-4 mr-2" />
                Generate PDF Report
              </Button>
              <Button
                onClick={exportToCSV}
                disabled={exporting || tickets.length === 0}
                variant="outline"
                className="border-slate-300 hover:border-cyan-500 hover:bg-cyan-50"
              >
                {exporting ? (
                  "Exporting..."
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-2" />
                    Export CSV
                  </>
                )}
              </Button>
              <Button
                onClick={exportDetailedReport}
                disabled={exporting || tickets.length === 0}
                variant="outline"
                className="border-slate-300 hover:border-blue-500 hover:bg-blue-50"
              >
                {exporting ? (
                  "Generating..."
                ) : (
                  <>
                    <FileText className="w-4 h-4 mr-2" />
                    Text Report
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <StatsCard
              title="Total Tickets"
              value={stats.total}
              icon={FileText}
              gradient="from-violet-500 to-purple-600"
              description="All time"
            />
            <StatsCard
              title="Open Tickets"
              value={stats.open}
              icon={TrendingUp}
              gradient="from-amber-500 to-orange-600"
              description={`${((stats.open / stats.total) * 100 || 0).toFixed(1)}% of total`}
            />
            <StatsCard
              title="Avg Resolution Time"
              value={`${stats.avgResolutionHours}h`}
              icon={Calendar}
              gradient="from-blue-500 to-cyan-600"
              description="Hours to resolve"
            />
            <StatsCard
              title="Total Comments"
              value={stats.totalComments}
              icon={Users}
              gradient="from-emerald-500 to-green-600"
              description="User interactions"
            />
          </div>
        </motion.div>

        {/* Charts Tabs */}
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="status">Status</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <CategoryChart tickets={tickets} isLoading={isLoading} />
              <PriorityDistribution tickets={tickets} isLoading={isLoading} />
            </motion.div>
          </TabsContent>

          <TabsContent value="trends" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <MonthlyTrends tickets={tickets} isLoading={isLoading} />
            </motion.div>
          </TabsContent>

          <TabsContent value="performance" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-6"
            >
              <TechnicianPerformance tickets={tickets} isLoading={isLoading} />
              <ResolutionTime tickets={tickets} isLoading={isLoading} />
            </motion.div>
          </TabsContent>

          <TabsContent value="status" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <StatusOverTime tickets={tickets} isLoading={isLoading} />
            </motion.div>
          </TabsContent>
        </Tabs>

        {/* Summary Card */}
        <Card className="border-none shadow-xl bg-gradient-to-br from-white to-slate-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-slate-900">
              <PieChartIcon className="w-5 h-5 text-cyan-500" />
              Quick Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl border border-amber-200">
              <p className="text-sm text-slate-600 mb-1">Most Common Category</p>
              <p className="text-2xl font-bold text-slate-900">
                {Object.entries(stats.categoryStats).sort(([,a], [,b]) => b - a)[0]?.[0] || 'N/A'}
              </p>
            </div>
            <div className="p-4 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border border-blue-200">
              <p className="text-sm text-slate-600 mb-1">Resolution Rate</p>
              <p className="text-2xl font-bold text-slate-900">
                {((stats.resolved / stats.total) * 100 || 0).toFixed(1)}%
              </p>
            </div>
            <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border border-purple-200">
              <p className="text-sm text-slate-600 mb-1">Active Technicians</p>
              <p className="text-2xl font-bold text-slate-900">
                {Object.keys(stats.technicianStats).length}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
