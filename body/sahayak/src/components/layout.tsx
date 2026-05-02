import React from "react";
import { Link, useLocation } from "wouter";
import { LayoutDashboard, Ticket, Mic, Building2, MessageSquare, ExternalLink, Sun, Moon, LogOut, ChevronDown } from "lucide-react";
import { Sidebar, SidebarContent, SidebarHeader, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarProvider, SidebarRail, SidebarTrigger, SidebarSeparator } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useAuth, LANGUAGES } from "@/context/auth-context";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, language, setLanguage, theme, setTheme, logout } = useAuth();

  const operatorNav = [
    { label: "Dashboard", href: "/", icon: LayoutDashboard },
    { label: "Ticket Queue", href: "/tickets", icon: Ticket },
    { label: "Triage Intake", href: "/triage", icon: Mic },
    { label: "Departments", href: "/departments", icon: Building2 },
  ];

  const currentLang = LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0];

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <Sidebar className="border-r">
          <SidebarHeader className="p-4 flex items-center justify-between border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
            <div className="flex items-center gap-2">
              <div className="bg-primary text-primary-foreground p-1 rounded">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <span className="font-bold tracking-tight text-lg">GovAssistOps</span>
            </div>
          </SidebarHeader>
          <SidebarContent className="bg-sidebar p-2 text-sidebar-foreground">
            <SidebarMenu>
              {operatorNav.map((item) => {
                const isActive = location === item.href || (location.startsWith(item.href) && item.href !== "/");
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive} tooltip={item.label}>
                      <Link href={item.href} className="flex items-center gap-3">
                        <item.icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>

            <SidebarSeparator className="my-3" />

            <div className="px-2 mb-1">
              <p className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-semibold px-2">Citizen Portal</p>
            </div>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Open citizen chat interface">
                  <Link href="/chat" className="flex items-center gap-3">
                    <MessageSquare className="h-4 w-4" />
                    <span>Citizen Chat</span>
                    <ExternalLink className="h-3 w-3 ml-auto opacity-40" />
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>

            {user && (
              <>
                <SidebarSeparator className="my-3" />
                <div className="px-3 py-1">
                  <p className="text-[10px] text-sidebar-foreground/50 mb-0.5 uppercase tracking-wider font-semibold">Signed in as</p>
                  <p className="text-sm text-sidebar-foreground font-medium truncate">
                    {user.userType === "operator" ? user.displayName : user.name}
                  </p>
                  <p className="text-[11px] text-sidebar-foreground/40 capitalize">{user.userType === "operator" ? user.role : "Citizen"}</p>
                </div>
              </>
            )}
          </SidebarContent>
          <SidebarRail />
        </Sidebar>

        <div className="flex-1 flex flex-col min-h-screen max-w-full overflow-hidden">
          <header className="h-14 border-b bg-card flex items-center px-4 shrink-0 shadow-sm z-10 gap-3">
            <SidebarTrigger className="mr-2" />

            <div className="flex-1" />

            {/* Language selector */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs font-medium">
                  {currentLang.native}
                  <ChevronDown className="h-3 w-3 opacity-60" />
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
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {/* Logout */}
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={logout} title="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>

            <div className="flex items-center gap-2 text-sm text-muted-foreground font-mono border-l pl-3 ml-1">
              <span className="w-2 h-2 rounded-full bg-green-500 inline-block" /> System Online
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="max-w-6xl mx-auto w-full">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
