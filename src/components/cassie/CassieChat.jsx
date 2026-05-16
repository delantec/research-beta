import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { MessageCircle, X, Send, Volume2, VolumeX, Mic, MicOff, ChevronDown, Sparkles } from "lucide-react";

const CASSIE_AVATAR = "https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/ade99f808_caslogo.png";

export default function CassieChat() {
  const [user, setUser] = useState(null);
  const [visible, setVisible] = useState(false); // chat open
  const [enabled, setEnabled] = useState(true);  // user preference (show bubble at all)
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [prefLoaded, setPrefLoaded] = useState(false);
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const synthRef = useRef(window.speechSynthesis);

  // Load user + preferences
  useEffect(() => {
    base44.auth.me().then((u) => {
      setUser(u);
      // Load preference from user profile
      const pref = u?.cassie_visible;
      if (pref === false) setEnabled(false);
      else setEnabled(true);
      setPrefLoaded(true);

      // Greet once chat is first opened
    }).catch(() => setPrefLoaded(true));
  }, []);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Greeting when chat opens for first time
  useEffect(() => {
    if (visible && messages.length === 0 && user) {
      const name = user.role === 'admin' ? 'Delante' : (user.full_name?.split(' ')[0] || 'there');
      const greeting = `Hi ${name}! 👋 I'm CASSIE — your CAS™ platform assistant. I can help you navigate assessments, explain ASM™ and SIA™ scoring, answer framework questions, and more. What can I help you with today?`;
      setMessages([{ role: 'assistant', content: greeting }]);
      if (ttsEnabled) speak(greeting);
    }
  }, [visible, user]);

  const speak = (text) => {
    if (!ttsEnabled) return;
    synthRef.current?.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1.0;
    utter.pitch = 1.1;
    // Try to find a female English voice
    const voices = synthRef.current?.getVoices() || [];
    const femaleVoice = voices.find(v =>
      v.lang.startsWith('en') && (v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('woman') ||
      v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('victoria') ||
      v.name.toLowerCase().includes('karen') || v.name.toLowerCase().includes('moira') ||
      v.name.toLowerCase().includes('tessa') || v.name.toLowerCase().includes('fiona') ||
      v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('hazel'))
    ) || voices.find(v => v.lang.startsWith('en') && !v.name.toLowerCase().includes('male'))
      || voices.find(v => v.lang.startsWith('en'));
    if (femaleVoice) utter.voice = femaleVoice;
    synthRef.current?.speak(utter);
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setInput(transcript);
      setListening(false);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setListening(false);
  };

  const sendMessage = async (text) => {
    const msg = text || input;
    if (!msg.trim()) return;
    setInput("");
    const newMessages = [...messages, { role: 'user', content: msg }];
    setMessages(newMessages);
    setLoading(true);
    try {
      const history = newMessages.slice(0, -1).slice(-10); // last 10 for context
      const res = await base44.functions.invoke('cassieChat', { message: msg, history });
      const reply = res.data?.reply || "I'm sorry, I had trouble understanding that. Could you try again?";
      setMessages(prev => [...prev, { role: 'assistant', content: reply }]);
      if (ttsEnabled) speak(reply);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: "I'm having a moment — please try again shortly!" }]);
    }
    setLoading(false);
  };

  const toggleEnabled = async () => {
    const next = !enabled;
    setEnabled(next);
    if (!next) setVisible(false);
    try {
      await base44.auth.updateMe({ cassie_visible: next });
    } catch (_) {}
  };

  if (!prefLoaded) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-2">
      {/* Toggle preference button (always visible, small) */}
      <button
        onClick={toggleEnabled}
        title={enabled ? "Hide CASSIE" : "Show CASSIE"}
        className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-full px-2 py-0.5 shadow-sm"
      >
        {enabled ? "Hide CASSIE" : "Show CASSIE"}
      </button>

      {enabled && (
        <>
          {/* Chat window */}
          {visible && (
            <div className="w-[360px] h-[520px] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200">
              {/* Header */}
              <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-3 flex items-center gap-3">
                <div className="relative">
                  <img src={CASSIE_AVATAR} alt="CASSIE" className="w-9 h-9 rounded-full border-2 border-white/50 object-cover" />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-400 rounded-full border-2 border-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-white text-sm">CASSIE</span>
                    <Sparkles className="w-3 h-3 text-yellow-300" />
                  </div>
                  <p className="text-indigo-200 text-xs">CAS™ Platform Assistant</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setTtsEnabled(e => !e)}
                    className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                    title={ttsEnabled ? "Mute voice" : "Enable voice"}
                  >
                    {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => setVisible(false)}
                    className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
                {messages.map((m, i) => (
                  <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {m.role === 'assistant' && (
                      <img src={CASSIE_AVATAR} alt="CASSIE" className="w-6 h-6 rounded-full object-cover flex-shrink-0 mt-0.5" />
                    )}
                    <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white rounded-br-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-sm'
                    }`}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex gap-2 justify-start">
                    <img src={CASSIE_AVATAR} alt="CASSIE" className="w-6 h-6 rounded-full object-cover flex-shrink-0 mt-0.5" />
                    <div className="bg-slate-100 dark:bg-slate-800 px-4 py-3 rounded-2xl rounded-bl-sm">
                      <div className="flex gap-1">
                        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <div className="px-3 py-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2">
                  <input
                    className="flex-1 bg-transparent text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 outline-none"
                    placeholder="Ask CASSIE anything..."
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                    disabled={loading}
                  />
                  <button
                    onClick={listening ? stopListening : startListening}
                    className={`p-1.5 rounded-lg transition-colors ${listening ? 'text-red-500 bg-red-50 dark:bg-red-900/20' : 'text-slate-400 hover:text-indigo-600'}`}
                    title={listening ? "Stop listening" : "Speak your question"}
                  >
                    {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => sendMessage()}
                    disabled={loading || !input.trim()}
                    className="p-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bubble button */}
          <button
            onClick={() => setVisible(v => !v)}
            className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 shadow-xl hover:shadow-2xl hover:scale-105 transition-all duration-200 flex items-center justify-center relative"
            title="Chat with CASSIE"
          >
            {visible ? (
              <X className="w-6 h-6 text-white" />
            ) : (
              <>
                <MessageCircle className="w-6 h-6 text-white" />
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-green-400 rounded-full border-2 border-white text-[8px] font-bold text-white flex items-center justify-center">AI</span>
              </>
            )}
          </button>
        </>
      )}
    </div>
  );
}