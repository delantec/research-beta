import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp } from "lucide-react";
import { format, startOfMonth, subMonths } from "date-fns";

export default function MonthlyTrends({ tickets, isLoading }) {
  const monthlyData = React.useMemo(() => {
    // Get last 12 months
    const months = [];
    for (let i = 11; i >= 0; i--) {
      const monthDate = subMonths(new Date(), i);
      months.push({
        date: startOfMonth(monthDate),
        label: format(monthDate, 'MMM yyyy'),
        created: 0,
        resolved: 0,
      });
    }

    // Count tickets per month
    tickets.forEach(ticket => {
      const createdMonth = startOfMonth(new Date(ticket.created_date));
      const monthData = months.find(m => m.date.getTime() === createdMonth.getTime());
      if (monthData) {
        monthData.created++;
      }

      if (ticket.resolved_at) {
        const resolvedMonth = startOfMonth(new Date(ticket.resolved_at));
        const resolvedMonthData = months.find(m => m.date.getTime() === resolvedMonth.getTime());
        if (resolvedMonthData) {
          resolvedMonthData.resolved++;
        }
      }
    });

    return months;
  }, [tickets]);

  return (
    <Card className="border-none shadow-xl bg-white">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <TrendingUp className="w-5 h-5 text-cyan-500" />
          Monthly Ticket Trends
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {monthlyData.every(m => m.created === 0) ? (
          <div className="h-80 flex items-center justify-center">
            <p className="text-slate-400">No data available</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={monthlyData}>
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
              <Line 
                type="monotone" 
                dataKey="created" 
                stroke="#06b6d4" 
                strokeWidth={3}
                name="Created"
                dot={{ fill: '#06b6d4', r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="resolved" 
                stroke="#10b981" 
                strokeWidth={3}
                name="Resolved"
                dot={{ fill: '#10b981', r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}