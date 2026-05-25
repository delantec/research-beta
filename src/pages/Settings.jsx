
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Settings as SettingsIcon, 
  Users, 
  Database, 
  Activity,
  Shield,
  Search,
  UserCheck,
  UserX,
  Clock,
  FileText,
  MessageSquare,
  AlertCircle,
  HardDrive,
  Trash2,
  AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Settings() {
  const [user, setUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(null);
  const queryClient = useQueryClient();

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

  const { data: users = [], isLoading: usersLoading } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list('-created_date'),
    initialData: [],
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['all-tickets'],
    queryFn: () => base44.entities.Ticket.list('-created_date'),
    initialData: [],
  });

  const { data: comments = [] } = useQuery({
    queryKey: ['all-comments'],
    queryFn: () => base44.entities.Comment.list('-created_date'),
    initialData: [],
  });

  const updateUserMutation = useMutation({
    mutationFn: ({ userId, role }) => base44.entities.User.update(userId, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const deleteTicketsMutation = useMutation({
    mutationFn: async (status) => {
      const ticketsToDelete = status === 'all' 
        ? tickets 
        : tickets.filter(t => t.status === status);
      
      for (const ticket of ticketsToDelete) {
        await base44.entities.Ticket.delete(ticket.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      setShowDeleteDialog(null);
      setDeleteConfirm("");
      alert("Data deleted successfully!");
    },
  });

  const deleteCommentsMutation = useMutation({
    mutationFn: async () => {
      for (const comment of comments) {
        await base44.entities.Comment.delete(comment.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-comments'] });
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      setShowDeleteDialog(null);
      setDeleteConfirm("");
      alert("All comments deleted successfully!");
    },
  });

  const handleRoleChange = async (userId, newRole) => {
    if (userId === user?.id) {
      alert("You cannot change your own role!");
      return;
    }
    
    if (confirm(`Are you sure you want to change this user's role to ${newRole}?`)) {
      updateUserMutation.mutate({ userId, role: newRole });
    }
  };

  const filteredUsers = users.filter(u => 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Calculate system stats
  const systemStats = {
    totalUsers: users.length,
    adminUsers: users.filter(u => u.role === 'admin').length,
    regularUsers: users.filter(u => u.role === 'user').length,
    totalTickets: tickets.length,
    totalComments: comments.length,
    openTickets: tickets.filter(t => t.status === 'open').length,
    resolvedTickets: tickets.filter(t => t.status === 'resolved' || t.status === 'closed').length,
    inProgressTickets: tickets.filter(t => t.status === 'in_progress').length,
  };

  // Storage calculations (approximate)
  const storageStats = React.useMemo(() => {
    const ticketsSize = tickets.length * 2.5; // KB per ticket (including attachments estimation)
    const commentsSize = comments.length * 1.2; // KB per comment
    const usersSize = users.length * 0.8; // KB per user
    
    const totalUsedKB = ticketsSize + commentsSize + usersSize;
    const totalUsedMB = totalUsedKB / 1024;
    const storageLimitMB = 500; // 500 MB limit (configurable)
    const percentageUsed = (totalUsedMB / storageLimitMB) * 100;
    
    return {
      ticketsSize: ticketsSize.toFixed(2),
      commentsSize: commentsSize.toFixed(2),
      usersSize: usersSize.toFixed(2),
      totalUsedKB: totalUsedKB.toFixed(2),
      totalUsedMB: totalUsedMB.toFixed(2),
      storageLimitMB,
      availableMB: (storageLimitMB - totalUsedMB).toFixed(2),
      percentageUsed: percentageUsed.toFixed(1),
      isNearLimit: percentageUsed > 80,
      isCritical: percentageUsed > 95,
    };
  }, [tickets, comments, users]);

  // Generate activity logs
  const activityLogs = React.useMemo(() => {
    const logs = [];

    // Ticket activities
    tickets.slice(0, 50).forEach(ticket => {
      logs.push({
        id: `ticket-${ticket.id}`,
        type: 'ticket_created',
        user: ticket.created_by,
        description: `Created ticket: ${ticket.title}`,
        timestamp: ticket.created_date,
        icon: FileText,
        color: 'text-blue-600',
      });

      if (ticket.resolved_at) {
        logs.push({
          id: `ticket-resolved-${ticket.id}`,
          type: 'ticket_resolved',
          user: ticket.assigned_to || 'System',
          description: `Resolved ticket: ${ticket.title}`,
          timestamp: ticket.resolved_at,
          icon: UserCheck,
          color: 'text-green-600',
        });
      }
    });

    // Comment activities
    comments.slice(0, 50).forEach(comment => {
      logs.push({
        id: `comment-${comment.id}`,
        type: 'comment_added',
        user: comment.commenter_email,
        description: `Added comment on ticket`,
        timestamp: comment.created_date,
        icon: MessageSquare,
        color: 'text-purple-600',
      });
    });

    // Sort by timestamp
    return logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)).slice(0, 100);
  }, [tickets, comments]);

  const handleDeleteData = (type) => {
    if (deleteConfirm !== "DELETE") {
      alert("Please type DELETE to confirm");
      return;
    }

    if (type === 'resolved') {
      deleteTicketsMutation.mutate('resolved');
    } else if (type === 'closed') {
      deleteTicketsMutation.mutate('closed');
    } else if (type === 'all-tickets') {
      deleteTicketsMutation.mutate('all');
    } else if (type === 'comments') {
      deleteCommentsMutation.mutate();
    }
  };

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6 md:p-8">
        <div className="max-w-7xl mx-auto">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              You don't have permission to access this page. Only administrators can access settings.
            </AlertDescription>
          </Alert>
        </div>
      </div>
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
          <div className="mb-8">
            <h1 className="text-4xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
              <SettingsIcon className="w-10 h-10 text-cyan-500" />
              System Settings
            </h1>
            <p className="text-slate-600 mt-2 text-lg">
              Manage users, view system data, and monitor activity logs
            </p>
          </div>
        </motion.div>

        {/* Tabs */}
        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto bg-white shadow-md">
            <TabsTrigger value="users" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Users className="w-4 h-4 mr-2" />
              Users
            </TabsTrigger>
            <TabsTrigger value="storage" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <HardDrive className="w-4 h-4 mr-2" />
              Storage
            </TabsTrigger>
            <TabsTrigger value="data" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Database className="w-4 h-4 mr-2" />
              Data
            </TabsTrigger>
            <TabsTrigger value="logs" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Activity className="w-4 h-4 mr-2" />
              Logs
            </TabsTrigger>
          </TabsList>

          {/* User Management Tab */}
          <TabsContent value="users" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <Card className="border-none shadow-lg bg-gradient-to-br from-violet-50 to-purple-50">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-600 mb-1">Total Users</p>
                        <p className="text-3xl font-bold text-slate-900">{systemStats.totalUsers}</p>
                      </div>
                      <div className="w-12 h-12 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center">
                        <Users className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-lg bg-gradient-to-br from-amber-50 to-orange-50">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-600 mb-1">Administrators</p>
                        <p className="text-3xl font-bold text-slate-900">{systemStats.adminUsers}</p>
                      </div>
                      <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center">
                        <Shield className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-cyan-50">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-slate-600 mb-1">Regular Users</p>
                        <p className="text-3xl font-bold text-slate-900">{systemStats.regularUsers}</p>
                      </div>
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-xl flex items-center justify-center">
                        <UserCheck className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Users Table */}
              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <Users className="w-5 h-5 text-cyan-500" />
                      User Directory
                    </CardTitle>
                    <div className="relative w-full md:w-64">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <Input
                        placeholder="Search users..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="text-left p-4 text-sm font-semibold text-slate-700">User</th>
                          <th className="text-left p-4 text-sm font-semibold text-slate-700">Email</th>
                          <th className="text-left p-4 text-sm font-semibold text-slate-700">Role</th>
                          <th className="text-left p-4 text-sm font-semibold text-slate-700">Joined</th>
                          <th className="text-left p-4 text-sm font-semibold text-slate-700">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-full flex items-center justify-center">
                                  <span className="text-white font-semibold text-sm">
                                    {u.full_name?.charAt(0) || u.email?.charAt(0) || '?'}
                                  </span>
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900">{u.full_name || 'N/A'}</p>
                                  {u.id === user?.id && (
                                    <Badge className="bg-purple-100 text-purple-700 text-xs">You</Badge>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="p-4">
                              <p className="text-slate-700">{u.email}</p>
                            </td>
                            <td className="p-4">
                              <Badge className={u.role === 'admin' ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-blue-100 text-blue-800 border-blue-300'}>
                                {u.role === 'admin' ? (
                                  <><Shield className="w-3 h-3 mr-1" /> Administrator</>
                                ) : (
                                  <><UserCheck className="w-3 h-3 mr-1" /> User</>
                                )}
                              </Badge>
                            </td>
                            <td className="p-4">
                              <p className="text-sm text-slate-600">
                                {format(new Date(u.created_date), 'MMM d, yyyy')}
                              </p>
                            </td>
                            <td className="p-4">
                              {u.id !== user?.id && (
                                <Select
                                  value={u.role}
                                  onValueChange={(value) => handleRoleChange(u.id, value)}
                                  disabled={updateUserMutation.isPending}
                                >
                                  <SelectTrigger className="w-32">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="user">User</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                  </SelectContent>
                                </Select>
                              )}
                              {u.id === user?.id && (
                                <span className="text-sm text-slate-500 italic">Current user</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Storage Management Tab */}
          <TabsContent value="storage" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              {/* Storage Warning Alert */}
              {storageStats.isNearLimit && (
                <Alert variant={storageStats.isCritical ? "destructive" : "default"} className="mb-6">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    {storageStats.isCritical 
                      ? "Critical: Storage is almost full! Please delete old data to free up space."
                      : "Warning: Storage usage is above 80%. Consider cleaning up old data."}
                  </AlertDescription>
                </Alert>
              )}

              {/* Storage Overview Card */}
              <Card className="border-none shadow-xl overflow-hidden">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-cyan-50 to-blue-50">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <HardDrive className="w-6 h-6 text-cyan-500" />
                    Storage Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Storage Bar */}
                    <div>
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-semibold text-slate-700">Storage Usage</span>
                        <span className="text-2xl font-bold text-slate-900">
                          {storageStats.totalUsedMB} MB / {storageStats.storageLimitMB} MB
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-6 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            storageStats.isCritical 
                              ? 'bg-gradient-to-r from-red-500 to-red-600' 
                              : storageStats.isNearLimit
                              ? 'bg-gradient-to-r from-amber-500 to-orange-600'
                              : 'bg-gradient-to-r from-cyan-500 to-blue-600'
                          }`}
                          style={{ width: `${Math.min(parseFloat(storageStats.percentageUsed), 100)}%` }}
                        >
                          <div className="h-full flex items-center justify-end pr-2">
                            <span className="text-white text-xs font-bold">
                              {storageStats.percentageUsed}%
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-between text-sm text-slate-600 mt-2">
                        <span>{storageStats.totalUsedMB} MB used</span>
                        <span>{storageStats.availableMB} MB available</span>
                      </div>
                    </div>

                    {/* Storage Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl border-2 border-blue-200">
                        <div className="flex items-center justify-between mb-2">
                          <FileText className="w-8 h-8 text-blue-600" />
                          <span className="text-2xl font-bold text-blue-900">
                            {storageStats.ticketsSize} KB
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-700">Tickets Storage</p>
                        <p className="text-xs text-slate-600 mt-1">{tickets.length} records</p>
                      </div>

                      <div className="p-4 bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl border-2 border-purple-200">
                        <div className="flex items-center justify-between mb-2">
                          <MessageSquare className="w-8 h-8 text-purple-600" />
                          <span className="text-2xl font-bold text-purple-900">
                            {storageStats.commentsSize} KB
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-700">Comments Storage</p>
                        <p className="text-xs text-slate-600 mt-1">{comments.length} records</p>
                      </div>

                      <div className="p-4 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200">
                        <div className="flex items-center justify-between mb-2">
                          <Users className="w-8 h-8 text-green-600" />
                          <span className="text-2xl font-bold text-green-900">
                            {storageStats.usersSize} KB
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-700">Users Storage</p>
                        <p className="text-xs text-slate-600 mt-1">{users.length} records</p>
                      </div>
                    </div>

                    {/* Storage Limits Info */}
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                      <h3 className="font-semibold text-slate-900 mb-3">Storage Information</h3>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-slate-600">Total Limit</p>
                          <p className="font-bold text-slate-900">{storageStats.storageLimitMB} MB</p>
                        </div>
                        <div>
                          <p className="text-slate-600">Available Space</p>
                          <p className="font-bold text-green-600">{storageStats.availableMB} MB</p>
                        </div>
                        <div>
                          <p className="text-slate-600">Used Space</p>
                          <p className="font-bold text-cyan-600">{storageStats.totalUsedMB} MB</p>
                        </div>
                        <div>
                          <p className="text-slate-600">Usage Percentage</p>
                          <p className={`font-bold ${
                            storageStats.isCritical ? 'text-red-600' : 
                            storageStats.isNearLimit ? 'text-amber-600' : 
                            'text-slate-900'
                          }`}>
                            {storageStats.percentageUsed}%
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Data Management Card */}
              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100 bg-gradient-to-r from-red-50 to-orange-50">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-slate-900">
                      <Trash2 className="w-6 h-6 text-red-500" />
                      Data Management & Cleanup
                    </CardTitle>
                    <Badge className="bg-red-100 text-red-800 border-red-300">
                      Danger Zone
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-6">
                  <Alert className="mb-6 border-amber-300 bg-amber-50">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-900">
                      <strong>Warning:</strong> Deleting data is permanent and cannot be undone. 
                      Please be absolutely sure before proceeding.
                    </AlertDescription>
                  </Alert>

                  <div className="space-y-4">
                    {/* Delete Resolved Tickets */}
                    <div className="p-4 border-2 border-slate-200 rounded-xl hover:border-blue-300 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-900 mb-1 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-blue-600" />
                            Delete Resolved Tickets
                          </h3>
                          <p className="text-sm text-slate-600 mb-2">
                            Remove all tickets marked as "Resolved". This will free up approximately{' '}
                            <strong>{(systemStats.resolvedTickets * 2.5 / 1024).toFixed(2)} MB</strong>
                          </p>
                          <p className="text-xs text-slate-500">
                            {systemStats.resolvedTickets} resolved tickets will be deleted
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          className="border-blue-300 text-blue-700 hover:bg-blue-50"
                          onClick={() => setShowDeleteDialog('resolved')}
                          disabled={systemStats.resolvedTickets === 0}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* Delete Closed Tickets */}
                    <div className="p-4 border-2 border-slate-200 rounded-xl hover:border-purple-300 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-900 mb-1 flex items-center gap-2">
                            <FileText className="w-5 h-5 text-purple-600" />
                            Delete Closed Tickets
                          </h3>
                          <p className="text-sm text-slate-600 mb-2">
                            Remove all tickets marked as "Closed". This will free up approximately{' '}
                            <strong>{(tickets.filter(t => t.status === 'closed').length * 2.5 / 1024).toFixed(2)} MB</strong>
                          </p>
                          <p className="text-xs text-slate-500">
                            {tickets.filter(t => t.status === 'closed').length} closed tickets will be deleted
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          className="border-purple-300 text-purple-700 hover:bg-purple-50"
                          onClick={() => setShowDeleteDialog('closed')}
                          disabled={tickets.filter(t => t.status === 'closed').length === 0}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* Delete All Comments */}
                    <div className="p-4 border-2 border-slate-200 rounded-xl hover:border-orange-300 transition-colors">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-900 mb-1 flex items-center gap-2">
                            <MessageSquare className="w-5 h-5 text-orange-600" />
                            Delete All Comments
                          </h3>
                          <p className="text-sm text-slate-600 mb-2">
                            Remove all comments from the system. This will free up approximately{' '}
                            <strong>{(comments.length * 1.2 / 1024).toFixed(2)} MB</strong>
                          </p>
                          <p className="text-xs text-slate-500">
                            {comments.length} comments will be deleted
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          className="border-orange-300 text-orange-700 hover:bg-orange-50"
                          onClick={() => setShowDeleteDialog('comments')}
                          disabled={comments.length === 0}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* Delete ALL Tickets */}
                    <div className="p-4 border-2 border-red-300 rounded-xl bg-red-50">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h3 className="font-semibold text-red-900 mb-1 flex items-center gap-2">
                            <AlertTriangle className="w-5 h-5 text-red-600" />
                            Delete ALL Tickets (Nuclear Option)
                          </h3>
                          <p className="text-sm text-red-800 mb-2">
                            <strong>DANGER:</strong> Remove ALL tickets regardless of status. This will free up approximately{' '}
                            <strong>{(tickets.length * 2.5 / 1024).toFixed(2)} MB</strong>
                          </p>
                          <p className="text-xs text-red-700">
                            All {tickets.length} tickets will be permanently deleted
                          </p>
                        </div>
                        <Button
                          variant="destructive"
                          className="bg-red-600 hover:bg-red-700"
                          onClick={() => setShowDeleteDialog('all-tickets')}
                          disabled={tickets.length === 0}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete All
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Delete Confirmation Dialog */}
              {showDeleteDialog && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                        <AlertTriangle className="w-6 h-6 text-red-600" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-slate-900">Confirm Deletion</h3>
                        <p className="text-sm text-slate-600">This action cannot be undone</p>
                      </div>
                    </div>

                    <Alert variant="destructive" className="mb-4">
                      <AlertDescription>
                        You are about to permanently delete{' '}
                        {showDeleteDialog === 'resolved' && `${systemStats.resolvedTickets} resolved tickets`}
                        {showDeleteDialog === 'closed' && `${tickets.filter(t => t.status === 'closed').length} closed tickets`}
                        {showDeleteDialog === 'comments' && `${comments.length} comments`}
                        {showDeleteDialog === 'all-tickets' && `ALL ${tickets.length} tickets`}
                      </AlertDescription>
                    </Alert>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-slate-900 mb-2">
                          Type <span className="text-red-600 font-mono">DELETE</span> to confirm:
                        </label>
                        <Input
                          value={deleteConfirm}
                          onChange={(e) => setDeleteConfirm(e.target.value)}
                          placeholder="Type DELETE"
                          className="border-red-300 focus:border-red-500 focus:ring-red-500"
                        />
                      </div>

                      <div className="flex gap-3">
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            setShowDeleteDialog(null);
                            setDeleteConfirm("");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="destructive"
                          className="flex-1 bg-red-600 hover:bg-red-700"
                          onClick={() => handleDeleteData(showDeleteDialog)}
                          disabled={deleteConfirm !== "DELETE" || deleteTicketsMutation.isPending || deleteCommentsMutation.isPending}
                        >
                          {deleteTicketsMutation.isPending || deleteCommentsMutation.isPending ? (
                            "Deleting..."
                          ) : (
                            <>
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete Permanently
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}
            </motion.div>
          </TabsContent>

          {/* System Data Tab */}
          <TabsContent value="data" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <Card className="border-none shadow-lg">
                  <CardHeader className="border-b border-slate-100">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileText className="w-5 h-5 text-cyan-500" />
                      Tickets Database
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Total Records</span>
                      <span className="font-bold text-slate-900">{systemStats.totalTickets}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Open Tickets</span>
                      <span className="font-bold text-amber-600">{systemStats.openTickets}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Storage Size</span>
                      <span className="font-bold text-slate-900">~{(systemStats.totalTickets * 2).toFixed(1)} KB</span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-lg">
                  <CardHeader className="border-b border-slate-100">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <MessageSquare className="w-5 h-5 text-cyan-500" />
                      Comments Database
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Total Records</span>
                      <span className="font-bold text-slate-900">{systemStats.totalComments}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Avg per Ticket</span>
                      <span className="font-bold text-slate-900">
                        {(systemStats.totalComments / systemStats.totalTickets || 0).toFixed(1)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Storage Size</span>
                      <span className="font-bold text-slate-900">~{(systemStats.totalComments * 1.5).toFixed(1)} KB</span>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-none shadow-lg">
                  <CardHeader className="border-b border-slate-100">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="w-5 h-5 text-cyan-500" />
                      Users Database
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Total Records</span>
                      <span className="font-bold text-slate-900">{systemStats.totalUsers}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Admin Users</span>
                      <span className="font-bold text-amber-600">{systemStats.adminUsers}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-slate-600">Storage Size</span>
                      <span className="font-bold text-slate-900">~{(systemStats.totalUsers * 0.5).toFixed(1)} KB</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Database className="w-5 h-5 text-cyan-500" />
                    Database Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-semibold text-slate-900">Total Database Size</span>
                        <span className="text-2xl font-bold text-cyan-600">
                          ~{((systemStats.totalTickets * 2) + (systemStats.totalComments * 1.5) + (systemStats.totalUsers * 0.5)).toFixed(1)} KB
                        </span>
                      </div>
                      <p className="text-sm text-slate-600">
                        Combined size of all entities and records
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm font-medium text-slate-700 mb-1">Tickets Table</p>
                        <p className="text-xl font-bold text-blue-600">{systemStats.totalTickets} rows</p>
                      </div>
                      <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                        <p className="text-sm font-medium text-slate-700 mb-1">Comments Table</p>
                        <p className="text-xl font-bold text-purple-600">{systemStats.totalComments} rows</p>
                      </div>
                      <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                        <p className="text-sm font-medium text-slate-700 mb-1">Users Table</p>
                        <p className="text-xl font-bold text-green-600">{systemStats.totalUsers} rows</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>

          {/* Activity Logs Tab */}
          <TabsContent value="logs" className="space-y-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
            >
              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100">
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Activity className="w-5 h-5 text-cyan-500" />
                    Recent Activity (Last 100 Events)
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="max-h-[600px] overflow-y-auto">
                    <div className="divide-y divide-slate-100">
                      {activityLogs.map((log, index) => (
                        <motion.div
                          key={log.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.02 }}
                          className="p-4 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-start gap-4">
                            <div className={`w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 ${log.color}`}>
                              <log.icon className="w-5 h-5" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-4">
                                <div>
                                  <p className="font-medium text-slate-900">{log.description}</p>
                                  <p className="text-sm text-slate-600 mt-1">
                                    by <span className="font-medium">{log.user}</span>
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 text-sm text-slate-500 flex-shrink-0">
                                  <Clock className="w-4 h-4" />
                                  {format(new Date(log.timestamp), 'MMM d, h:mm a')}
                                </div>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
