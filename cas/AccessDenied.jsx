import React from "react";
import { ShieldOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export default function AccessDenied({ message = "You do not have permission to access this section." }) {
  return (
    <div className="flex items-center justify-center min-h-[400px] p-8">
      <Card className="max-w-md w-full border-red-200 bg-red-50">
        <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
            <ShieldOff className="w-8 h-8 text-red-500" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-red-800 mb-1">Access Restricted</h3>
            <p className="text-red-600 text-sm">{message}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}