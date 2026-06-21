import { useEffect } from "react";
import { base44 } from "@/api/base44Client";

export default function AdminAccess() {
  useEffect(() => {
    base44.auth.redirectToLogin("/cas-dashboard");
  }, []);
  return null;
}