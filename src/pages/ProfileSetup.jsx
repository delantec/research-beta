import React, { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import ResearcherProfileSetup from "@/components/profile/ResearcherProfileSetup";

export default function ProfileSetup() {
  const { user, isLoadingAuth, checkAppState } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  const handleComplete = async () => {
    setIsRefreshing(true);
    try {
      await checkAppState();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-lg mx-auto mt-8">
        <ResearcherProfileSetup user={user} onComplete={handleComplete} />
      </div>
    </div>
  );
}