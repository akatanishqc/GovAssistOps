import React, { useState, useMemo } from "react";
import { useListTickets, getListTicketsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Mic, Keyboard, Search, Inbox, Filter } from "lucide-react";
import { format } from "date-fns";

const STATUS_STYLES: Record<string, string> = {
  open: "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-400",
  in_progress: "text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-400",
  escalated: "text-red-600 bg-red-50 border-red-200 dark:bg-red-950/60 dark:border-red-800 dark:text-red-400",
  resolved: "text-green-600 bg-green-50 border-green-200 dark:bg-green-950/60 dark:border-green-800 dark:text-green-400",
  closed: "text-muted-foreground bg-muted border-border",
};

const URGENCY_STYLES: Record<number, string> = {
  5: "bg-red-500 text-white",
  4: "bg-orange-500 text-white",
  3: "bg-amber-400 text-black",
  2: "bg-blue-500 text-white",
  1: "bg-slate-400 text-white",
};

const URGENCY_BAR: Record<number, string> = {
  5: "bg-red-500", 4: "bg-orange-500", 3: "bg-amber-400", 2: "bg-blue-500", 1: "bg-slate-400",
};

const DEPT_CODES = ["CEA", "NREGA", "PDS", "UIDAI", "PMKISAN", "MoHFW", "MoRD", "IRCTC", "MCA", "GENERAL"];

export default function Tickets() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [urgencyFilter, setUrgencyFilter] = useState<string>("all");
  const [deptFilter, setDeptFilter] = useState<string>("all");

  const queryParams = {
    ...(search ? { search } : {}),
    ...(statusFilter !== "all" ? { status: statusFilter as any } : {}),
    ...(urgencyFilter !== "all" ? { urgency: Number(urgencyFilter) } : {}),
  };

  const { data: tickets, isLoading } = useListTickets(queryParams, {
    query: { queryKey: getListTicketsQueryKey(queryParams) }
  });

  const filteredTickets = useMemo(() => {
    if (!tickets) return [];
    if (deptFilter === "all") return tickets;
    return tickets.filter(t => t.departmentCode === deptFilter);
  }, [tickets, deptFilter]);

  const hasFilters = search || statusFilter !== "all" || urgencyFilter !== "all" || deptFilter !== "all";

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            Ticket Queue
            {!isLoading && (
              <span className="text-lg font-semibold text-muted-foreground bg-muted px-2.5 py-0.5 rounded-full">
                {filteredTickets.length}
              </span>
            )}
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage and triage citizen complaints across all departments.</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-card border rounded-xl p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Filters</span>
          {hasFilters && (
            <button
              className="ml-auto text-xs text-primary underline"
              onClick={() => { setSearch(""); setStatusFilter("all"); setUrgencyFilter("all"); setDeptFilter("all"); }}
            >
              Clear all
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative col-span-1 sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
            <Input
              placeholder="Search complaints..."
              className="pl-9 h-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="escalated">Escalated</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="closed">Closed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={urgencyFilter} onValueChange={setUrgencyFilter}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Urgency" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Urgencies</SelectItem>
              <SelectItem value="5">5 — Critical</SelectItem>
              <SelectItem value="4">4 — High</SelectItem>
              <SelectItem value="3">3 — Medium</SelectItem>
              <SelectItem value="2">2 — Low</SelectItem>
              <SelectItem value="1">1 — Minimal</SelectItem>
            </SelectContent>
          </Select>
          <Select value={deptFilter} onValueChange={setDeptFilter}>
            <SelectTrigger className="h-9">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Departments</SelectItem>
              {DEPT_CODES.map(code => (
                <SelectItem key={code} value={code}>{code}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Ticket list */}
      <div className="space-y-3">
        {isLoading ? (
          [...Array(5)].map((_, i) => <Skeleton key={i} className="h-28 w-full rounded-xl" />)
        ) : filteredTickets.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed rounded-xl bg-card text-muted-foreground">
            <Inbox className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p className="font-medium">No tickets found</p>
            <p className="text-xs mt-1 opacity-70">
              {hasFilters ? "Try adjusting your filters." : "Tickets will appear here once citizens file complaints."}
            </p>
          </div>
        ) : (
          filteredTickets.map((ticket) => (
            <Link key={ticket.id} href={`/tickets/${ticket.id}`}>
              <Card className="p-0 hover:border-primary/40 hover:shadow-md transition-all cursor-pointer overflow-hidden group">
                <div className="flex">
                  {/* Urgency bar */}
                  <div className={`w-1.5 shrink-0 ${URGENCY_BAR[ticket.urgencyScore] ?? "bg-muted"}`} />
                  <div className="flex-1 p-4">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="font-mono text-xs font-bold bg-primary/10 text-primary px-2 py-0.5 rounded">
                        {ticket.departmentCode}
                      </span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${STATUS_STYLES[ticket.status] ?? STATUS_STYLES.closed}`}>
                        {ticket.status.replace("_", " ").toUpperCase()}
                      </span>
                      <Badge className={`${URGENCY_STYLES[ticket.urgencyScore] ?? URGENCY_STYLES[1]} text-[11px] font-bold`}>
                        U{ticket.urgencyScore}
                      </Badge>
                      <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
                        {ticket.inputMethod === "voice" ? (
                          <Mic className="h-3 w-3" />
                        ) : (
                          <Keyboard className="h-3 w-3" />
                        )}
                        {format(new Date(ticket.createdAt), "d MMM, h:mm a")}
                      </span>
                    </div>

                    <h3 className="font-semibold text-base leading-snug group-hover:text-primary transition-colors line-clamp-1">
                      {ticket.aiSummary}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 italic">
                      "{ticket.citizenQuery}"
                    </p>

                    {ticket.tags && ticket.tags.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap mt-2.5">
                        {ticket.tags.map(tag => (
                          <span
                            key={tag}
                            className="text-[10px] uppercase tracking-wider bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
