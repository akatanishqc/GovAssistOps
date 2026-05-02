import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft, Send, CheckCircle2, User, Headset, Clock, Loader2,
  WifiOff, AlertCircle, LogOut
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
  ticket: { aiSummary: string; departmentCode: string };
  messages: LiveChatMessage[];
  citizenAFK: boolean;
}

const HEARTBEAT_INTERVAL = 14_000;
const POLL_INTERVAL = 2_500;

export default function CitizenLiveChat() {
  const { id } = useParams<{ id: string }>();
  const liveChatId = Number(id);
  const [, navigate] = useLocation();
  const { authFetch, user } = useAuth();
  const { toast } = useToast();

  const [chat, setChat] = useState<LiveChatData | null>(null);
  const [messages, setMessages] = useState<LiveChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastMsgCountRef = useRef(0);

  const fetchChat = useCallback(async () => {
    try {
      const r = await authFetch(`/api/live-chat/${liveChatId}`);
      if (!r.ok) { navigate("/dashboard"); return; }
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

  // Initial load
  useEffect(() => { fetchChat(); }, [fetchChat]);

  // Poll messages
  useEffect(() => {
    const interval = setInterval(fetchChat, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchChat]);

  // Heartbeat
  useEffect(() => {
    const sendHeartbeat = () => {
      authFetch(`/api/live-chat/${liveChatId}/heartbeat`, { method: "POST" }).catch(() => {});
    };
    sendHeartbeat(); // immediate
    const interval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
    return () => clearInterval(interval);
  }, [liveChatId, authFetch]);

  // Auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isSending) return;
    if (chat?.status === "citizen_afk") {
      toast({ title: "Chat paused", description: "Waiting for the operator to resume the session.", variant: "destructive" });
      return;
    }

    setInput("");
    setIsSending(true);
    try {
      const r = await authFetch(`/api/live-chat/${liveChatId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content: text }),
      });
      if (!r.ok) {
        const err = await r.json();
        toast({ title: "Could not send", description: err.error, variant: "destructive" });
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

  const endChat = async () => {
    try {
      await authFetch(`/api/live-chat/${liveChatId}/end`, { method: "POST" });
      await fetchChat();
    } catch {
      toast({ title: "Could not end chat", variant: "destructive" });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!chat) return null;

  const isEnded = chat.status === "ended";
  const isPending = chat.status === "pending";
  const isAFK = chat.status === "citizen_afk";
  const canSend = !isEnded && !isPending && !isAFK;

  const citizen = user?.userType === "citizen" ? user : null;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-3">
      <div className="w-full max-w-lg flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-border"
        style={{ height: "min(780px, calc(100vh - 1.5rem))" }}>

        {/* Header */}
        <div className="bg-primary px-4 py-3 flex items-center gap-3 shrink-0">
          <Button variant="ghost" size="icon" className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20 shrink-0"
            onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center shrink-0">
            <Headset className="h-4 w-4 text-primary-foreground" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-bold text-primary-foreground text-sm leading-tight">
                {chat.operator?.displayName ?? "Operator"}
              </p>
              {!isEnded && !isPending && (
                <span className="text-[10px] bg-green-400 text-green-900 px-1.5 py-0.5 rounded-full font-bold">LIVE</span>
              )}
            </div>
            <p className="text-primary-foreground/70 text-[11px] truncate">
              Ticket #{chat.ticketId} · {chat.ticket?.departmentCode}
            </p>
          </div>

          {!isEnded && (
            <Button variant="ghost" size="sm"
              className="h-7 text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/20 text-xs gap-1"
              onClick={endChat}>
              <LogOut className="h-3.5 w-3.5" /> Leave
            </Button>
          )}
        </div>

        {/* Status bar */}
        {isPending && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Waiting for <strong>{chat.operator?.displayName}</strong> to join the session...</span>
          </div>
        )}
        {isAFK && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-orange-50 dark:bg-orange-950/40 border-b border-orange-200 dark:border-orange-800 text-xs text-orange-700 dark:text-orange-300">
            <WifiOff className="h-3.5 w-3.5" />
            <span>You were away. The operator has been notified. <strong>Waiting for them to resume the session...</strong></span>
          </div>
        )}
        {isEnded && (
          <div className="flex items-center gap-2 px-4 py-2.5 bg-muted border-b text-xs text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
            <span>This chat session has ended.</span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-background">
          {/* Ticket context bubble */}
          <div className="flex justify-center">
            <div className="bg-muted rounded-xl px-3 py-2 text-center max-w-[85%]">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">About this complaint</p>
              <p className="text-xs text-foreground/80 italic">"{chat.ticket?.aiSummary}"</p>
            </div>
          </div>

          {isPending && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
              <div className="relative">
                <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                  <Headset className="h-7 w-7 text-primary" />
                </div>
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-400 rounded-full border-2 border-white animate-pulse" />
              </div>
              <div>
                <p className="font-semibold text-sm">Waiting for operator</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {chat.operator?.displayName} will join shortly. You can send a message now.
                </p>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            const isCitizen = msg.senderType === "citizen";
            return (
              <div key={msg.id} className={`flex gap-2 ${isCitizen ? "flex-row-reverse" : "flex-row"}`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-1 ${isCitizen ? "bg-secondary border" : "bg-primary"}`}>
                  {isCitizen
                    ? <User className="h-3.5 w-3.5 text-secondary-foreground" />
                    : <Headset className="h-3.5 w-3.5 text-primary-foreground" />}
                </div>
                <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  isCitizen ? "bg-primary text-primary-foreground rounded-tr-sm" : "bg-muted text-foreground rounded-tl-sm"
                }`}>
                  {!isCitizen && (
                    <p className="text-[10px] font-bold text-muted-foreground mb-1">{msg.senderName}</p>
                  )}
                  {msg.content}
                  <div className={`text-[10px] mt-1 opacity-50 ${isCitizen ? "text-right" : ""}`}>
                    {format(new Date(msg.createdAt), "hh:mm a")}
                  </div>
                </div>
              </div>
            );
          })}

          {isEnded && (
            <div className="flex justify-center">
              <div className="bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-800 rounded-xl px-4 py-3 text-center">
                <CheckCircle2 className="h-5 w-5 text-green-500 mx-auto mb-1.5" />
                <p className="text-sm font-semibold text-green-700 dark:text-green-300">Chat closed</p>
                <Button size="sm" variant="outline" className="mt-2 text-xs h-7"
                  onClick={() => navigate("/dashboard")}>
                  Back to My Complaints
                </Button>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        {!isEnded && (
          <div className={`border-t bg-background px-3 py-3 flex gap-2 items-end shrink-0 ${!canSend ? "opacity-60" : ""}`}>
            <Textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isPending ? "Waiting for operator to join..."
                  : isAFK ? "Chat paused — waiting for operator to resume..."
                    : "Type your message... (Enter to send)"
              }
              className="flex-1 min-h-[40px] max-h-[120px] resize-none text-sm"
              disabled={!canSend || isSending}
              rows={1}
            />
            <Button onClick={sendMessage}
              disabled={!input.trim() || !canSend || isSending}
              size="icon" className="rounded-full h-10 w-10 shrink-0">
              {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        )}
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">GovAssistOps · Live Operator Support</p>
    </div>
  );
}
