import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Reply, Send, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { format } from "date-fns";

export default function MessageThread({ message, currentUser, onBack, onReply }) {
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [showReply, setShowReply] = useState(false);

  const handleReply = async () => {
    if (!replyBody.trim()) return;
    setSending(true);
    await base44.entities.Message.create({
      sender_email: currentUser.email,
      sender_name: currentUser.full_name || currentUser.email,
      recipient_email: message.sender_email,
      recipient_name: message.sender_name || message.sender_email,
      subject: `Re: ${message.subject}`,
      body: replyBody,
      is_broadcast: false,
      is_read: false,
      thread_id: message.thread_id || message.id,
      parent_id: message.id,
    });
    setReplyBody("");
    setSending(false);
    setShowReply(false);
    onReply();
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 p-4 border-b border-slate-700/50">
        <button onClick={onBack} className="text-slate-400 hover:text-slate-200 transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-100 truncate">{message.subject}</p>
          <p className="text-xs text-slate-500">
            {message.is_broadcast
              ? <span className="flex items-center gap-1"><Users className="w-3 h-3 text-indigo-400" /> Broadcast to All Users</span>
              : `From: ${message.sender_name || message.sender_email}`}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-700/50">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-medium text-slate-200">{message.sender_name || message.sender_email}</p>
              <p className="text-xs text-slate-500">{message.sender_email}</p>
            </div>
            <p className="text-xs text-slate-500">
              {message.created_date ? format(new Date(message.created_date), "MMM d, yyyy h:mm a") : ""}
            </p>
          </div>
          <p className="text-sm text-slate-300 whitespace-pre-wrap leading-relaxed">{message.body}</p>
        </div>
      </div>

      {!message.is_broadcast && (
        <div className="border-t border-slate-700/50 p-4">
          {showReply ? (
            <div className="space-y-2">
              <Textarea
                value={replyBody}
                onChange={e => setReplyBody(e.target.value)}
                placeholder="Write your reply..."
                rows={3}
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 resize-none text-sm"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={() => setShowReply(false)} className="text-slate-400">
                  Cancel
                </Button>
                <Button size="sm" onClick={handleReply} disabled={!replyBody.trim() || sending}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  <Send className="w-3 h-3 mr-1" />
                  {sending ? "Sending..." : "Reply"}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" size="sm" onClick={() => setShowReply(true)}
              className="text-slate-400 hover:text-indigo-300 hover:bg-indigo-900/30">
              <Reply className="w-3.5 h-3.5 mr-1" /> Reply
            </Button>
          )}
        </div>
      )}
    </div>
  );
}