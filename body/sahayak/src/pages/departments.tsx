import React, { useState, useMemo } from "react";
import { Link } from "wouter";
import {
  useListDepartments, useListTickets,
  getListDepartmentsQueryKey, getListTicketsQueryKey,
} from "@workspace/api-client-react";
import type { Ticket } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Building2, Search, Zap, Wheat, HeartPulse, Train, Fingerprint,
  Tractor, Home, Briefcase, HelpCircle, ArrowLeft, Clock,
  CheckCircle2, AlertTriangle, Circle, ChevronRight, Video,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

/* ── Department metadata ──────────────────────────────────────────────────── */
const DEPT_META: Record<string, { icon: React.ElementType; color: string; bg: string; accent: string }> = {
  CEA:     { icon: Zap,         color: "text-yellow-600",       bg: "bg-yellow-50 dark:bg-yellow-950/40 border-yellow-200 dark:border-yellow-800",  accent: "bg-yellow-500" },
  NREGA:   { icon: Briefcase,   color: "text-green-700",        bg: "bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-800",       accent: "bg-green-600" },
  PDS:     { icon: Wheat,       color: "text-orange-600",       bg: "bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800",   accent: "bg-orange-500" },
  UIDAI:   { icon: Fingerprint, color: "text-blue-700",         bg: "bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800",           accent: "bg-blue-600" },
  PMKISAN: { icon: Tractor,     color: "text-lime-700",         bg: "bg-lime-50 dark:bg-lime-950/40 border-lime-200 dark:border-lime-800",           accent: "bg-lime-600" },
  MoHFW:   { icon: HeartPulse,  color: "text-red-600",          bg: "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800",               accent: "bg-red-500" },
  MoRD:    { icon: Home,        color: "text-stone-600",        bg: "bg-stone-50 dark:bg-stone-950/40 border-stone-200 dark:border-stone-800",       accent: "bg-stone-500" },
  IRCTC:   { icon: Train,       color: "text-indigo-700",       bg: "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800",   accent: "bg-indigo-600" },
  MCA:     { icon: Briefcase,   color: "text-violet-700",       bg: "bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800",   accent: "bg-violet-600" },
  GENERAL: { icon: HelpCircle,  color: "text-muted-foreground", bg: "bg-muted border-border",                                                        accent: "bg-slate-500" },
};

/* ── Status helpers ───────────────────────────────────────────────────────── */
const STATUS_STYLE: Record<string, string> = {
  open:        "bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300",
  in_progress: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300",
  escalated:   "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300",
  resolved:    "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300",
  closed:      "bg-muted text-muted-foreground",
};

const URGENCY_COLOR: Record<number, string> = {
  5: "bg-red-500", 4: "bg-orange-500", 3: "bg-amber-400", 2: "bg-blue-500", 1: "bg-slate-400",
};

const URGENCY_LABEL: Record<number, string> = {
  5: "Critical", 4: "High", 3: "Medium", 2: "Low", 1: "Minimal",
};

/* ── Computed tag pills ───────────────────────────────────────────────────── */
function getComputedTags(ticket: Ticket): { label: string; style: string }[] {
  const tags: { label: string; style: string }[] = [];

  if (ticket.status === "escalated")
    tags.push({ label: "Pushed to Supervisor", style: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300" });
  if (ticket.status === "resolved")
    tags.push({ label: "Resolved", style: "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300" });
  if (ticket.status === "closed")
    tags.push({ label: "Closed", style: "bg-muted text-muted-foreground" });
  if (ticket.status === "in_progress")
    tags.push({ label: "In Progress", style: "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300" });

  if (ticket.tags?.includes("ai-resolved") || ticket.tags?.includes("ai_resolved"))
    tags.push({ label: "AI Resolved", style: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300" });

  if (ticket.tags?.includes("repeat-query") || ticket.tags?.includes("repeat_query"))
    tags.push({ label: "Repeat Query", style: "bg-orange-100 text-orange-700 dark:bg-orange-900/50 dark:text-orange-300" });

  if (ticket.tags?.includes("high-urgency") || ticket.tags?.includes("high_urgency"))
    tags.push({ label: "High Urgency", style: "bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300" });

  return tags;
}

/* ── Ticket card ─────────────────────────────────────────────────────────── */
function TicketCard({ ticket }: { ticket: Ticket }) {
  const computedTags = getComputedTags(ticket);
  const extraTags = (ticket.tags ?? []).filter(t =>
    !["ai-resolved", "ai_resolved", "repeat-query", "repeat_query", "high-urgency", "high_urgency"].includes(t)
  );

  return (
    <Link href={`/tickets/${ticket.id}`}>
      <div className="group flex gap-3 p-4 rounded-xl border bg-card hover:border-primary/40 hover:shadow-md transition-all cursor-pointer">
        {/* Urgency bar */}
        <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
          <div className={`w-1.5 rounded-full flex-1 min-h-[40px] ${URGENCY_COLOR[ticket.urgencyScore] ?? "bg-slate-400"} opacity-70`} />
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          {/* Header row */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-muted-foreground">#{ticket.id}</span>
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_STYLE[ticket.status] ?? STATUS_STYLE.closed}`}>
                {ticket.status.replace("_", " ").toUpperCase()}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded text-white ${URGENCY_COLOR[ticket.urgencyScore]}`}>
                U{ticket.urgencyScore}
              </span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary transition-colors shrink-0 mt-0.5" />
          </div>

          {/* Summary */}
          <p className="text-sm font-medium leading-snug line-clamp-2 group-hover:text-primary transition-colors">
            {ticket.aiSummary}
          </p>

          {/* Tags row */}
          {(computedTags.length > 0 || extraTags.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {computedTags.map(t => (
                <span key={t.label} className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${t.style}`}>
                  {t.label}
                </span>
              ))}
              {extraTags.map(t => (
                <span key={t} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground uppercase tracking-wide">
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" />
            <span>{format(new Date(ticket.createdAt), "dd MMM yyyy, hh:mm a")}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ── Section component ───────────────────────────────────────────────────── */
function TicketSection({
  title, icon, count, tickets, emptyMsg, accentClass,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  tickets: Ticket[];
  emptyMsg: string;
  accentClass: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5">
        <div className={`w-1 h-5 rounded-full ${accentClass}`} />
        <h2 className="font-bold text-base tracking-tight flex items-center gap-2">
          {icon}
          {title}
        </h2>
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full text-white ${accentClass}`}>
          {count}
        </span>
      </div>
      {tickets.length === 0 ? (
        <div className="py-8 text-center border-2 border-dashed rounded-xl text-muted-foreground text-sm">
          {emptyMsg}
        </div>
      ) : (
        <div className="space-y-2">
          {tickets.map(t => <TicketCard key={t.id} ticket={t} />)}
        </div>
      )}
    </div>
  );
}

/* ── Department detail view ──────────────────────────────────────────────── */
function DepartmentDetail({ deptCode, deptName, onBack }: { deptCode: string; deptName: string; onBack: () => void }) {
  const meta = DEPT_META[deptCode] ?? DEPT_META.GENERAL;
  const Icon = meta.icon;

  const { data: tickets, isLoading } = useListTickets(
    { departmentCode: deptCode },
    { query: { queryKey: getListTicketsQueryKey({ departmentCode: deptCode }) } }
  );

  const liveStatuses = new Set(["open", "in_progress", "escalated"]);
  const pastStatuses = new Set(["resolved", "closed"]);

  const liveTickets = useMemo(
    () => (tickets ?? []).filter(t => liveStatuses.has(t.status)).sort((a, b) =>
      b.urgencyScore - a.urgencyScore || new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    [tickets]
  );
  const pastTickets = useMemo(
    () => (tickets ?? []).filter(t => pastStatuses.has(t.status)).sort((a, b) =>
      new Date(b.updatedAt ?? b.createdAt).getTime() - new Date(a.updatedAt ?? a.createdAt).getTime()
    ),
    [tickets]
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" onClick={onBack} className="shrink-0 mt-1">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <div className={`p-2.5 rounded-xl border ${meta.bg} shrink-0`}>
              <Icon className={`h-5 w-5 ${meta.color}`} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{deptName}</h1>
              <p className={`text-sm font-mono font-bold ${meta.color}`}>{deptCode}</p>
            </div>
          </div>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1 text-right">
          <span className="text-2xl font-black">{tickets?.length ?? "—"}</span>
          <span className="text-xs text-muted-foreground">total tickets</span>
        </div>
      </div>

      {/* Stats strip */}
      {!isLoading && tickets && tickets.length > 0 && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: "Open",        val: tickets.filter(t => t.status === "open").length,        color: "text-blue-600 dark:text-blue-400" },
            { label: "In Progress", val: tickets.filter(t => t.status === "in_progress").length, color: "text-amber-600 dark:text-amber-400" },
            { label: "Escalated",   val: tickets.filter(t => t.status === "escalated").length,   color: "text-red-600 dark:text-red-400" },
            { label: "Resolved",    val: tickets.filter(t => t.status === "resolved" || t.status === "closed").length, color: "text-green-600 dark:text-green-400" },
          ].map(s => (
            <div key={s.label} className="bg-card border rounded-xl px-3 py-2.5 text-center">
              <p className={`text-xl font-black ${s.color}`}>{s.val}</p>
              <p className="text-[10px] text-muted-foreground font-medium mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)}
        </div>
      ) : tickets?.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed rounded-xl text-muted-foreground">
          <Building2 className="mx-auto h-8 w-8 mb-2 opacity-30" />
          <p className="font-medium text-sm">No tickets for this department yet</p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Live & New */}
          <TicketSection
            title="Live & New"
            icon={<Video className="h-4 w-4 text-red-500" />}
            count={liveTickets.length}
            tickets={liveTickets}
            emptyMsg="No active tickets right now"
            accentClass="bg-red-500"
          />

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-dashed border-border" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-background px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-widest">
                Closed / Resolved
              </span>
            </div>
          </div>

          {/* Past */}
          <TicketSection
            title="Past"
            icon={<CheckCircle2 className="h-4 w-4 text-green-500" />}
            count={pastTickets.length}
            tickets={pastTickets}
            emptyMsg="No resolved or closed tickets yet"
            accentClass="bg-green-500"
          />
        </div>
      )}
    </div>
  );
}

/* ── Main Departments page ───────────────────────────────────────────────── */
export default function Departments() {
  const { data: departments, isLoading } = useListDepartments({
    query: { queryKey: getListDepartmentsQueryKey() }
  });
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<{ code: string; name: string } | null>(null);

  if (selected) {
    return <DepartmentDetail deptCode={selected.code} deptName={selected.name} onBack={() => setSelected(null)} />;
  }

  const filteredDepts = departments?.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.code.toLowerCase().includes(search.toLowerCase()) ||
    d.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            Departments
            {!isLoading && (
              <span className="text-lg font-semibold text-muted-foreground bg-muted px-2.5 py-0.5 rounded-full">
                {filteredDepts?.length ?? 0}
              </span>
            )}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Click a department to view and triage its tickets.
          </p>
        </div>
        <div className="relative w-full md:w-72">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search departments..."
            className="pl-9 h-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          [...Array(6)].map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)
        ) : filteredDepts?.length === 0 ? (
          <div className="col-span-full py-16 text-center border-2 border-dashed rounded-xl bg-card text-muted-foreground">
            <Building2 className="mx-auto h-8 w-8 mb-2 opacity-40" />
            <p className="font-medium text-sm">No departments found</p>
          </div>
        ) : (
          filteredDepts?.map((dept) => {
            const meta = DEPT_META[dept.code] ?? DEPT_META.GENERAL;
            const Icon = meta.icon;
            return (
              <button
                key={dept.code}
                onClick={() => setSelected({ code: dept.code, name: dept.name })}
                className="text-left w-full"
              >
                <Card className="hover:border-primary/40 hover:shadow-md transition-all h-full flex flex-col group overflow-hidden cursor-pointer">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-2.5 rounded-xl border ${meta.bg} shrink-0`}>
                          <Icon className={`h-5 w-5 ${meta.color}`} />
                        </div>
                        <div className="min-w-0">
                          <CardTitle className="text-base leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                            {dept.name}
                          </CardTitle>
                          <CardDescription className="mt-0.5 text-xs">{dept.category}</CardDescription>
                        </div>
                      </div>
                      <div className={`font-mono font-bold text-sm px-2 py-1 rounded-lg border shrink-0 ${meta.bg} ${meta.color}`}>
                        {dept.code}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="mt-auto pt-3 border-t bg-muted/20">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2.5 flex items-center gap-1.5">
                      <Building2 className="h-3 w-3" /> Routing Keywords
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {dept.keywords.slice(0, 8).map(kw => (
                        <Badge key={kw} variant="secondary" className="font-normal text-[11px] bg-background">
                          {kw}
                        </Badge>
                      ))}
                      {dept.keywords.length > 8 && (
                        <Badge variant="secondary" className="font-normal text-[11px] bg-background text-muted-foreground">
                          +{dept.keywords.length - 8} more
                        </Badge>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-end text-[11px] text-primary font-semibold group-hover:gap-1.5 gap-1 transition-all">
                      View tickets <ChevronRight className="h-3 w-3" />
                    </div>
                  </CardContent>
                </Card>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
