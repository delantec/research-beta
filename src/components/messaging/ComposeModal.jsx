import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Send, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function ComposeModal({ open, onClose, currentUser, users, onSent }) {
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const handleSend = async () => {
    if (!to || !subject || !body) return;
    setSending(true);

    const isBroadcast = to === "all";
    const recipientUser = users.find(u => u.email === to);

    await base44.entities.Message.create({
      sender_email: currentUser.email,
      sender_name: currentUser.full_name || currentUser.email,
      recipient_email: isBroadcast ? "all" : to,
      recipient_name: isBroadcast ? "All Users" : (recipientUser?.full_name || to),
      subject,
      body,
      is_broadcast: isBroadcast,
      is_read: false,
    });

    setTo("");
    setSubject("");
    setBody("");
    setSending(false);
    onSent();
    onClose();
  };

  const otherUsers = users.filter(u => u.email !== currentUser?.email);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900 border border-slate-700 text-slate-100 max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-slate-100 flex items-center gap-2">
            <Send className="w-4 h-4 text-indigo-400" />
            Compose Message
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-2">
          <div>
            <Label className="text-slate-400 text-xs mb-1 block">To</Label>
            <Select value={to} onValueChange={setTo}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-100">
                <SelectValue placeholder="Select recipient..." />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700 text-slate-100">
                {isAdmin && (
                  <SelectItem value="all" className="text-indigo-300 font-semibold">
                    <span className="flex items-center gap-2">
                      <Users className="w-3 h-3" /> All Users (Broadcast)
                    </span>
                  </SelectItem>
                )}
                {otherUsers.map(u => (
                  <SelectItem key={u.email} value={u.email}>
                    {u.full_name || u.email}
                    <span className="ml-1 text-xs text-slate-500">({u.email})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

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
              disabled={!to || !subject || !body || sending}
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