import React, { useEffect, useRef } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";

import Dashboard from "@/pages/dashboard";
import Tickets from "@/pages/tickets";
import TicketDetail from "@/pages/ticket-detail";
import Triage from "@/pages/triage";
import Departments from "@/pages/departments";
import CitizenChat from "@/pages/citizen-chat";
import CitizenDashboard from "@/pages/citizen-dashboard";
import CitizenLiveChat from "@/pages/citizen-live-chat";
import OperatorLiveChat from "@/pages/operator-live-chat";
import Login from "@/pages/login";

const queryClient = new QueryClient();

function OperatorRoutes() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/tickets" component={Tickets} />
        <Route path="/tickets/:id" component={TicketDetail} />
        <Route path="/operator-live-chat/:id" component={OperatorLiveChat} />
        <Route path="/triage" component={Triage} />
        <Route path="/departments" component={Departments} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

// Polls for active live chats and force-redirects citizen to /live-chat/:id
function CitizenLiveChatGuard({ children }: { children: React.ReactNode }) {
  const { authFetch } = useAuth();
  const [location, navigate] = useLocation();
  const { toast } = useToast();
  const notifiedIdRef = useRef<number | null>(null);

  useEffect(() => {
    // Don't poll if already in live chat
    if (location.startsWith("/live-chat/")) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const r = await authFetch("/api/live-chat/my-active");
        if (!r.ok || cancelled) return;
        const data = await r.json();
        if (!data) { notifiedIdRef.current = null; return; }

        // Show notification once per live chat
        if (data.id !== notifiedIdRef.current) {
          notifiedIdRef.current = data.id;
          toast({
            title: "🔴 Live chat ready!",
            description: `${data.operator?.displayName ?? "An operator"} is waiting for you on Ticket #${data.ticketId}`,
            duration: 5000,
          });
        }

        // Force redirect
        navigate(`/live-chat/${data.id}`);
      } catch { /* ignore */ }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [location, authFetch, navigate, toast]);

  return <>{children}</>;
}

function CitizenRoutes() {
  return (
    <CitizenLiveChatGuard>
      <Switch>
        <Route path="/dashboard" component={CitizenDashboard} />
        <Route path="/chat" component={CitizenChat} />
        <Route path="/live-chat/:id" component={CitizenLiveChat} />
        <Route>
          <Redirect to="/dashboard" />
        </Route>
      </Switch>
    </CitizenLiveChatGuard>
  );
}

function AppRouter() {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground text-sm animate-pulse">Loading...</div>
      </div>
    );
  }

  if (!user && location !== "/login") {
    return <Redirect to="/login" />;
  }

  return (
    <Switch>
      <Route path="/login" component={Login} />
      {user?.userType === "citizen" && <Route component={CitizenRoutes} />}
      {user?.userType === "operator" && <Route component={OperatorRoutes} />}
      <Route component={Login} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AppRouter />
          </WouterRouter>
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
