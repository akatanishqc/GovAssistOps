import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Send, User, Headset, Loader2, CheckCircle2,
  WifiOff, Wifi, Clock, AlertTriangle, Play, Square
} from "lucide-react";
import { format } from "date-fns";

interface LiveChatMessage {
  id: number;
  senderType: "citizen" | "operator";
  senderName: string;
  content: string;
  createdAt: string;
}

interface LiveChatData {
  id: number;
  ticketId: number;
  status: string;
  citizenLastSeenAt: string | null;
  citizen: { name: string };
  operator: { displayName: string };
  ticket: { aiSummary: string; departmentCode: string; departmentName: string };
  messages: LiveChatMessage[];
  citizenAFK: boolean;
  citizenJustReturned: boolean;
}

const PRESENCE_POLL_INTERVAL = 5_000;
const MSG_POLL_INTERVAL = 2_500;

function PresenceDot({ status, justReturned }: { status: string; justReturned: boolean }) {
  if (status === "ended") return <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shrink-0" />;
  if (status === "pending") return <span className="w-2.5 h-2.5 rounded-full bg-slate-300 animate-pulse shrink-0" />;
  if (status === "citizen_afk") {
    if (justReturned) {
      return (
        <span className="relative shrink-0">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400 block" />
          <span className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
        </span>
      );
    }
    return (
      <span className="relative shrink-0">
        <span className="w-2.5 h-2.5 rounded-full bg-orange-400 block animate-[pulse_0.8s_ease-in-out_infinite]" />
      </span>
    );
  }
  // active
  return (
    <span className="relative shrink-0">
      <span className="w-2.5 h-2.5 rounded-full bg-green-400 block" />
      <span className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-green-400 animate-ping opacity-75" />
    </span>
  );
}

function PresenceLabel({ status, justReturned }: { status: string; justReturned: boolean }) {
  if (status === "ended") return <span className="text-xs text-muted-foreground">Chat ended</span>;
  if (status === "pending") return <span className="text-xs text-muted-foreground">Waiting for citizen...</span>;
  if (status === "citizen_afk") {
    if (justReturned) return <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">Citizen just returned — resume to continue</span>;
    return <span className="text-xs text-orange-500 font-medium">Citizen went AFK</span>;
  }
  return <span className="text-xs text-green-600 dark:text-green-400 font-medium">Citizen is online</span>;
}

export default function OperatorLiveChat() {
  const { id } = useParams<{ id: string }>();
  const liveChatId = Number(id);
  const [, navigate] = useLocation();
  const { authFetch } = useAuth();
  const { toast } = useToast();

  const [chat, setChat] = useState<LiveChatData | null>(null);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isResuming, setIsResuming] = useState(false);
  const prevStatusRef = useRef<string | null>(null);
  const prevJustReturnedRef = useRef(false);
  const lastMsgCountRef = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const fetchChat = useCallback(async () => {
    try {
      const r = await authFetch(`/api/live-chat/${liveChatId}`);
      if (!r.ok) { navigate("/"); return; }
      const data: LiveChatData = await r.json();
      setChat(data);
      if (data.messages.length !== lastMsgCountRef.current) {
        lastMsgCountRef.current = data.messages.length;
        setMessages(data.messages);
      }
    } finally {
      setIsLoading(false);
    }
  }, [liveChatId, authFetch, navigate]);

  useEffect(() => { fetchChat(); }, [fetchChat]);

  // Poll messages
  useEffect(() => {
    const interval = setInterval(fetchChat, MSG_POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchChat]);

  // Poll presence
  useEffect(() => {
    const poll = async () => {
      try {
        const r = await authFetch(`/api/live-chat/${liveChatId}/check-presence`, { method: "POST" });
        if (!r.ok) return;
        const data = await r.json();

        // Citizen went AFK
        if (prevStatusRef.current === "active" && data.status === "citizen_afk") {
          toast({ title: "⚠️ Citizen went AFK", description: "No response from citizen for 30 seconds.", duration: 4000 });
        }

        // Citizen just returned (heartbeat fresh while status is citizen_afk)
        if (!prevJustReturnedRef.current && data.citizenJustReturned) {
          toast({
            title: "🔔 Citizen is back!",
            description: "The citizen has returned. Click 'Resume Chat' to continue.",
            duration: 6000,
          });
        }

        prevStatusRef.current = data.status;
        prevJustReturnedRef.current = data.citizenJustReturned;

        // Refresh full chat to sync status
        setChat(prev => prev ? { ...prev, status: data.status, citizenAFK: data.citizenAFK, citizenJustReturned: data.citizenJustReturned } : prev);
      } catch { /* ignore */ }
    };

    const interval = setInterval(poll, PRESENCE_POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [liveChatId, authFetch, toast]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isSending || chat?.status === "ended") return;
    setInput("");
    setIsSending(true);
    try {
      const r = await authFetch(`/api/live-chat/${liveChatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text }),
      });
      if (!r.ok) {
        const err = await r.json();
        toast({ title: "Send failed", description: err.error, variant: "destructive" });
        setInput(text);
      } else {
        await fetchChat();
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    } catch {
      toast({ title: "Send failed", variant: "destructive" });
      setInput(text);
    } finally {
      setIsSending(false);
    }
  };

  const resumeChat = async () => {
    setIsResuming(true);
    try {
      const r = await authFetch(`/api/live-chat/${liveChatId}/resume`, { method: "POST" });
      if (r.ok) {
        await fetchChat();
        toast({ title: "Chat resumed", description: "The citizen can now send messages again." });
      }
    } catch {
      toast({ title: "Failed to resume", variant: "destructive" });
    } finally {
      setIsResuming(false);
    }
  };

  const endChat = async () => {
    try {
      await authFetch(`/api/live-chat/${liveChatId}/end`, { method: "POST" });
      await fetchChat();
      toast({ title: "Chat ended" });
    } catch {
      toast({ title: "Failed to end chat", variant: "destructive" });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!chat) return null;

  const isEnded = chat.status === "ended";
  const isAFK = chat.status === "citizen_afk";
  const isPending = chat.status === "pending";
  const justReturned = chat.citizenJustReturned;
  const canSend = !isEnded;

  return (
    <div className="space-y-5 max-w-3xl mx-auto animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(`/tickets/${chat.ticketId}`)}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight">Live Chat</h1>
            <span className="font-mono text-sm text-muted-foreground">Ticket #{chat.ticketId}</span>
            {!isEnded && (
              <span className="text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full font-bold animate-pulse">LIVE</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {chat.ticket?.departmentCode} · {chat.ticket?.aiSummary?.slice(0, 60)}...
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {/* Chat panel */}
        <div className="md:col-span-2 flex flex-col rounded-xl border overflow-hidden shadow-sm"
          style={{ height: "min(600px, calc(100vh - 220px))" }}>

          {/* Chat header with presence */}
          <div className={`px-4 py-3 border-b flex items-center gap-3 shrink-0 transition-colors ${
            isAFK && justReturned ? "bg-amber-50 dark:bg-amber-950/30"
              : isAFK ? "bg-orange-50 dark:bg-orange-950/30"
                : isPending ? "bg-muted/50"
                  : "bg-green-50/50 dark:bg-green-950/20"
          }`}>
            <div className="w-9 h-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm">{chat.citizen?.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <PresenceDot status={chat.status} justReturned={justReturned} />
                <PresenceLabel status={chat.status} justReturned={justReturned} />
              </div>
            </div>

            {/* AFK Controls */}
            {isAFK && justReturned && (
              <Button size="sm" className="gap-1.5 bg-amber-500 hover:bg-amber-600 text-white h-8"
                onClick={resumeChat} disabled={isResuming}>
                {isResuming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                Resume Chat
              </Button>
            )}
            {!isEnded && (
              <Button size="sm" variant="outline"
                className="gap-1.5 border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 h-8"
                onClick={endChat}>
                <Square className="h-3.5 w-3.5 fill-current" /> End Chat
              </Button>
            )}
          </div>

          {/* AFK banner */}
          {isAFK && !justReturned && (
            <div className="flex items-center gap-2 px-4 py-2 bg-orange-50 dark:bg-orange-950/40 border-b border-orange-200 text-xs text-orange-700 dark:text-orange-300 shrink-0">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>Citizen is away. Waiting for them to return. You can still send messages.</span>
            </div>
          )}
          {isAFK && justReturned && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 text-xs text-amber-700 dark:text-amber-300 shrink-0 animate-in slide-in-from-top-1">
              <Wifi className="h-3.5 w-3.5 shrink-0 animate-pulse" />
              <span><strong>Citizen is back!</strong> Click "Resume Chat" to let them send messages again.</span>
            </div>
          )}
          {isEnded && (
            <div className="flex items-center gap-2 px-4 py-2 bg-muted border-b text-xs text-muted-foreground shrink-0">
              <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
              <span>Chat session ended.</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-background">
            <div className="flex justify-center">
              <div className="bg-muted rounded-xl px-3 py-2 text-center max-w-[85%]">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">About this complaint</p>
                <p className="text-xs text-foreground/80 italic">"{chat.ticket?.aiSummary}"</p>
              </div>
            </div>

            {isPending && messages.length === 0 && (
              <div className="flex items-center justify-center py-8 text-center">
                <div className="space-y-2">
                  <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
                  <p className="text-sm text-muted-foreground">Waiting for citizen to join...</p>
                </div>
              </div>
            )}

            {messages.map((msg) => {
              const isOp = msg.senderType === "operator";
              return (
                <div key={msg.id} className={`flex gap-2 ${isOp ? "flex-row-reverse" : "flex-row"}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-1 ${isOp ? "bg-primary" : "bg-secondary border"}`}>
                    {isOp
                      ? <Headset className="h-3.5 w-3.5 text-primary-foreground" />
                      : <User className="h-3.5 w-3.5 text-secondary-foreground" />}
                  </div>
                  <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    isOp ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-muted text-foreground rounded-tl-sm"
                  }`}>
                    {!isOp && <p className="text-[10px] font-bold text-muted-foreground mb-1">{msg.senderName}</p>}
                    {msg.content}
                    <div className={`text-[10px] mt-1 opacity-50 ${isOp ? "text-right" : ""}`}>
                      {format(new Date(msg.createdAt), "hh:mm a")}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          {!isEnded && (
            <div className="border-t bg-background px-3 py-3 flex gap-2 items-end shrink-0">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message... (Enter to send)"
                className="flex-1 min-h-[40px] max-h-[120px] resize-none text-sm"
                disabled={isSending}
                rows={1}
              />
              <Button onClick={sendMessage}
                disabled={!input.trim() || isSending}
                size="icon" className="rounded-full h-10 w-10 shrink-0">
                {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Citizen info */}
          <div className="rounded-xl border p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Citizen</p>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-sm">{chat.citizen?.name}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <PresenceDot status={chat.status} justReturned={justReturned} />
                  <span className="text-xs text-muted-foreground capitalize">{chat.status.replace("_", " ")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Ticket info */}
          <div className="rounded-xl border p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Ticket</p>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-lg bg-primary text-primary-foreground px-2 py-1 rounded-lg">
                {chat.ticket?.departmentCode}
              </span>
              <span className="text-sm font-medium text-foreground">{chat.ticket?.departmentName}</span>
            </div>
            <Button variant="outline" size="sm" className="w-full text-xs"
              onClick={() => navigate(`/tickets/${chat.ticketId}`)}>
              View Ticket #{chat.ticketId}
            </Button>
          </div>

          {/* AFK action card */}
          {isAFK && justReturned && (
            <div className="rounded-xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-4 space-y-3 animate-in slide-in-from-bottom-2">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/60 flex items-center justify-center">
                    <Wifi className="h-4 w-4 text-amber-600" />
                  </div>
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-amber-400 rounded-full animate-ping" />
                </div>
                <p className="text-sm font-bold text-amber-700 dark:text-amber-300">Citizen is back!</p>
              </div>
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Resume the session to allow them to send messages again.
              </p>
              <Button className="w-full gap-2 bg-amber-500 hover:bg-amber-600 text-white"
                onClick={resumeChat} disabled={isResuming}>
                {isResuming ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                Resume Chat
              </Button>
            </div>
          )}

          {isEnded && (
            <div className="rounded-xl border p-4 text-center space-y-2">
              <CheckCircle2 className="h-8 w-8 text-green-500 mx-auto" />
              <p className="text-sm font-semibold">Chat ended</p>
              <Button variant="outline" size="sm" className="w-full text-xs"
                onClick={() => navigate(`/tickets/${chat.ticketId}`)}>
                Back to Ticket
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
