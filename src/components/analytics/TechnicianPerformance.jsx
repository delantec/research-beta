import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Users } from "lucide-react";

export default function TechnicianPerformance({ tickets, isLoading }) {
  const performanceData = React.useMemo(() => {
    const techStats = {};
    
    tickets.forEach(ticket => {
      if (ticket.assigned_to) {
        if (!techStats[ticket.assigned_to]) {
          techStats[ticket.assigned_to] = {
            name: ticket.assigned_to.split('@')[0],
            total: 0,
            resolved: 0,
            pending: 0,
          };
        }
        techStats[ticket.assigned_to].total++;
        if (ticket.status === 'resolved' || ticket.status === 'closed') {
          techStats[ticket.assigned_to].resolved++;
        } else {
          techStats[ticket.assigned_to].pending++;
        }
      }
    });

    return Object.values(techStats).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [tickets]);

  return (
    <Card className="border-none shadow-xl bg-white">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <Users className="w-5 h-5 text-cyan-500" />
          Technician Performance
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        {performanceData.length === 0 ? (
          <div className="h-80 flex items-center justify-center">
            <p className="text-slate-400">No assigned tickets yet</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={350}>
            <BarChart data={performanceData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis 
                type="number"
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
              />
              <YAxis 
                type="category"
                dataKey="name"
                stroke="#64748b"
                style={{ fontSize: '12px', fontWeight: 500 }}
                width={120}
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
              <Bar 
                dataKey="resolved" 
                fill="#10b981" 
                name="Resolved"
                radius={[0, 4, 4, 0]}
                stackId="a"
              />
              <Bar 
                dataKey="pending" 
                fill="#f59e0b" 
                name="Pending"
                radius={[0, 4, 4, 0]}
                stackId="a"
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}