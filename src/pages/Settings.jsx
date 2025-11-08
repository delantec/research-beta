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
  AlertCircle
} from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function Settings() {
  const [user, setUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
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
  };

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
          <TabsList className="grid w-full grid-cols-3 lg:w-auto bg-white shadow-md">
            <TabsTrigger value="users" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Users className="w-4 h-4 mr-2" />
              User Management
            </TabsTrigger>
            <TabsTrigger value="data" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Database className="w-4 h-4 mr-2" />
              System Data
            </TabsTrigger>
            <TabsTrigger value="logs" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Activity className="w-4 h-4 mr-2" />
              Activity Logs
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