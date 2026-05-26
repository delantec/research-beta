import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Pencil, Inbox, Send, Users, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import ComposeModal from "@/components/messaging/ComposeModal";
import MessageThread from "@/components/messaging/MessageThread";

const TABS = ["Inbox", "Sent", "Broadcasts"];

export default function Messaging() {
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("Inbox");
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [composeOpen, setComposeOpen] = useState(false);

  const isAdmin = currentUser?.role === "admin";

  const loadData = async () => {
    setLoading(true);
    const me = await base44.auth.me();
    setCurrentUser(me);

    const [usersRes, allMessages] = await Promise.all([
      base44.functions.invoke("manageUsers", { action: "listForMessaging" }),
      base44.entities.Message.list("-created_date", 200),
    ]);
    setUsers(usersRes.data?.users || []);
    setMessages(allMessages);
    setLoading(false);
  };

  useEffect(() => {
    loadData();

    const unsub = base44.entities.Message.subscribe((event) => {
      if (event.type === "create") {
        setMessages(prev => [event.data, ...prev]);
      } else if (event.type === "update") {
        setMessages(prev => prev.map(m => m.id === event.id ? event.data : m));
      } else if (event.type === "delete") {
        setMessages(prev => prev.filter(m => m.id !== event.id));
      }
    });

    return unsub;
  }, []);

  const markAsRead = async (msg) => {
    if (!msg.is_read && msg.recipient_email === currentUser?.email) {
      await base44.entities.Message.update(msg.id, { is_read: true });
    }
  };

  const handleSelectMessage = (msg) => {
    setSelectedMessage(msg);
    markAsRead(msg);
  };

  const inbox = messages.filter(m =>
    m.recipient_email === currentUser?.email ||
    (m.is_broadcast && m.recipient_email === "all")
  );

  const sent = messages.filter(m => m.sender_email === currentUser?.email);

  const broadcasts = messages.filter(m => m.is_broadcast);

  const unreadCount = inbox.filter(m =>
    !m.is_read && m.recipient_email === currentUser?.email
  ).length;

  const tabMessages = {
    Inbox: inbox,
    Sent: sent,
    Broadcasts: broadcasts,
  }[activeTab] || [];

  const tabIcons = {
    Inbox: <Inbox className="w-3.5 h-3.5" />,
    Sent: <Send className="w-3.5 h-3.5" />,
    Broadcasts: <Users className="w-3.5 h-3.5" />,
  };

  return (
    <div className="min-h-screen bg-slate-950 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-100">Internal Messages</h1>
            <p className="text-xs text-slate-500 mt-0.5">Secure platform messaging</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={loadData} className="text-slate-400 hover:text-slate-200">
              <RefreshCw className="w-4 h-4" />
            </Button>
            <Button
              onClick={() => setComposeOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm"
            >
              <Pencil className="w-3.5 h-3.5 mr-1.5" /> Compose
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[calc(100vh-10rem)]">
          {/* Left Panel */}
          <div className="md:col-span-1 bg-slate-900 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
            {/* Tabs */}
            <div className="flex border-b border-slate-800">
              {TABS.map(tab => (
                <button
                  key={tab}
                  onClick={() => { setActiveTab(tab); setSelectedMessage(null); }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${
                    activeTab === tab
                      ? "text-indigo-400 border-b-2 border-indigo-500 bg-indigo-900/20"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {tabIcons[tab]}
                  {tab}
                  {tab === "Inbox" && unreadCount > 0 && (
                    <Badge className="bg-indigo-600 text-white text-[10px] px-1.5 py-0 h-4 ml-0.5">
                      {unreadCount}
                    </Badge>
                  )}
                </button>
              ))}
            </div>

            {/* Message List */}
            <div className="flex-1 overflow-auto">
              {loading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : tabMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-slate-600">
                  <Inbox className="w-6 h-6 mb-2" />
                  <p className="text-xs">No messages</p>
                </div>
              ) : (
                tabMessages.map(msg => {
                  const isUnread = !msg.is_read && msg.recipient_email === currentUser?.email;
                  const isSelected = selectedMessage?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      onClick={() => handleSelectMessage(msg)}
                      className={`w-full text-left px-4 py-3 border-b border-slate-800/50 transition-colors ${
                        isSelected
                          ? "bg-indigo-900/30 border-l-2 border-l-indigo-500"
                          : "hover:bg-slate-800/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isUnread && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 flex-shrink-0" />}
                            {msg.is_broadcast && <Users className="w-3 h-3 text-indigo-400 flex-shrink-0" />}
                            <p className={`text-xs truncate ${isUnread ? "font-semibold text-slate-100" : "text-slate-300"}`}>
                              {activeTab === "Sent" ? (msg.is_broadcast ? "All Users" : msg.recipient_name) : (msg.sender_name || msg.sender_email)}
                            </p>
                          </div>
                          <p className={`text-xs truncate mt-0.5 ${isUnread ? "text-slate-200 font-medium" : "text-slate-400"}`}>
                            {msg.subject}
                          </p>
                          <p className="text-xs text-slate-600 truncate mt-0.5">{msg.body}</p>
                        </div>
                        <p className="text-[10px] text-slate-600 flex-shrink-0 mt-0.5">
                          {msg.created_date ? format(new Date(msg.created_date), "MMM d") : ""}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel */}
          <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col">
            {selectedMessage ? (
              <MessageThread
                message={selectedMessage}
                currentUser={currentUser}
                onBack={() => setSelectedMessage(null)}
                onReply={loadData}
              />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-600">
                <Inbox className="w-10 h-10 mb-3" />
                <p className="text-sm">Select a message to read</p>
                <p className="text-xs mt-1">or compose a new one</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <ComposeModal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        currentUser={currentUser}
        users={users}
        onSent={loadData}
      />
    </div>
  );
}