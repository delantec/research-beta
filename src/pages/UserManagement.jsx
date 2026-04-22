import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldCheck, UserX, UserCheck, Users, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import RoleBadge from "../components/cas/RoleBadge";
import AccessDenied from "../components/cas/AccessDenied";
import { canManageUsers, ROLE_LABELS } from "@/lib/roles";

export default function UserManagement() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error).finally(() => setLoading(false));
  }, []);

  const { data: users = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: () => base44.entities.User.list(),
    enabled: canManageUsers(user?.role),
  });

  const updateUser = async (userId, updates, actionLabel) => {
    setUpdatingId(userId);
    try {
      await base44.entities.User.update(userId, updates);
      await base44.functions.invoke("logAction", {
        action: actionLabel,
        entity_type: "User",
        entity_id: userId,
        details: updates,
      });
      queryClient.invalidateQueries(["all-users"]);
      toast({ title: "User updated", description: `${actionLabel} successfully.` });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  if (!canManageUsers(user?.role)) {
    return <AccessDenied message="Only CAS Authority (admin) can manage users." />;
  }

  const STATUS_COLOR = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    suspended: "bg-amber-100 text-amber-700 border-amber-200",
    revoked: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
            <Users className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
            <p className="text-slate-500 text-sm">Manage assessor access and platform roles</p>
          </div>
        </div>

        <Card className="border-none shadow-xl">
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100">
              {users.map((u) => (
                <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-semibold text-slate-900">{u.full_name || u.email}</p>
                      <RoleBadge role={u.role} />
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLOR[u.status || "active"]}`}>
                        {u.status || "active"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">{u.email}</p>
                    {u.organization && <p className="text-xs text-slate-400">{u.organization}</p>}
                  </div>
                  {u.id !== user?.id && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Select
                        value={u.role}
                        onValueChange={(role) => updateUser(u.id, { role }, `changed_role_to_${role}`)}
                        disabled={updatingId === u.id}
                      >
                        <SelectTrigger className="w-48 text-sm h-8">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ROLE_LABELS).map(([val, lbl]) => (
                            <SelectItem key={val} value={val}>{lbl}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      {(u.status === "active" || !u.status) && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-amber-200 text-amber-700 hover:bg-amber-50"
                          onClick={() => updateUser(u.id, { status: "suspended" }, "suspended_user")}
                          disabled={updatingId === u.id}
                        >
                          {updatingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserX className="w-4 h-4 mr-1" />}
                          Suspend
                        </Button>
                      )}
                      {u.status === "suspended" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          onClick={() => updateUser(u.id, { status: "active" }, "reactivated_user")}
                          disabled={updatingId === u.id}
                        >
                          {updatingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4 mr-1" />}
                          Reactivate
                        </Button>
                      )}
                      {u.status !== "revoked" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-200 text-red-700 hover:bg-red-50"
                          onClick={() => updateUser(u.id, { status: "revoked" }, "revoked_user")}
                          disabled={updatingId === u.id}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}