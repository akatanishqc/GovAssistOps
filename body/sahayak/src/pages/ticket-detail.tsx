import React, { useState, useEffect, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { Link } from "wouter";
import { useGetTicket, useUpdateTicket, useAddTicketTag, getGetTicketQueryKey } from "@workspace/api-client-react";
import type { TicketStatus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/auth-context";
import {
  ArrowLeft, Clock, Mic, Keyboard, Tag as TagIcon, Save, Building,
  AlertTriangle, CheckCircle2, ShieldAlert, User, CalendarClock, FileText,
  Video, Loader2, Lock, ExternalLink,
} from "lucide-react";
import { format } from "date-fns";

const STATUS_STYLES: Record<string, string> = {
  open: "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/60 dark:border-blue-800",
  in_progress: "text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/60 dark:border-amber-800",
  escalated: "text-red-600 bg-red-50 border-red-200 dark:bg-red-950/60 dark:border-red-800",
  resolved: "text-green-600 bg-green-50 border-green-200 dark:bg-green-950/60 dark:border-green-800",
  closed: "text-muted-foreground bg-muted border-border",
};

const URGENCY_META: Record<number, { label: string; bar: string; badge: string }> = {
  5: { label: "Critical", bar: "bg-red-500", badge: "bg-red-500 text-white" },
  4: { label: "High", bar: "bg-orange-500", badge: "bg-orange-500 text-white" },
  3: { label: "Medium", bar: "bg-amber-400", badge: "bg-amber-400 text-black" },
  2: { label: "Low", bar: "bg-blue-500", badge: "bg-blue-500 text-white" },
  1: { label: "Minimal", bar: "bg-slate-400", badge: "bg-slate-400 text-white" },
};

interface LiveChatStatus {
  hasActiveLiveChat: boolean;
  activeLiveChatId: number | null;
  activeTicketId: number | null;
}

export default function TicketDetail() {
  const { id } = useParams();
  const ticketId = Number(id);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { authFetch } = useAuth();
  const [, navigate] = useLocation();
  const [notes, setNotes] = useState("");
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [newTag, setNewTag] = useState("");
  const [activeLiveChat, setActiveLiveChat] = useState<{ id: number; ticketId: number } | null>(null);
  const [citizenStatus, setCitizenStatus] = useState<LiveChatStatus | null>(null);
  const [isEnablingLiveChat, setIsEnablingLiveChat] = useState(false);

  const { data: ticket, isLoading } = useGetTicket(ticketId, {
    query: {
      queryKey: getGetTicketQueryKey(ticketId),
      onSuccess: (data: any) => {
        setNotes(data?.operatorNotes ?? "");
      },
    } as any,
  });

  const updateTicket = useUpdateTicket();
  const addTag = useAddTicketTag();

  // Fetch live chat status for this ticket + citizen
  const fetchLiveChatStatus = useCallback(async (citizenId: number) => {
    const [ticketLC, citizenLC] = await Promise.all([
      authFetch(`/api/live-chat/ticket/${ticketId}`).then(r => r.ok ? r.json() : null).catch(() => null),
      authFetch(`/api/live-chat/citizen-status/${citizenId}`).then(r => r.ok ? r.json() : null).catch(() => null),
    ]);
    setActiveLiveChat(ticketLC ? { id: ticketLC.id, ticketId: ticketLC.ticketId } : null);
    setCitizenStatus(citizenLC);
  }, [ticketId, authFetch]);

  useEffect(() => {
    if (!isLoading && ticket?.citizenId) {
      fetchLiveChatStatus(ticket.citizenId);
    }
  }, [isLoading, ticket?.citizenId, fetchLiveChatStatus]);

  const handleEnableLiveChat = async () => {
    setIsEnablingLiveChat(true);
    try {
      const r = await authFetch(`/api/live-chat/enable/${ticketId}`, { method: "POST" });
      const data = await r.json();
      if (!r.ok) {
        toast({ title: "Cannot enable live chat", description: data.error, variant: "destructive" });
        return;
      }
      toast({ title: "Live chat enabled", description: "Citizen will be notified immediately." });
      navigate(`/operator-live-chat/${data.id}`);
    } catch {
      toast({ title: "Failed to enable live chat", variant: "destructive" });
    } finally {
      setIsEnablingLiveChat(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground animate-pulse text-sm">
        Loading ticket...
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-8 text-center text-destructive">
        <ShieldAlert className="mx-auto h-8 w-8 mb-2 opacity-60" />
        Ticket not found
      </div>
    );
  }

  const urgencyMeta = URGENCY_META[ticket.urgencyScore] ?? URGENCY_META[3];

  const handleStatusChange = (status: TicketStatus) => {
    updateTicket.mutate(
      { id: ticketId, data: { status } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetTicketQueryKey(ticketId), data);
          toast({ title: "Status updated", description: `Ticket moved to ${status.replace("_", " ")}` });
        },
      }
    );
  };

  const handleEscalate = () => {
    updateTicket.mutate(
      { id: ticketId, data: { status: "escalated" as TicketStatus } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetTicketQueryKey(ticketId), data);
          toast({ title: "Raised to Supervisor", description: "Ticket has been escalated for review." });
        },
      }
    );
  };

  const handleResolve = () => {
    updateTicket.mutate(
      { id: ticketId, data: { status: "resolved" as TicketStatus } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetTicketQueryKey(ticketId), data);
          toast({ title: "Ticket Resolved", description: "Ticket has been marked as resolved." });
        },
      }
    );
  };

  const handleSaveNotes = () => {
    updateTicket.mutate(
      { id: ticketId, data: { operatorNotes: notes } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetTicketQueryKey(ticketId), data);
          setIsEditingNotes(false);
          toast({ title: "Notes saved" });
        },
      }
    );
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTag.trim()) return;
    addTag.mutate(
      { id: ticketId, data: { tag: newTag.trim() } },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetTicketQueryKey(ticketId), data);
          setNewTag("");
        },
      }
    );
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" asChild className="shrink-0 mt-1">
          <Link href="/tickets"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">Ticket #{ticket.id}</h1>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${STATUS_STYLES[ticket.status] ?? STATUS_STYLES.closed}`}>
              {ticket.status.replace("_", " ").toUpperCase()}
            </span>
            <Badge className={`${urgencyMeta.badge} text-xs font-bold`}>
              U{ticket.urgencyScore} — {urgencyMeta.label}
            </Badge>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1.5 flex-wrap">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Created {format(new Date(ticket.createdAt), "PPpp")}
            </span>
            <span className="flex items-center gap-1">
              <CalendarClock className="h-3 w-3" />
              Updated {format(new Date(ticket.updatedAt), "PPpp")}
            </span>
            <span className="flex items-center gap-1">
              {ticket.inputMethod === "voice" ? <Mic className="h-3 w-3" /> : <Keyboard className="h-3 w-3" />}
              {ticket.inputMethod}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
          {ticket.status !== "escalated" && ticket.status !== "resolved" && ticket.status !== "closed" && (
            <Button
              variant="outline"
              size="sm"
              className="border-orange-400 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/40 gap-1.5 h-8"
              onClick={handleEscalate}
              disabled={updateTicket.isPending}
            >
              <AlertTriangle className="h-3.5 w-3.5" /> Raise to Supervisor
            </Button>
          )}
          {ticket.status !== "resolved" && ticket.status !== "closed" && (
            <Button
              variant="outline"
              size="sm"
              className="border-green-400 text-green-600 hover:bg-green-50 dark:hover:bg-green-950/40 gap-1.5 h-8"
              onClick={handleResolve}
              disabled={updateTicket.isPending}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
            </Button>
          )}
          <Select value={ticket.status} onValueChange={(val) => handleStatusChange(val as TicketStatus)}>
            <SelectTrigger className="w-[140px] h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="escalated">Escalated</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main content */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="md:col-span-2 space-y-5">
          {/* AI Summary */}
          <Card>
            <CardHeader className="pb-3 border-b bg-muted/30">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                  AI Summary
                </CardTitle>
                <div className={`text-xs font-bold px-2.5 py-1 rounded-full ${urgencyMeta.badge}`}>
                  Urgency {ticket.urgencyScore}/5 — {urgencyMeta.label}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="text-base leading-relaxed">{ticket.aiSummary}</p>
            </CardContent>
          </Card>

          {/* Original query */}
          <Card>
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <FileText className="h-4 w-4" /> Original Citizen Query
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed italic text-foreground/80 bg-muted/40 rounded-lg p-3 border-l-2 border-primary/30">
                "{ticket.citizenQuery}"
              </p>
            </CardContent>
          </Card>

          {/* Operator notes */}
          <Card>
            <CardHeader className="pb-3 flex flex-row items-center justify-between border-b">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <User className="h-4 w-4 text-muted-foreground" /> Operator Notes
              </CardTitle>
              {!isEditingNotes && (
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setIsEditingNotes(true)}>
                  Edit
                </Button>
              )}
            </CardHeader>
            <CardContent className="pt-4">
              {isEditingNotes ? (
                <div className="space-y-3">
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Add triage notes, observations, or follow-up actions..."
                    className="min-h-[120px] font-mono text-sm resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => { setNotes(ticket.operatorNotes ?? ""); setIsEditingNotes(false); }}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveNotes}
                      disabled={updateTicket.isPending}
                      className="gap-2"
                    >
                      <Save className="h-3.5 w-3.5" /> Save Notes
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className="min-h-[80px] p-3 rounded-lg bg-muted/40 font-mono text-sm cursor-text hover:bg-muted transition-colors border border-transparent hover:border-border"
                  onClick={() => setIsEditingNotes(true)}
                >
                  {ticket.operatorNotes ? (
                    <p className="whitespace-pre-wrap">{ticket.operatorNotes}</p>
                  ) : (
                    <p className="text-muted-foreground italic">Click to add notes...</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Routing */}
          <Card>
            <CardHeader className="pb-2 border-b">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Building className="h-4 w-4 text-muted-foreground" /> Routing
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Assigned Department</p>
                <div className="flex items-center gap-3 bg-primary/5 border border-primary/20 p-3 rounded-xl">
                  <div className="font-mono font-bold text-xl bg-primary text-primary-foreground px-2.5 py-1.5 rounded-lg leading-none shrink-0">
                    {ticket.departmentCode}
                  </div>
                  <div className="font-semibold text-sm leading-snug">{ticket.departmentName}</div>
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Intent Category</p>
                <Badge variant="outline" className="capitalize text-sm py-1 px-3">
                  {ticket.intent.replace("_", " ")}
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Tags */}
          <Card>
            <CardHeader className="pb-2 border-b">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TagIcon className="h-4 w-4 text-muted-foreground" /> Tags
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="flex flex-wrap gap-1.5 mb-4 min-h-[28px]">
                {ticket.tags?.map(tag => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="px-2 py-0.5 uppercase text-[10px] tracking-wider font-semibold"
                  >
                    {tag}
                  </Badge>
                ))}
                {(!ticket.tags || ticket.tags.length === 0) && (
                  <span className="text-xs text-muted-foreground italic">No tags yet</span>
                )}
              </div>
              <form onSubmit={handleAddTag} className="flex gap-2">
                <Input
                  placeholder="Add a tag..."
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  className="h-8 text-xs flex-1"
                />
                <Button
                  type="submit"
                  size="sm"
                  variant="secondary"
                  className="h-8 text-xs px-3 shrink-0"
                  disabled={addTag.isPending || !newTag.trim()}
                >
                  Add
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Live Chat */}
          <Card className={activeLiveChat ? "border-red-400 dark:border-red-700" : ""}>
            <CardHeader className="pb-2 border-b">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Video className="h-4 w-4 text-muted-foreground" /> Live Chat
                {activeLiveChat && (
                  <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded-full font-bold animate-pulse ml-auto">
                    LIVE
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              {!ticket.citizenId ? (
                <div className="flex items-start gap-2 text-xs text-muted-foreground">
                  <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>No citizen linked to this ticket. Live chat not available.</span>
                </div>
              ) : activeLiveChat ? (
                /* This ticket already has an active live chat */
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg">
                    <span className="relative shrink-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500 block" />
                      <span className="absolute inset-0 w-2.5 h-2.5 rounded-full bg-red-500 animate-ping opacity-75" />
                    </span>
                    <p className="text-xs font-semibold text-red-700 dark:text-red-300">Session active</p>
                  </div>
                  <Button className="w-full gap-2 bg-red-500 hover:bg-red-600 text-white" size="sm"
                    onClick={() => navigate(`/operator-live-chat/${activeLiveChat.id}`)}>
                    <Video className="h-4 w-4" /> Join Live Chat
                  </Button>
                </div>
              ) : citizenStatus?.hasActiveLiveChat ? (
                /* Citizen is in a live chat on a DIFFERENT ticket — block */
                <div className="space-y-2">
                  <div className="flex items-start gap-2 p-2.5 bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 rounded-lg">
                    <Lock className="h-3.5 w-3.5 text-orange-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">Citizen busy</p>
                      <p className="text-[11px] text-orange-600 dark:text-orange-400 mt-0.5">
                        This citizen is in a live chat on Ticket #{citizenStatus.activeTicketId}.
                        Live chat will be available once that session ends.
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="w-full text-xs gap-1.5 text-orange-600 border-orange-300"
                    onClick={() => navigate(`/operator-live-chat/${citizenStatus.activeLiveChatId}`)}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    View Ticket #{citizenStatus.activeTicketId} Chat
                  </Button>
                </div>
              ) : (
                /* Available to enable */
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Start a real-time session with this citizen. They will be notified instantly and redirected to the chat.
                  </p>
                  <Button className="w-full gap-2" size="sm"
                    onClick={handleEnableLiveChat}
                    disabled={isEnablingLiveChat || ticket.status === "resolved" || ticket.status === "closed"}>
                    {isEnablingLiveChat
                      ? <><Loader2 className="h-4 w-4 animate-spin" /> Enabling...</>
                      : <><Video className="h-4 w-4" /> Enable Live Chat</>}
                  </Button>
                  {(ticket.status === "resolved" || ticket.status === "closed") && (
                    <p className="text-[11px] text-muted-foreground text-center">
                      Live chat unavailable for {ticket.status} tickets.
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
