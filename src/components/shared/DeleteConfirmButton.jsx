import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trash2, Loader2, AlertTriangle } from "lucide-react";
import { canApproveExports, getUserRoles } from "@/lib/roles";
import { base44 } from "@/api/base44Client";

/**
 * Role-gated destructive action button with confirmation dialog.
 *
 * Props:
 *  - onConfirm: async () => void   — performs the actual delete
 *  - title: string                 — dialog title
 *  - description: string           — what will be deleted (shown to user)
 *  - buttonLabel?: string          — defaults to "Delete"
 *  - size?: "sm" | "default"       — button size
 *  - iconOnly?: boolean            — show only the trash icon
 */
export default function DeleteConfirmButton({
  onConfirm,
  title = "Delete this item?",
  description = "This action cannot be undone.",
  buttonLabel = "Delete",
  size = "sm",
  iconOnly = false,
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => setUser(null));
  }, []);

  // Only super_admin / lead_enterprise_assessor (the approval roles) may delete.
  const roles = getUserRoles(user);
  const allowed = canApproveExports(user) || roles.includes("admin");

  if (!allowed) return null;

  const handleClick = async () => {
    setError(null);
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } catch (e) {
      setError(e?.message || "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size={size}
        onClick={() => setOpen(true)}
        className="text-xs text-red-400 hover:text-red-300 hover:bg-red-900/30"
      >
        <Trash2 className={`w-3 h-3 ${iconOnly ? "" : "mr-1"}`} />
        {!iconOnly && buttonLabel}
      </Button>

      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="bg-slate-900 border-slate-800 text-slate-100">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-100">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              {title}
            </DialogTitle>
            <DialogDescription className="text-slate-400">
              {description}
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="text-xs text-red-300 bg-red-900/30 border border-red-800 rounded p-2">
              {error}
            </div>
          )}

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={busy}
              className="text-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handleClick}
              disabled={busy}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  {buttonLabel}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}