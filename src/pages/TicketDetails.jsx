import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeft, 
  Clock, 
  User, 
  FileText, 
  MessageSquare,
  Paperclip,
  Send,
  CheckCircle2,
  Lock
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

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

export default function TicketDetails() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const ticketId = urlParams.get('id');
  
  const [user, setUser] = useState(null);
  const [newComment, setNewComment] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [updateData, setUpdateData] = useState({});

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

  const isStaff = user?.role === 'admin';

  const { data: ticket, isLoading: ticketLoading } = useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: async () => {
      const tickets = await base44.entities.Ticket.list();
      return tickets.find(t => t.id === ticketId);
    },
    enabled: !!ticketId,
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery({
    queryKey: ['comments', ticketId],
    queryFn: async () => {
      const allComments = await base44.entities.Comment.list('-created_date');
      return allComments.filter(c => c.ticket_id === ticketId).reverse();
    },
    enabled: !!ticketId,
  });

  const updateTicketMutation = useMutation({
    mutationFn: (data) => base44.entities.Ticket.update(ticketId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ticket', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setUpdateData({});
    },
  });

  const createCommentMutation = useMutation({
    mutationFn: (commentData) => base44.entities.Comment.create(commentData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comments', ticketId] });
      setNewComment("");
      setIsInternal(false);
    },
  });

  const handleStatusChange = (newStatus) => {
    const data = { status: newStatus };
    if (newStatus === 'resolved' && !ticket.resolved_at) {
      data.resolved_at = new Date().toISOString();
    }
    updateTicketMutation.mutate(data);
  };

  const handleAssign = (email) => {
    updateTicketMutation.mutate({ assigned_to: email });
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    
    createCommentMutation.mutate({
      ticket_id: ticketId,
      content: newComment,
      is_internal: isInternal,
      commenter_name: user?.full_name,
      commenter_email: user?.email,
    });
  };

  const handleResolve = () => {
    if (!updateData.resolution_notes?.trim()) {
      alert("Please add resolution notes");
      return;
    }
    
    updateTicketMutation.mutate({
      status: 'resolved',
      resolved_at: new Date().toISOString(),
      resolution_notes: updateData.resolution_notes,
    });
  };

  if (ticketLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <Skeleton className="h-12 w-64" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
        <div className="max-w-5xl mx-auto">
          <Alert variant="destructive">
            <AlertDescription>Ticket not found</AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => navigate(createPageUrl(isStaff ? "AllTickets" : "MyTickets"))}
              className="mb-4 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Tickets
            </Button>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-6">
              {/* Ticket Details Card */}
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-cyan-50/50 to-blue-50/50">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <CardTitle className="text-2xl text-slate-900">
                        {ticket.title}
                      </CardTitle>
                      <Badge className={`${statusColors[ticket.status]} border font-bold px-3 py-1 text-sm`}>
                        {ticket.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge className={`${priorityColors[ticket.priority]} font-medium`}>
                        {ticket.priority} priority
                      </Badge>
                      <Badge variant="outline" className="font-medium">
                        {ticket.category}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* Description */}
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-2 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-cyan-500" />
                      Description
                    </h3>
                    <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {ticket.description}
                    </p>
                  </div>

                  {/* Attachments */}
                  {ticket.attachment_urls && ticket.attachment_urls.length > 0 && (
                    <div>
                      <h3 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <Paperclip className="w-4 h-4 text-cyan-500" />
                        Attachments
                      </h3>
                      <div className="space-y-2">
                        {ticket.attachment_urls.map((url, index) => (
                          <a
                            key={index}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 p-3 bg-slate-50 rounded-lg hover:bg-slate-100 transition-colors border border-slate-200"
                          >
                            <Paperclip className="w-4 h-4 text-slate-500" />
                            <span className="text-sm text-slate-700">Attachment {index + 1}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Resolution Notes */}
                  {ticket.resolution_notes && (
                    <div className="p-4 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl border border-emerald-200">
                      <h3 className="font-semibold text-emerald-900 mb-2 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        Resolution
                      </h3>
                      <p className="text-emerald-800 leading-relaxed">{ticket.resolution_notes}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Comments Section */}
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <MessageSquare className="w-5 h-5 text-cyan-500" />
                    Comments & Updates
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* Comments List */}
                  <div className="space-y-4">
                    {commentsLoading ? (
                      Array(2).fill(0).map((_, i) => (
                        <Skeleton key={i} className="h-24 w-full" />
                      ))
                    ) : comments.length === 0 ? (
                      <p className="text-center text-slate-500 py-8">No comments yet</p>
                    ) : (
                      comments.map((comment) => {
                        const showComment = isStaff || !comment.is_internal;
                        if (!showComment) return null;
                        
                        return (
                          <div
                            key={comment.id}
                            className={`p-4 rounded-xl border ${
                              comment.is_internal
                                ? 'bg-purple-50 border-purple-200'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-full flex items-center justify-center">
                                  <User className="w-4 h-4 text-white" />
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900 text-sm">
                                    {comment.commenter_name}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    {format(new Date(comment.created_date), "MMM d, yyyy 'at' h:mm a")}
                                  </p>
                                </div>
                              </div>
                              {comment.is_internal && (
                                <Badge className="bg-purple-500 text-white text-xs">
                                  <Lock className="w-3 h-3 mr-1" />
                                  Internal
                                </Badge>
                              )}
                            </div>
                            <p className="text-slate-700 whitespace-pre-wrap ml-10">
                              {comment.content}
                            </p>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Add Comment */}
                  <div className="space-y-3 pt-4 border-t border-slate-200">
                    <Textarea
                      placeholder="Add a comment or update..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      className="min-h-24 border-slate-300 focus:border-cyan-500 focus:ring-cyan-500"
                    />
                    <div className="flex items-center justify-between">
                      {isStaff && (
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={isInternal}
                            onChange={(e) => setIsInternal(e.target.checked)}
                            className="rounded border-slate-300"
                          />
                          Internal note (staff only)
                        </label>
                      )}
                      <Button
                        onClick={handleAddComment}
                        disabled={!newComment.trim() || createCommentMutation.isPending}
                        className="ml-auto bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        Add Comment
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Info Card */}
              <Card className="border-none shadow-xl bg-white">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="text-sm font-semibold text-slate-900">
                    Ticket Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Created By
                    </p>
                    <p className="text-sm text-slate-900 font-medium">{ticket.created_by}</p>
                  </div>
                  <Separator />
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Created On
                    </p>
                    <p className="text-sm text-slate-900 font-medium">
                      {format(new Date(ticket.created_date), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                  <Separator />
                  <div>
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Last Updated
                    </p>
                    <p className="text-sm text-slate-900 font-medium">
                      {format(new Date(ticket.updated_date), "MMM d, yyyy 'at' h:mm a")}
                    </p>
                  </div>
                  {ticket.resolved_at && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                          Resolved On
                        </p>
                        <p className="text-sm text-emerald-600 font-medium">
                          {format(new Date(ticket.resolved_at), "MMM d, yyyy 'at' h:mm a")}
                        </p>
                      </div>
                    </>
                  )}
                  {ticket.assigned_to && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                          Assigned To
                        </p>
                        <p className="text-sm text-slate-900 font-medium">{ticket.assigned_to}</p>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Staff Actions */}
              {isStaff && (
                <Card className="border-none shadow-xl bg-white">
                  <CardHeader className="border-b border-slate-100">
                    <CardTitle className="text-sm font-semibold text-slate-900">
                      Staff Actions
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-4">
                    {/* Status Update */}
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold text-slate-700">Update Status</Label>
                      <Select value={ticket.status} onValueChange={handleStatusChange}>
                        <SelectTrigger className="border-slate-300 focus:border-cyan-500">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="in_progress">In Progress</SelectItem>
                          <SelectItem value="resolved">Resolved</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Assign Ticket */}
                    <div className="space-y-2">
                      <Label className="text-xs font-semibold text-slate-700">Assign To</Label>
                      <Select value={ticket.assigned_to || ""} onValueChange={handleAssign}>
                        <SelectTrigger className="border-slate-300 focus:border-cyan-500">
                          <SelectValue placeholder="Unassigned" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={null}>Unassigned</SelectItem>
                          <SelectItem value={user?.email}>{user?.email}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Resolution Notes */}
                    {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                      <div className="space-y-2">
                        <Label className="text-xs font-semibold text-slate-700">Resolution Notes</Label>
                        <Textarea
                          placeholder="Describe how this issue was resolved..."
                          value={updateData.resolution_notes || ""}
                          onChange={(e) => setUpdateData({ ...updateData, resolution_notes: e.target.value })}
                          className="min-h-20 border-slate-300 focus:border-cyan-500"
                        />
                        <Button
                          onClick={handleResolve}
                          disabled={updateTicketMutation.isPending}
                          className="w-full bg-emerald-500 hover:bg-emerald-600 text-white"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Mark as Resolved
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}