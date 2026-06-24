import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Send } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function ComposeModal({ open, onClose, currentUser, users, feedbackOnly, onSent }) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const isFeedback = feedbackOnly || currentUser?.role !== "admin";

  const handleSend = async () => {
    if (!subject || !body) return;
    setSending(true);

    // In feedback mode, researchers can only send to admin.
    // Find an admin user to be the recipient.
    let recipientEmail = "admin";
    let recipientName = "Admin";

    if (isFeedback) {
      try {
        const allUsers = await base44.entities.User.list();
        const admin = allUsers.find(u => u.role === "admin");
        if (admin) {
          recipientEmail = admin.email;
          recipientName = admin.full_name || "Admin";
        }
      } catch {}
    }

    await base44.entities.Message.create({
      sender_email: currentUser.email,
      sender_name: currentUser.full_name || currentUser.email,
      recipient_email: recipientEmail,
      recipient_name: recipientName,
      subject,
      body,
      is_broadcast: false,
      is_read: false,
    });

    setSubject("");
    setBody("");
    setSending(false);
    onSent();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border border-slate-700 text-slate-100 max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-slate-100 flex items-center gap-2">
            <Send className="w-4 h-4 text-indigo-400" />
            {isFeedback ? "Message to Admin" : "Send Message"}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          {isFeedback && (
            <div className="flex items-center gap-2 p-2.5 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg text-xs text-indigo-700 dark:text-indigo-300">
              <Send className="w-3 h-3 flex-shrink-0" />
              Your message will be sent directly to the admin team. Replies will appear in your inbox.
            </div>
          )}

          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Subject</Label>
            <Input
              value={subject}
              onChange={e => setSubject(e.target.value)}
              placeholder="Enter subject..."
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div>
            <Label className="text-slate-400 text-xs mb-1 block">Message</Label>
            <Textarea
              value={body}
              onChange={e => setBody(e.target.value)}
              placeholder="Write your message..."
              rows={5}
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose} className="text-slate-400 hover:text-slate-200">
              Cancel
            </Button>
            <Button
              onClick={handleSend}
              disabled={!subject || !body || sending}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <Send className="w-3.5 h-3.5 mr-1" />
              {sending ? "Sending..." : "Send"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}