import React, { useEffect, useState, useCallback } from "react";
import { useLocation } from "wouter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useAuth, LANGUAGES } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import {
  LogOut, Sun, Moon, Plus, MessageSquare, ChevronDown, Clock, Building2,
  CheckCircle2, AlertTriangle, Loader2, Video, ArrowRight, Bell, RefreshCcw
} from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";

interface Ticket {
  id: number;
  citizenQuery: string;
  aiSummary: string;
  departmentCode: string;
  departmentName: string;
  status: string;
  urgencyScore: number;
  operatorNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

interface LiveChatInfo {
  id: number;
  ticketId: number;
  status: string;
  operator: { displayName: string };
  ticket: { aiSummary: string };
}

const STATUS_STYLE: Record<string, string> = {
  open: "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  escalated: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300",
  resolved: "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300",
  closed: "bg-muted text-muted-foreground",
};

const URGENCY_BAR: Record<number, string> = {
  5: "bg-red-500", 4: "bg-orange-500", 3: "bg-amber-400", 2: "bg-blue-500", 1: "bg-slate-400",
};

export default function CitizenDashboard() {
  const { user, authFetch, language, setLanguage, theme, setTheme, logout } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [activeLiveChat, setActiveLiveChat] = useState<LiveChatInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const currentLang = LANGUAGES.find(l => l.code === language) ?? LANGUAGES[0];

  const citizen = user?.userType === "citizen" ? user : null;

  const fetchTickets = useCallback(async () => {
    try {
      const r = await authFetch("/api/my-tickets");
      if (r.ok) setTickets(await r.json());
    } finally {
      setIsLoading(false);
    }
  }, [authFetch]);

  // Initial load
  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  // Poll for active live chat every 3 seconds
  useEffect(() => {
    let cancelled = false;
    let prevActiveLiveChatId: number | null = null;

    const poll = async () => {
      try {
        const r = await authFetch("/api/live-chat/my-active");
        if (!r.ok || cancelled) return;
        const data = await r.json();
        setActiveLiveChat(data);

        if (data && !prevActiveLiveChatId) {
          // New live chat just appeared
          prevActiveLiveChatId = data.id;
          toast({
            title: "🔴 Live chat ready!",
            description: `${data.operator?.displayName ?? "An operator"} is waiting for you. Redirecting in 5 seconds...`,
            duration: 5000,
          });
          setRedirectCountdown(5);
        } else if (!data) {
          prevActiveLiveChatId = null;
          setRedirectCountdown(null);
        }
      } catch { /* ignore */ }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [authFetch, toast]);

  // Countdown and auto-redirect
  useEffect(() => {
    if (redirectCountdown === null) return;
    if (redirectCountdown <= 0 && activeLiveChat) {
      navigate(`/live-chat/${activeLiveChat.id}`);
      return;
    }
    const t = setTimeout(() => setRedirectCountdown(c => c !== null ? c - 1 : null), 1000);
    return () => clearTimeout(t);
  }, [redirectCountdown, activeLiveChat, navigate]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="bg-primary text-primary-foreground px-4 py-3 flex items-center gap-3 shrink-0 shadow-sm">
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm leading-tight">GovAssistOps</p>
          {citizen && (
            <p className="text-primary-foreground/70 text-[11px] truncate">
              {citizen.name} · xxxx-xxxx-{citizen.aadhaarLast4}
            </p>
          )}
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-7 text-primary-foreground hover:bg-primary-foreground/20 gap-1 text-xs px-2">
              {currentLang.native} <ChevronDown className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            {LANGUAGES.map(lang => (
              <DropdownMenuItem key={lang.code} onClick={() => setLanguage(lang.code)}
                className={`flex justify-between text-sm ${language === lang.code ? "font-semibold text-primary" : ""}`}>
                <span>{lang.native}</span>
                <span className="text-muted-foreground text-xs">{lang.label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7 text-primary-foreground hover:bg-primary-foreground/20"
          onClick={logout} title="Sign out">
          <LogOut className="h-4 w-4" />
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-lg mx-auto w-full space-y-4">

        {/* Active live chat banner */}
        {activeLiveChat && (
          <div className="rounded-xl border-2 border-red-400 bg-red-50 dark:bg-red-950/40 p-4 animate-in slide-in-from-top-2">
            <div className="flex items-start gap-3">
              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center">
                  <Video className="h-5 w-5 text-white" />
                </div>
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white animate-ping" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-red-700 dark:text-red-300 text-sm">
                  Live chat ready — Ticket #{activeLiveChat.ticketId}
                </p>
                <p className="text-red-600 dark:text-red-400 text-xs mt-0.5">
                  {activeLiveChat.operator?.displayName ?? "An operator"} is waiting for you
                </p>
                {redirectCountdown !== null && (
                  <p className="text-red-500 text-xs mt-1 font-medium">
                    Auto-joining in {redirectCountdown}s...
                  </p>
                )}
              </div>
              <Button size="sm"
                className="bg-red-500 hover:bg-red-600 text-white gap-1.5 shrink-0"
                onClick={() => navigate(`/live-chat/${activeLiveChat.id}`)}>
                Join Now <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}

        {/* Title + actions */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight">My Complaints</h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {tickets.length === 0 ? "No complaints yet" : `${tickets.length} complaint${tickets.length === 1 ? "" : "s"}`}
            </p>
          </div>
          <Button size="sm" className="gap-1.5"
            disabled={!!activeLiveChat}
            onClick={() => navigate("/chat")}
            title={activeLiveChat ? "Finish your live chat first" : undefined}>
            <Plus className="h-3.5 w-3.5" /> New Complaint
          </Button>
        </div>

        {/* Tickets list */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading...
          </div>
        ) : tickets.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed rounded-2xl">
            <MessageSquare className="mx-auto h-10 w-10 text-muted-foreground/30 mb-3" />
            <p className="font-semibold text-sm text-muted-foreground">No complaints filed yet</p>
            <p className="text-xs text-muted-foreground/60 mt-1 mb-4">
              File a complaint and we'll route it to the right department.
            </p>
            <Button size="sm" onClick={() => navigate("/chat")} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Start a Complaint
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {[...tickets].reverse().map(ticket => {
              const isThisLiveChat = activeLiveChat?.ticketId === ticket.id;
              return (
                <Card key={ticket.id}
                  className={`hover:shadow-md transition-all ${isThisLiveChat ? "border-red-400 bg-red-50/50 dark:bg-red-950/20" : ""}`}>
                  <CardHeader className="pb-2 pt-3 px-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-muted-foreground">#{ticket.id}</span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                          {ticket.status.replace("_", " ").toUpperCase()}
                        </span>
                        {ticket.operatorNotes && (
                          <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold flex items-center gap-1">
                            <Bell className="h-2.5 w-2.5" /> Operator replied
                          </span>
                        )}
                        {isThisLiveChat && (
                          <span className="text-[10px] bg-red-500 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1 animate-pulse">
                            🔴 LIVE
                          </span>
                        )}
                      </div>
                      {/* Urgency bar */}
                      <div className="flex items-center gap-1 shrink-0">
                        {[1,2,3,4,5].map(i => (
                          <div key={i}
                            className={`h-2 w-1.5 rounded-full ${i <= ticket.urgencyScore ? URGENCY_BAR[ticket.urgencyScore] : "bg-muted"}`} />
                        ))}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0 pb-3 px-4 space-y-2">
                    <p className="text-sm font-medium leading-snug line-clamp-2">{ticket.aiSummary}</p>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Building2 className="h-3 w-3" />
                        <span className="font-mono font-semibold">{ticket.departmentCode}</span>
                        <span className="text-muted-foreground/60">·</span>
                        <Clock className="h-3 w-3" />
                        <span>{format(new Date(ticket.createdAt), "dd MMM yy")}</span>
                      </div>
                      {isThisLiveChat && (
                        <Button size="sm" className="h-7 text-xs bg-red-500 hover:bg-red-600 text-white gap-1"
                          onClick={() => navigate(`/live-chat/${activeLiveChat!.id}`)}>
                          <Video className="h-3 w-3" /> Join Live Chat
                        </Button>
                      )}
                    </div>
                    {ticket.operatorNotes && (
                      <div className="bg-primary/5 border border-primary/20 rounded-lg p-2.5 mt-1">
                        <p className="text-[11px] font-bold text-primary uppercase tracking-wider mb-1">Operator Note</p>
                        <p className="text-xs text-foreground/80 italic line-clamp-2">"{ticket.operatorNotes}"</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <div className="py-3 text-center">
        <p className="text-[11px] text-muted-foreground">GovAssistOps · Official Government Helpline</p>
      </div>
    </div>
  );
}
