import React from "react";
import { useAuth } from "@/lib/AuthContext";
import { canAccessPath } from "@/lib/pagePermissions";
import { Lock } from "lucide-react";
import { useLocation } from "react-router-dom";

/**
 * Wraps a route and blocks access if the current user lacks permission
 * for the page. Admins always pass. Unmanaged routes always pass.
 */
export default function PageAccessGuard({ children }) {
  const { user, isLoadingAuth } = useAuth();
  const location = useLocation();

  if (isLoadingAuth) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (user && !canAccessPath(user, location.pathname)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-6">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
          <Lock className="w-7 h-7 text-slate-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Access Restricted</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 max-w-sm">
          You do not have access to this section. Contact an administrator if you believe you should have access.
        </p>
      </div>
    );
  }

  return children;
}