import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { UserX, UserCheck, Users, Loader2, Pencil } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import RoleBadge from "../components/cas/RoleBadge";
import AccessDenied from "../components/cas/AccessDenied";
import { canManageUsers, ROLE_LABELS } from "@/lib/roles";

export default function UserManagement() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [editTarget, setEditTarget] = useState(null); // user being edited in modal
  const [editForm, setEditForm] = useState({});
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(console.error).finally(() => setLoading(false));
  }, []);

  const { data: users = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: () => base44.entities.User.list(),
    enabled: canManageUsers(currentUser?.role),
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
      toast({ title: "User updated" });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const openEdit = (u) => {
    setEditTarget(u);
    setEditForm({ role: u.role, status: u.status || "active", full_name: u.full_name || "" });
  };

  const handleEditSave = async () => {
    setUpdatingId(editTarget.id);
    try {
      console.log("Starting save with:", editTarget, editForm);
      const isSelf = editTarget.id === currentUser?.id;
      const updates = { role: editForm.role };
      if (!isSelf) updates.status = editForm.status;
      
      // Update full_name
      if (editForm.full_name && editForm.full_name !== editTarget.full_name) {
        updates.full_name = editForm.full_name;
        if (isSelf) {
          console.log("Updating self with:", { full_name: editForm.full_name });
          await base44.auth.updateMe({ full_name: editForm.full_name });
          setCurrentUser((u) => ({ ...u, full_name: editForm.full_name }));
          window.dispatchEvent(new CustomEvent("userProfileUpdated", { detail: { full_name: editForm.full_name } }));
        }
      }
      
      console.log("About to update entity with:", updates);
      await base44.entities.User.update(editTarget.id, updates);
      console.log("Entity updated successfully");
      await base44.functions.invoke("logAction", {
        action: "edited_user",
        entity_type: "User",
        entity_id: editTarget.id,
        details: updates,
      });
      queryClient.invalidateQueries(["all-users"]);
      toast({ title: "User updated" });
      setEditTarget(null);
    } catch (err) {
      console.error("Save error:", err);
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

  if (!canManageUsers(currentUser?.role)) {
    return <AccessDenied message="Only CAS Authority (admin) can manage users." />;
  }

  const STATUS_COLOR = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    suspended: "bg-amber-100 text-amber-700 border-amber-200",
    revoked: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
            <Users className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">User Management</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">{users.length} platform {users.length === 1 ? "user" : "users"}</p>
          </div>
        </div>

        <Card className="border-none shadow-xl">
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                return (
                  <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {u.full_name || u.email}
                          {isSelf && <span className="ml-1 text-xs font-normal text-indigo-500">(you)</span>}
                        </p>
                        <RoleBadge role={u.role} />
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLOR[u.status || "active"]}`}>
                          {u.status || "active"}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEdit(u)}
                        disabled={updatingId === u.id}
                        className="gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>

                      {!isSelf && (u.status === "active" || !u.status) && (
                        <Button size="sm" variant="outline"
                          className="border-amber-200 text-amber-700 hover:bg-amber-50"
                          onClick={() => updateUser(u.id, { status: "suspended" }, "suspended_user")}
                          disabled={updatingId === u.id}
                        >
                          {updatingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserX className="w-4 h-4 mr-1" />}
                          Suspend
                        </Button>
                      )}
                      {!isSelf && u.status === "suspended" && (
                        <Button size="sm" variant="outline"
                          className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          onClick={() => updateUser(u.id, { status: "active" }, "reactivated_user")}
                          disabled={updatingId === u.id}
                        >
                          {updatingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4 mr-1" />}
                          Reactivate
                        </Button>
                      )}
                      {!isSelf && u.status !== "revoked" && (
                        <Button size="sm" variant="outline"
                          className="border-red-200 text-red-700 hover:bg-red-50"
                          onClick={() => updateUser(u.id, { status: "revoked" }, "revoked_user")}
                          disabled={updatingId === u.id}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Edit User Modal */}
      <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-4 py-2">
              <div>
                <p className="text-sm text-slate-500">{editTarget.email}</p>
              </div>
              <div className="space-y-1.5">
                <Label>Full Name</Label>
                <Input
                  value={editForm.full_name}
                  onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
                  placeholder="Enter full name"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select value={editForm.role} onValueChange={(v) => setEditForm((f) => ({ ...f, role: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(ROLE_LABELS).map(([val, lbl]) => (
                      <SelectItem key={val} value={val}>{lbl}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editTarget.id !== currentUser?.id && (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={editForm.status} onValueChange={(v) => setEditForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                      <SelectItem value="revoked">Revoked</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEditSave} disabled={updatingId === editTarget?.id}>
              {updatingId === editTarget?.id ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}