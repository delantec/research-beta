import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { UserX, UserCheck, Users, Loader2, Pencil, UserPlus, Lock, AlertCircle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import RoleBadge from "../components/cas/RoleBadge";
import { canManageUsers, ROLE_LABELS, getUserRoles } from "@/lib/roles";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/lib/AuthContext";
import { getNextIdForRole, capitalizeName, getPrefixForRole } from "@/lib/platformId";

export default function UserManagement() {
  const { user: currentUser, isLoadingAuth: loading, isObserver } = useAuth();
  const [updatingId, setUpdatingId] = useState(null);
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const isDelanteUser = currentUser?.full_name?.toLowerCase() === 'delante' || currentUser?.email === 'delante@tdelante.com';
  const effectiveRole = currentUser?._app_role || currentUser?.role;
  const canManage = isDelanteUser || effectiveRole === 'admin' || canManageUsers(effectiveRole, currentUser);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("observer");
  const [inviting, setInviting] = useState(false);

  const { data: users = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      const res = await base44.functions.invoke("manageUsers", { action: "list" });
      return res.data.users || [];
    },
    enabled: !!currentUser,
  });

  const updateUser = async (userId, updates, actionLabel) => {
    setUpdatingId(userId);
    try {
      await base44.functions.invoke("manageUsers", { action: "update", userId, updates });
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

  const [formErrors, setFormErrors] = useState({});

  const validateEditForm = (form) => {
    const errors = {};
    if (!form.first_name?.trim()) errors.first_name = "Required";
    if (!form.last_name?.trim()) errors.last_name = "Required";
    if (!form.phone?.trim()) errors.phone = "Required";
    if (!form.affiliation?.trim()) errors.affiliation = "Required";
    // Email: basic format check
    const emailVal = form.contact_email?.trim() || "";
    if (emailVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      errors.contact_email = "Invalid email format";
    }
    const isResearcher = (form.roles || []).includes("researcher");
    const isObserverRole = (form.roles || []).includes("observer");
    if (isResearcher) {
      if (!form.researcher_institution?.trim()) errors.researcher_institution = "Required for researchers";
      if (!form.researcher_field?.trim()) errors.researcher_field = "Required for researchers";
      if (!form.reason_for_access?.trim()) errors.reason_for_access = "Required for researchers";
    }
    if (isObserverRole && !form.reason_for_observation?.trim()) {
      errors.reason_for_observation = "Required for observers";
    }
    return errors;
  };

  const openEdit = (u) => {
    setEditTarget(u);
    setFormErrors({});
    const storedFirst = u.first_name || "";
    const storedLast = u.last_name || "";
    const fallbackParts = (u.full_name || "").split(" ");
    const existingRoles = getUserRoles(u);
    setEditForm({
      role: u.role,
      roles: existingRoles,
      status: u.status || "active",
      first_name: storedFirst || fallbackParts[0] || "",
      last_name: storedLast || fallbackParts.slice(1).join(" ") || "",
      contact_email: u.contact_email || "",
      phone: u.phone || "",
      affiliation: u.affiliation || "",
      researcher_institution: u.researcher_institution || "",
      researcher_school_email: u.researcher_school_email || "",
      researcher_field: u.researcher_field || "",
      reason_for_access: u.reason_for_access || "",
      reason_for_observation: u.reason_for_observation || "",
    });
  };

  const handleEditSave = async () => {
    const errors = validateEditForm(editForm);
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});
    setUpdatingId(editTarget.id);
    try {
      const isSelf = editTarget.id === currentUser?.id;
      const rawFirst = editForm.first_name.trim();
      const rawLast = editForm.last_name.trim();
      const composedFullName = capitalizeName([rawFirst, rawLast].filter(Boolean).join(" "));
      const primaryRole = editForm.roles?.length > 0 ? editForm.roles[0] : editForm.role;

      // Auto-assign platform_id if not set or role changed
      let platform_id = editTarget.platform_id || "";
      const existingPrefix = platform_id ? platform_id.split("-")[0] : null;
      const newPrefix = getPrefixForRole(primaryRole);
      if (!platform_id || existingPrefix !== newPrefix) {
        // Special case: Delante@asmcas.com gets A-1
        if (editTarget.email?.toLowerCase() === "delante@asmcas.com" && primaryRole === "admin") {
          platform_id = "A-1";
        } else {
          // Reserve A-1 for Delante — start others from next available
          platform_id = getNextIdForRole(
            users.filter(u => !(u.email?.toLowerCase() === "delante@asmcas.com" && primaryRole === "admin")),
            primaryRole
          );
        }
      }

      const isResearcher = (editForm.roles || []).includes("researcher");
      const isObserverRole = (editForm.roles || []).includes("observer");
      const updates = {
        role: primaryRole,
        roles: editForm.roles || [primaryRole],
        first_name: capitalizeName(rawFirst),
        last_name: capitalizeName(rawLast),
        full_name: composedFullName,
        platform_id,
        contact_email: editForm.contact_email?.trim() || "",
        phone: editForm.phone?.trim() || "",
        affiliation: editForm.affiliation?.trim() || "",
        researcher_institution: isResearcher ? editForm.researcher_institution?.trim() || "" : "",
        researcher_school_email: isResearcher ? editForm.researcher_school_email?.trim() || "" : "",
        researcher_field: isResearcher ? editForm.researcher_field?.trim() || "" : "",
        reason_for_access: isResearcher ? editForm.reason_for_access?.trim() || "" : "",
        reason_for_observation: isObserverRole ? editForm.reason_for_observation?.trim() || "" : "",
      };
      if (!isSelf) updates.status = editForm.status;

      await base44.functions.invoke("manageUsers", { action: "update", userId: editTarget.id, updates });

      if (isSelf) {
        await base44.auth.updateMe({ first_name: updates.first_name, last_name: updates.last_name, full_name: composedFullName });
        window.dispatchEvent(new CustomEvent("userProfileUpdated", { detail: { full_name: composedFullName } }));
      }
      queryClient.setQueryData(["all-users"], (prev) => prev.map((u) => u.id === editTarget.id ? { ...u, ...updates } : u));
      toast({ title: "User updated" });
      setEditTarget(null);
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail) return;
    setInviting(true);
    try {
      await base44.users.inviteUser(inviteEmail, inviteRole);
      toast({ title: "Invitation sent", description: `${inviteEmail} has been invited as ${ROLE_LABELS[inviteRole] || inviteRole}.` });
      setInviteOpen(false);
      setInviteEmail("");
      setInviteRole("observer");
      queryClient.invalidateQueries(["all-users"]);
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setInviting(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  const STATUS_COLOR = {
    active: "bg-emerald-100 text-emerald-700 border-emerald-200",
    suspended: "bg-amber-100 text-amber-700 border-amber-200",
    revoked: "bg-red-100 text-red-700 border-red-200",
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">User Management</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm">{users.length} platform {users.length === 1 ? "user" : "users"}</p>
            </div>
          </div>
          {canManage && (
            <Button onClick={() => setInviteOpen(true)} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
              <UserPlus className="w-4 h-4" />
              Invite User
            </Button>
          )}
        </div>

        {!canManage && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Lock className="w-10 h-10 text-slate-300 mb-3" />
            <p className="text-slate-500 dark:text-slate-400 font-medium">Admin access required to manage users.</p>
          </div>
        )}

        {canManage && <Card className="border-none shadow-xl">
          <CardContent className="p-0">
            <div className="divide-y divide-slate-100 dark:divide-slate-700">
              {users.length === 0 && (
                <div className="py-12 text-center text-slate-400">Loading users...</div>
              )}
              {users.map((u) => {
                const isSelf = u.id === currentUser?.id;
                // Display ID: always show A-1 for Delante@asmcas.com even if not yet saved
                const displayId = u.platform_id ||
                  (u.email?.toLowerCase() === "delante@asmcas.com" && (u.role === "admin" || u.role === "authority") ? "A-1" : null);
                return (
                  <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-5">
                    <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {capitalizeName(u.full_name || u.email)}
                        {isSelf && <span className="ml-1 text-xs font-normal text-indigo-500">(you)</span>}
                      </p>
                      {displayId && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700">
                          {displayId}
                        </span>
                      )}
                      {getUserRoles(u).length > 0
                        ? getUserRoles(u).map((r) => <RoleBadge key={r} role={r} />)
                        : <RoleBadge role={u.role} />
                      }
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${STATUS_COLOR[u.status || "active"]}`}>
                        {u.status || "active"}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{u.email}</p>
                    </div>
                    {canManage && (isDelanteUser || !isObserver) && (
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
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>}
      </div>

      {/* Invite User Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Invite User</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input
                type="email"
                placeholder="user@example.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button onClick={handleInvite} disabled={inviting || !inviteEmail}>
              {inviting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Send Invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog open={!!editTarget} onOpenChange={() => { setEditTarget(null); setFormErrors({}); }}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User — {editTarget?.email}</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-5 py-2">

              {/* ── Name ── */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>First Name <span className="text-red-500">*</span></Label>
                  <Input
                    value={editForm.first_name}
                    onChange={(e) => setEditForm((f) => ({ ...f, first_name: e.target.value }))}
                    placeholder="First name"
                    className={formErrors.first_name ? "border-red-400" : ""}
                  />
                  {formErrors.first_name && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.first_name}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Last Name <span className="text-red-500">*</span></Label>
                  <Input
                    value={editForm.last_name}
                    onChange={(e) => setEditForm((f) => ({ ...f, last_name: e.target.value }))}
                    placeholder="Last name"
                    className={formErrors.last_name ? "border-red-400" : ""}
                  />
                  {formErrors.last_name && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.last_name}</p>}
                </div>
              </div>

              {/* ── Contact Email ── */}
              <div className="space-y-1.5">
                <Label>Contact Email</Label>
                <p className="text-xs text-slate-500 dark:text-slate-400">If affiliated with a school or university, please use your <strong>.edu</strong> address.</p>
                <Input
                  type="email"
                  value={editForm.contact_email}
                  onChange={(e) => setEditForm((f) => ({ ...f, contact_email: e.target.value }))}
                  placeholder="you@university.edu or you@example.com"
                  className={formErrors.contact_email ? "border-red-400" : ""}
                />
                {editForm.contact_email && !editForm.contact_email.toLowerCase().endsWith(".edu") && (
                  <p className="text-xs text-amber-600 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Non-.edu email — please use your institutional address if applicable.</p>
                )}
                {formErrors.contact_email && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.contact_email}</p>}
              </div>

              {/* ── Phone ── */}
              <div className="space-y-1.5">
                <Label>Phone Number <span className="text-red-500">*</span></Label>
                <Input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="+1 (555) 000-0000"
                  className={formErrors.phone ? "border-red-400" : ""}
                />
                {formErrors.phone && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.phone}</p>}
              </div>

              {/* ── Affiliation ── */}
              <div className="space-y-1.5">
                <Label>Affiliation <span className="text-red-500">*</span></Label>
                <Input
                  value={editForm.affiliation}
                  onChange={(e) => setEditForm((f) => ({ ...f, affiliation: e.target.value }))}
                  placeholder="e.g. University of Florida, Acme Corp, Independent"
                  className={formErrors.affiliation ? "border-red-400" : ""}
                />
                {formErrors.affiliation && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.affiliation}</p>}
              </div>

              {/* ── Roles ── */}
              <div className="space-y-1.5">
                <Label>Roles (select all that apply)</Label>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {Object.entries(ROLE_LABELS).map(([val, lbl]) => (
                    <div key={val} className="flex items-center gap-2">
                      <Checkbox
                        id={`role-${val}`}
                        checked={(editForm.roles || []).includes(val)}
                        onCheckedChange={(checked) => {
                          setEditForm((f) => {
                            const current = f.roles || [];
                            const updated = checked ? [...new Set([...current, val])] : current.filter((r) => r !== val);
                            return { ...f, roles: updated, role: updated[0] || val };
                          });
                        }}
                      />
                      <label htmlFor={`role-${val}`} className="text-sm cursor-pointer select-none">{lbl}</label>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Researcher Fields ── */}
              {(editForm.roles || []).includes("researcher") && (
                <div className="space-y-3 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/10 rounded-lg p-4">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wide">Researcher Information</p>
                  <div className="space-y-1.5">
                    <Label>School / Institution <span className="text-red-500">*</span></Label>
                    <Input
                      placeholder="e.g. University of Florida"
                      value={editForm.researcher_institution}
                      onChange={(e) => setEditForm((f) => ({ ...f, researcher_institution: e.target.value }))}
                      className={formErrors.researcher_institution ? "border-red-400" : ""}
                    />
                    {formErrors.researcher_institution && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.researcher_institution}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label>School Email</Label>
                    <Input
                      type="email"
                      placeholder="researcher@university.edu"
                      value={editForm.researcher_school_email}
                      onChange={(e) => setEditForm((f) => ({ ...f, researcher_school_email: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Major / Field of Study <span className="text-red-500">*</span></Label>
                    <Input
                      placeholder="e.g. Human-Computer Interaction"
                      value={editForm.researcher_field}
                      onChange={(e) => setEditForm((f) => ({ ...f, researcher_field: e.target.value }))}
                      className={formErrors.researcher_field ? "border-red-400" : ""}
                    />
                    {formErrors.researcher_field && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.researcher_field}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reason for Access <span className="text-red-500">*</span></Label>
                    <textarea
                      className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 ${formErrors.reason_for_access ? "border-red-400" : "border-slate-200 dark:border-slate-700"}`}
                      rows={3}
                      placeholder="Describe why you need access to this platform and how you intend to use it for research..."
                      value={editForm.reason_for_access}
                      onChange={(e) => setEditForm((f) => ({ ...f, reason_for_access: e.target.value }))}
                    />
                    {formErrors.reason_for_access && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.reason_for_access}</p>}
                  </div>
                </div>
              )}

              {/* ── Observer Reason ── */}
              {(editForm.roles || []).includes("observer") && (
                <div className="space-y-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 rounded-lg p-4">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wide">Observer Information</p>
                  <div className="space-y-1.5">
                    <Label>Reason for Observation <span className="text-red-500">*</span></Label>
                    <textarea
                      className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 ${formErrors.reason_for_observation ? "border-red-400" : "border-slate-200 dark:border-slate-700"}`}
                      rows={3}
                      placeholder="Describe the purpose of your observer access..."
                      value={editForm.reason_for_observation}
                      onChange={(e) => setEditForm((f) => ({ ...f, reason_for_observation: e.target.value }))}
                    />
                    {formErrors.reason_for_observation && <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{formErrors.reason_for_observation}</p>}
                  </div>
                </div>
              )}

              {/* ── Status ── */}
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
            <Button variant="outline" onClick={() => { setEditTarget(null); setFormErrors({}); }}>Cancel</Button>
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