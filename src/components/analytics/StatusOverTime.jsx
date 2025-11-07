import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Activity } from "lucide-react";
import { format, startOfMonth, subMonths } from "date-fns";

export default function StatusOverTime({ tickets, isLoading }) {
  const statusData = React.useMemo(() => {
    // Get last 6 months
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const monthDate = subMonths(new Date(), i);
      months.push({
        date: startOfMonth(monthDate),
        label: format(monthDate, 'MMM'),
        open: 0,
        in_progress: 0,
        resolved: 0,
      });
    }

    // Count status per month based on creation
    tickets.forEach(ticket => {
      const createdMonth = startOfMonth(new Date(ticket.created_date));
      const monthData = months.find(m => m.date.getTime() === createdMonth.getTime());
      if (monthData) {
        if (ticket.status === 'open') {
          monthData.open++;
        } else if (ticket.status === 'in_progress') {
          monthData.in_progress++;
        } else if (ticket.status === 'resolved' || ticket.status === 'closed') {
          monthData.resolved++;
        }
      }
    });

    return months;
  }, [tickets]);

  return (
    <Card className="border-none shadow-xl bg-white">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <Activity className="w-5 h-5 text-cyan-500" />
          Status Distribution Over Time
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {statusData.every(m => m.open === 0 && m.in_progress === 0 && m.resolved === 0) ? (
          <div className="h-96 flex items-center justify-center">
            <p className="text-slate-400">No data available</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={450}>
            <AreaChart data={statusData}>
              <defs>
                <linearGradient id="colorOpen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="colorProgress" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                </linearGradient>
                <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis 
                dataKey="label" 
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
              />
              <YAxis 
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="open"
                stroke="#f59e0b"
                fillOpacity={1}
                fill="url(#colorOpen)"
                name="Open"
              />
              <Area
                type="monotone"
                dataKey="in_progress"
                stroke="#3b82f6"
                fillOpacity={1}
                fill="url(#colorProgress)"
                name="In Progress"
              />
              <Area
                type="monotone"
                dataKey="resolved"
                stroke="#10b981"
                fillOpacity={1}
                fill="url(#colorResolved)"
                name="Resolved"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}