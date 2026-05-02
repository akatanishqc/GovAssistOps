import React from "react";
import { useGetDashboardSummary, useGetDepartmentBreakdown, getGetDashboardSummaryQueryKey, getGetDepartmentBreakdownQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { AlertCircle, CheckCircle2, Clock, ShieldAlert, Ticket, ArrowRight, Mic, Inbox, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { useAuth } from "@/context/auth-context";

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const STATUS_COLORS: Record<string, string> = {
  open: "text-blue-600 bg-blue-50 border-blue-200 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400",
  in_progress: "text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-950 dark:border-amber-800 dark:text-amber-400",
  escalated: "text-red-600 bg-red-50 border-red-200 dark:bg-red-950 dark:border-red-800 dark:text-red-400",
  resolved: "text-green-600 bg-green-50 border-green-200 dark:bg-green-950 dark:border-green-800 dark:text-green-400",
  closed: "text-muted-foreground bg-muted border-border",
};

export default function Dashboard() {
  const { user } = useAuth();
  const operatorName = user?.userType === "operator" ? user.displayName.split(" ")[0] : "Operator";

  const { data: summary, isLoading: isSummaryLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });
  const { data: depts, isLoading: isDeptsLoading } = useGetDepartmentBreakdown({
    query: { queryKey: getGetDepartmentBreakdownQueryKey() }
  });

  const isLoading = isSummaryLoading || isDeptsLoading;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground font-medium">
            {format(new Date(), "EEEE, d MMMM yyyy")}
          </p>
          <h1 className="text-3xl font-bold tracking-tight mt-0.5">
            {getGreeting()}, {operatorName} 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Here's the real-time overview of the citizen complaint queue.
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <Link href="/tickets">
              <Inbox className="h-4 w-4" /> View Queue
            </Link>
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <Link href="/triage">
              <Mic className="h-4 w-4" /> New Triage
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)
        ) : !summary ? null : (
          <>
            <Card className="border-l-4 border-l-primary">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Total Tickets</CardTitle>
                <div className="p-1.5 bg-primary/10 rounded-md">
                  <Ticket className="h-4 w-4 text-primary" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{summary.totalTickets}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-green-600 font-medium">+{summary.todayTickets}</span> today
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-destructive">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Critical Priority</CardTitle>
                <div className="p-1.5 bg-destructive/10 rounded-md">
                  <ShieldAlert className="h-4 w-4 text-destructive" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-destructive">{summary.criticalTickets}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  Avg urgency: <span className="font-medium">{summary.avgUrgencyScore.toFixed(1)}/5</span>
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-amber-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Open & Pending</CardTitle>
                <div className="p-1.5 bg-amber-500/10 rounded-md">
                  <Clock className="h-4 w-4 text-amber-500" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{summary.openTickets + summary.inProgressTickets}</div>
                <p className="text-xs text-muted-foreground mt-1">
                  <span className="text-red-500 font-medium">{summary.escalatedTickets}</span> escalated
                </p>
              </CardContent>
            </Card>

            <Card className="border-l-4 border-l-green-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Resolved</CardTitle>
                <div className="p-1.5 bg-green-500/10 rounded-md">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">{summary.resolvedTickets + summary.closedTickets}</div>
                <p className="text-xs text-muted-foreground mt-1">Successfully processed</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Department breakdown + recent activity */}
      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" /> Department Breakdown
                </CardTitle>
                <CardDescription className="mt-1">Ticket volume and resolution rate by agency.</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-8" />)}
              </div>
            ) : (
              <div className="space-y-4">
                {depts?.filter(d => d.totalTickets > 0).map(dept => {
                  const pct = dept.totalTickets ? (dept.resolvedTickets / dept.totalTickets) * 100 : 0;
                  return (
                    <div key={dept.departmentCode} className="flex items-center gap-3">
                      <span className="w-[72px] font-mono text-xs font-bold bg-primary/10 text-primary px-2 py-1 rounded text-center shrink-0">
                        {dept.departmentCode}
                      </span>
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <div className="flex justify-between items-center text-xs gap-2">
                          <span className="font-medium truncate">{dept.departmentName}</span>
                          <span className="text-muted-foreground shrink-0">{dept.resolvedTickets}/{dept.totalTickets}</span>
                        </div>
                        <div className="w-full bg-secondary rounded-full h-1.5">
                          <div
                            className="bg-primary h-1.5 rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <Badge
                        variant={dept.avgUrgencyScore >= 4 ? "destructive" : "secondary"}
                        className="shrink-0 text-[10px]"
                      >
                        {dept.avgUrgencyScore.toFixed(1)}
                      </Badge>
                    </div>
                  );
                })}
                {depts?.every(d => d.totalTickets === 0) && (
                  <p className="text-muted-foreground text-sm text-center py-6">No tickets yet.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-primary" /> Recent Activity
                </CardTitle>
                <CardDescription className="mt-1">Latest items in the triage queue.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm" className="gap-1 text-xs text-muted-foreground h-7 px-2">
                <Link href="/tickets">All <ArrowRight className="h-3 w-3" /></Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1">
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-16" />)}
              </div>
            ) : !summary?.recentTickets?.length ? (
              <div className="flex flex-col items-center justify-center h-full py-8 text-muted-foreground">
                <Inbox className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-sm">No recent tickets.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {summary.recentTickets.slice(0, 6).map(ticket => (
                  <Link key={ticket.id} href={`/tickets/${ticket.id}`}>
                    <div className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent hover:border-primary/30 cursor-pointer transition-all group">
                      <div className="flex flex-col items-center gap-1.5 pt-0.5 shrink-0">
                        <span className="font-mono text-[10px] font-bold bg-secondary px-1.5 py-0.5 rounded">
                          {ticket.departmentCode}
                        </span>
                        <span className={`w-2 h-2 rounded-full shrink-0 ${
                          ticket.urgencyScore >= 4 ? "bg-destructive" : ticket.urgencyScore >= 3 ? "bg-amber-500" : "bg-blue-500"
                        }`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold leading-tight line-clamp-1 group-hover:text-primary transition-colors">
                          {ticket.aiSummary}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${STATUS_COLORS[ticket.status] ?? STATUS_COLORS.closed}`}>
                            {ticket.status.replace("_", " ")}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {format(new Date(ticket.createdAt), "MMM d, h:mm a")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
