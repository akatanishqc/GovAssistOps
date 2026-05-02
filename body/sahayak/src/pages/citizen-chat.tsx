import React, { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Send, CheckCircle2, Mic, StopCircle, RefreshCcw, Bot, User, Sun, Moon, LogOut, ChevronDown, MessageSquare, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth, LANGUAGES } from "@/context/auth-context";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface ChatMessage {
  role: "ai" | "citizen";
  content: string;
  timestamp: string;
}

interface ChatState {
  sessionId: string | null;
  messages: ChatMessage[];
  status: "idle" | "active" | "triaged" | "resolved" | "loading";
  ticketId: number | null;
  isSending: boolean;
}

const SESSION_KEY = "govassistops_chat_session";

export default function CitizenChat() {
  const { user, token, language, setLanguage, theme, setTheme, logout, authFetch } = useAuth();
  const [state, setState] = useState<ChatState>({
    sessionId: null, messages: [], status: "idle", ticketId: null, isSending: false,
  });
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const { toast } = useToast();
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const currentLang = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [state.messages]);

  // Resume session on mount
  useEffect(() => {
    const stored = localStorage.getItem(SESSION_KEY);
    if (stored) {
      try {
        const { sessionId } = JSON.parse(stored);
        resumeSession(sessionId);
      } catch {
        localStorage.removeItem(SESSION_KEY);
      }
    }
  }, []);

  const resumeSession = async (sessionId: string) => {
    setState((s) => ({ ...s, status: "loading" }));
    try {
      const resp = await authFetch(`/api/chat/${sessionId}`);
      if (!resp.ok) { localStorage.removeItem(SESSION_KEY); setState((s) => ({ ...s, status: "idle" })); return; }
      const data = await resp.json();
      setState({
        sessionId,
        messages: (data.messages as ChatMessage[]) ?? [],
        status: data.status === "resolved" ? "resolved" : data.ticketId ? "triaged" : "active",
        ticketId: data.ticketId ?? null,
        isSending: false,
      });
    } catch {
      localStorage.removeItem(SESSION_KEY);
      setState((s) => ({ ...s, status: "idle" }));
    }
  };

  const startSession = async () => {
    setState((s) => ({ ...s, status: "loading" }));
    try {
      const resp = await authFetch("/api/chat/start", {
        method: "POST",
        body: JSON.stringify({ language }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error);
      setState({
        sessionId: data.sessionId,
        messages: [{ role: "ai", content: data.reply, timestamp: new Date().toISOString() }],
        status: "active",
        ticketId: null,
        isSending: false,
      });
      localStorage.setItem(SESSION_KEY, JSON.stringify({ sessionId: data.sessionId }));
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch {
      toast({ title: "Could not connect", variant: "destructive" });
      setState((s) => ({ ...s, status: "idle" }));
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || state.isSending || !state.sessionId) return;

    const citizenMsg: ChatMessage = { role: "citizen", content: text, timestamp: new Date().toISOString() };
    setState((s) => ({ ...s, messages: [...s.messages, citizenMsg], isSending: true }));
    setInput("");

    try {
      const resp = await authFetch(`/api/chat/${state.sessionId}/message`, {
        method: "POST",
        body: JSON.stringify({ message: text, language }),
      });
      const data = await resp.json();
      const aiMsg: ChatMessage = { role: "ai", content: data.reply, timestamp: new Date().toISOString() };
      setState((s) => ({
        ...s,
        messages: [...s.messages, aiMsg],
        status: data.triaged ? "triaged" : s.status,
        ticketId: data.ticketId ?? s.ticketId,
        isSending: false,
      }));
    } catch {
      toast({ title: "Send failed", variant: "destructive" });
      setState((s) => ({ ...s, isSending: false }));
    }
  };

  const resolveSession = async () => {
    if (!state.sessionId) return;
    setState((s) => ({ ...s, isSending: true }));
    try {
      const resp = await authFetch(`/api/chat/${state.sessionId}/resolve`, {
        method: "POST",
        body: JSON.stringify({ language }),
      });
      const data = await resp.json();
      const farewellMsg: ChatMessage = { role: "ai", content: data.farewellMessage, timestamp: new Date().toISOString() };
      setState((s) => ({ ...s, messages: [...s.messages, farewellMsg], status: "resolved", isSending: false }));
      localStorage.removeItem(SESSION_KEY);
    } catch {
      toast({ title: "Could not mark as resolved", variant: "destructive" });
      setState((s) => ({ ...s, isSending: false }));
    }
  };

  const newChat = () => {
    localStorage.removeItem(SESSION_KEY);
    setState({ sessionId: null, messages: [], status: "idle", ticketId: null, isSending: false });
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const toggleVoice = () => {
    if (isRecording) {
      setIsRecording(false);
      setInput((prev) => prev + (prev ? " " : "") + "Mere gaon mein 2 din se bijli nahi hai, koi sun nahi raha.");
    } else {
      setIsRecording(true);
    }
  };

  const isDisabled = state.isSending || state.status === "resolved";

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-3">
      <div className="w-full max-w-lg flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-border" style={{ height: "min(780px, calc(100vh - 1.5rem))" }}>

        {/* Header */}
        <div className="bg-primary px-4 py-3 flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center shrink-0">
            <Bot className="h-4 w-4 text-primary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-primary-foreground text-sm leading-tight">GovSahayak</p>
            {user?.userType === "citizen" && (
              <p className="text-primary-foreground/70 text-[11px] truncate">
                {user.name} · xxxx-xxxx-{user.aadhaarLast4}
              </p>
            )}
          </div>

          {/* Language selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-7 text-primary-foreground hover:bg-primary-foreground/20 gap-1 text-xs px-2">
                {currentLang.native} <ChevronDown className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {LANGUAGES.map((lang) => (
                <DropdownMenuItem
                  key={lang.code}
                  onClick={() => setLanguage(lang.code)}
                  className={`flex justify-between text-sm ${language === lang.code ? "font-semibold text-primary" : ""}`}
                >
                  <span>{lang.native}</span>
                  <span className="text-muted-foreground text-xs">{lang.label}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          {/* New chat / Logout */}
          {state.status !== "idle" && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20"
              onClick={newChat}
              title="New chat"
            >
              <Plus className="h-4 w-4" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20"
            onClick={logout}
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>

        {/* Status bar */}
        {state.status !== "idle" && state.status !== "loading" && (
          <div className="flex items-center gap-2 px-4 py-1.5 bg-muted/50 border-b text-xs text-muted-foreground">
            <span className={`w-1.5 h-1.5 rounded-full ${state.status === "resolved" ? "bg-green-500" : state.status === "triaged" ? "bg-amber-500" : "bg-blue-500"}`} />
            {state.status === "resolved" ? "Resolved" : state.status === "triaged" ? `Ticket #${state.ticketId} created — pending operator review` : "Active conversation"}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-background">
          {state.status === "idle" && (
            <div className="flex flex-col items-center justify-center h-full text-center gap-5 py-8">
              <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                <MessageSquare className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h2 className="text-foreground font-bold text-lg mb-1">GovSahayak Helpline</h2>
                <p className="text-muted-foreground text-sm max-w-xs">
                  File a government complaint in your language. Our AI will guide you.
                </p>
              </div>
              {user?.userType === "citizen" && (
                <p className="text-xs text-muted-foreground bg-muted px-3 py-1.5 rounded-full">
                  Logged in as {user.name}
                </p>
              )}
              <Button onClick={startSession} size="lg" className="rounded-full px-8 shadow-md">
                Start Chat
              </Button>
            </div>
          )}

          {state.status === "loading" && (
            <div className="flex items-center justify-center h-full">
              <RefreshCcw className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}

          {state.messages.map((msg, i) => (
            <div key={i} className={`flex gap-2 ${msg.role === "citizen" ? "flex-row-reverse" : "flex-row"}`}>
              {msg.role === "ai" && (
                <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-3.5 w-3.5 text-primary-foreground" />
                </div>
              )}
              {msg.role === "citizen" && (
                <div className="w-7 h-7 rounded-full bg-secondary border flex items-center justify-center shrink-0 mt-1">
                  <User className="h-3.5 w-3.5 text-secondary-foreground" />
                </div>
              )}
              <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                msg.role === "ai"
                  ? "bg-muted text-foreground rounded-tl-sm"
                  : "bg-primary text-primary-foreground rounded-tr-sm"
              }`}>
                {msg.content}
                <div className={`text-[10px] mt-1 opacity-50 ${msg.role === "citizen" ? "text-right" : ""}`}>
                  {new Date(msg.timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ))}

          {state.isSending && (
            <div className="flex gap-2">
              <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center shrink-0">
                <Bot className="h-3.5 w-3.5 text-primary-foreground" />
              </div>
              <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1 items-center">
                <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Ticket created banner */}
        {state.ticketId && state.status === "triaged" && (
          <div className="bg-amber-500/10 border-t border-amber-500/20 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-xs">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Ticket #{state.ticketId} registered. Department will review.</span>
            </div>
            <Button size="sm" onClick={resolveSession} disabled={state.isSending}
              className="bg-green-600 hover:bg-green-500 text-white text-xs h-7 px-3 shrink-0 rounded-full">
              Issue Resolved
            </Button>
          </div>
        )}

        {/* Resolved banner */}
        {state.status === "resolved" && (
          <div className="bg-green-500/10 border-t border-green-500/20 px-4 py-3 text-center shrink-0">
            <p className="text-green-600 dark:text-green-400 text-sm font-medium">Complaint resolved. Thank you!</p>
            <button onClick={newChat} className="text-primary underline text-xs mt-1">Start a new chat</button>
          </div>
        )}

        {/* Input */}
        {state.status !== "idle" && state.status !== "loading" && state.status !== "resolved" && (
          <div className="border-t bg-background px-3 py-3 flex gap-2 items-end shrink-0">
            <button
              onClick={toggleVoice}
              className={`p-2 rounded-full transition-colors shrink-0 ${
                isRecording ? "bg-destructive text-destructive-foreground" : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {isRecording ? <StopCircle className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type your complaint... (Enter to send)"
              className="flex-1 min-h-[40px] max-h-[120px] resize-none text-sm"
              disabled={isDisabled}
              rows={1}
            />
            <Button onClick={sendMessage} disabled={!input.trim() || isDisabled} size="icon" className="rounded-full h-10 w-10 shrink-0">
              <Send className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">GovAssistOps · Official Government Helpline</p>
    </div>
  );
}
