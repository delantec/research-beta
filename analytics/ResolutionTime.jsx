import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Clock } from "lucide-react";

export default function ResolutionTime({ tickets, isLoading }) {
  const resolutionData = React.useMemo(() => {
    const resolvedTickets = tickets.filter(t => t.resolved_at);
    
    const categories = {};
    resolvedTickets.forEach(ticket => {
      const created = new Date(ticket.created_date);
      const resolved = new Date(ticket.resolved_at);
      const hours = (resolved - created) / 1000 / 60 / 60;
      
      if (!categories[ticket.category]) {
        categories[ticket.category] = { total: 0, count: 0 };
      }
      categories[ticket.category].total += hours;
      categories[ticket.category].count++;
    });

    return Object.entries(categories).map(([name, data]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1),
      hours: (data.total / data.count).toFixed(1),
    })).sort((a, b) => b.hours - a.hours);
  }, [tickets]);

  return (
    <Card className="border-none shadow-xl bg-white">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <Clock className="w-5 h-5 text-cyan-500" />
          Avg Resolution Time by Category
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {resolutionData.length === 0 ? (
          <div className="h-80 flex items-center justify-center">
            <p className="text-slate-400">No resolved tickets yet</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={resolutionData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis 
                type="number"
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
                label={{ value: 'Hours', position: 'insideBottom', offset: -5 }}
              />
              <YAxis 
                type="category"
                dataKey="name"
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
                width={100}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'white',
                  border: 'none',
                  borderRadius: '12px',
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                }}
                formatter={(value) => [`${value} hours`, 'Avg Time']}
              />
              <Bar 
                dataKey="hours" 
                fill="url(#resolutionGradient)"
                radius={[0, 8, 8, 0]}
              />
              <defs>
                <linearGradient id="resolutionGradient" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ef4444" />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}