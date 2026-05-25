import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, ArrowRight } from "lucide-react";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { motion } from "framer-motion";

const statusColors = {
  open: "bg-amber-100 text-amber-800 border-amber-300",
  in_progress: "bg-blue-100 text-blue-800 border-blue-300",
  resolved: "bg-emerald-100 text-emerald-800 border-emerald-300",
  closed: "bg-slate-100 text-slate-800 border-slate-300",
};

const priorityColors = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

export default function RecentTickets({ tickets, isLoading, isStaff }) {
  const recentTickets = tickets.slice(0, 5);

  return (
    <Card className="border-none shadow-xl bg-white">
      <CardHeader className="border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-slate-900">
          <FileText className="w-5 h-5 text-cyan-500" />
          Recent Tickets
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-6 space-y-4">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : recentTickets.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-slate-400" />
            </div>
            <p className="text-slate-500 font-medium">No tickets yet</p>
            <p className="text-sm text-slate-400 mt-1">Submit your first ticket to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentTickets.map((ticket, index) => (
              <motion.div
                key={ticket.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Link 
                  to={createPageUrl("TicketDetails") + `?id=${ticket.id}`}
                  className="block p-6 hover:bg-gradient-to-r hover:from-cyan-50/50 hover:to-blue-50/50 transition-all duration-300 group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-gradient-to-br from-cyan-100 to-blue-100 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300">
                      <FileText className="w-6 h-6 text-cyan-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4 mb-2">
                        <h3 className="font-semibold text-slate-900 truncate group-hover:text-cyan-600 transition-colors">
                          {ticket.title}
                        </h3>
                        <ArrowRight className="w-5 h-5 text-slate-400 flex-shrink-0 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all" />
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-1 mb-3">
                        {ticket.description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={`${statusColors[ticket.status]} border font-medium`}>
                          {ticket.status.replace('_', ' ')}
                        </Badge>
                        <Badge className={`${priorityColors[ticket.priority]} font-medium`}>
                          {ticket.priority}
                        </Badge>
                        <span className="text-xs text-slate-500 font-medium">
                          {format(new Date(ticket.created_date), "MMM d, yyyy")}
                        </span>
                        {isStaff && (
                          <span className="text-xs text-slate-500">
                            • {ticket.created_by}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}