import React from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, ArrowRight, User } from "lucide-react";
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

const categoryEmojis = {
  hardware: "🖥️",
  software: "💿",
  network: "🌐",
  access: "🔐",
  email: "📧",
  other: "📋",
};

export default function TicketList({ tickets, isLoading, isStaff }) {
  if (isLoading) {
    return (
      <div className="grid gap-4">
        {Array(5).fill(0).map((_, i) => (
          <Card key={i} className="p-6">
            <div className="flex items-start gap-4">
              <Skeleton className="h-12 w-12 rounded-xl" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-full" />
                <div className="flex gap-2">
                  <Skeleton className="h-6 w-20 rounded-full" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (tickets.length === 0) {
    return (
      <Card className="p-12 text-center border-none shadow-xl">
        <div className="w-20 h-20 bg-gradient-to-br from-slate-100 to-slate-200 rounded-full flex items-center justify-center mx-auto mb-4">
          <FileText className="w-10 h-10 text-slate-400" />
        </div>
        <h3 className="text-xl font-semibold text-slate-900 mb-2">No tickets found</h3>
        <p className="text-slate-500">
          {isStaff ? "All caught up! No tickets to show." : "You haven't submitted any tickets yet."}
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4">
      {tickets.map((ticket, index) => (
        <motion.div
          key={ticket.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.05 }}
        >
          <Link to={createPageUrl("TicketDetails") + `?id=${ticket.id}`}>
            <Card className="p-6 border-none shadow-lg hover:shadow-xl transition-all duration-300 group cursor-pointer bg-white">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 bg-gradient-to-br from-cyan-100 to-blue-100 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300 text-2xl">
                  {categoryEmojis[ticket.category]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4 mb-2">
                    <h3 className="font-bold text-lg text-slate-900 group-hover:text-cyan-600 transition-colors">
                      {ticket.title}
                    </h3>
                    <ArrowRight className="w-5 h-5 text-slate-400 flex-shrink-0 group-hover:text-cyan-500 group-hover:translate-x-1 transition-all" />
                  </div>
                  <p className="text-slate-600 line-clamp-2 mb-4">
                    {ticket.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={`${statusColors[ticket.status]} border font-medium px-3 py-1`}>
                      {ticket.status.replace('_', ' ')}
                    </Badge>
                    <Badge className={`${priorityColors[ticket.priority]} font-medium px-3 py-1`}>
                      {ticket.priority}
                    </Badge>
                    <Badge variant="outline" className="font-medium">
                      {ticket.category}
                    </Badge>
                    <span className="text-sm text-slate-500 font-medium ml-2">
                      {format(new Date(ticket.created_date), "MMM d, yyyy 'at' h:mm a")}
                    </span>
                    {isStaff && (
                      <div className="flex items-center gap-1 text-sm text-slate-600 ml-2">
                        <User className="w-4 h-4" />
                        <span>{ticket.created_by}</span>
                      </div>
                    )}
                    {ticket.assigned_to && (
                      <Badge className="bg-purple-100 text-purple-700 font-medium">
                        Assigned: {ticket.assigned_to}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}