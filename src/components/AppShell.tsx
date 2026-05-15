import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useAuth } from "./AuthProvider";
import { useEffect, type ReactNode } from "react";
import { LayoutDashboard, Users, ScrollText, BookOpen, FileText, LogOut, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFiscalYear, FISCAL_YEARS } from "@/lib/fiscal-year";
import { fiscalYearLabel } from "@/lib/finance";

const NAV = [
  { to: "/", label: "Dashboard", subtitle: "ડેશબોર્ડ", icon: LayoutDashboard },
  { to: "/customers", label: "Customers", subtitle: "દેણદાર", icon: Users },
  { to: "/loans", label: "Loans", subtitle: "ધિરાણ", icon: ScrollText },
  { to: "/rokad-mel", label: "Rokad Mel", subtitle: "રોકડ મેળ", icon: BookOpen },
  { to: "/reports", label: "Reports", subtitle: "અહેવાલ", icon: FileText },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const { fy, setFy } = useFiscalYear();

  useEffect(() => {
    if (!loading && !user) nav({ to: "/login" });
  }, [user, loading, nav]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="border-b border-sidebar-border px-6 py-5">
          <div className="font-display text-xl font-bold text-sidebar-primary">Harsiddha</div>
          <div className="text-xs uppercase tracking-widest text-sidebar-foreground/70">
            હરસિદ્ધિ ફાઇનાન્સ
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map((item) => {
            const active =
              item.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(item.to);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors " +
                  (active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground font-medium"
                    : "hover:bg-sidebar-accent text-sidebar-foreground/90")
                }
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1">{item.label}</span>
                <span className="text-[10px] opacity-60">{item.subtitle}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-4 text-xs text-sidebar-foreground/70">
          <div className="truncate">{user.email}</div>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-primary-foreground"
            onClick={async () => {
              await signOut();
              nav({ to: "/login" });
            }}
          >
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b bg-card px-4 py-3 md:px-8">
          <div className="md:hidden">
            <div className="font-display text-lg font-bold text-primary">Harsiddha</div>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Fiscal Year / સંવત
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="tabular-nums">
                  FY {fiscalYearLabel(fy)} <ChevronDown className="ml-1 h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {FISCAL_YEARS.map((y) => (
                  <DropdownMenuItem key={y} onClick={() => setFy(y)}>
                    FY {fiscalYearLabel(y)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 overflow-x-hidden p-4 md:p-8">{children}</main>
        <nav className="grid grid-cols-5 border-t bg-card md:hidden">
          {NAV.map((i) => {
            const Icon = i.icon;
            const active = i.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(i.to);
            return (
              <Link
                key={i.to}
                to={i.to}
                className={
                  "flex flex-col items-center gap-0.5 py-2 text-[10px] " +
                  (active ? "text-primary" : "text-muted-foreground")
                }
              >
                <Icon className="h-4 w-4" /> {i.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
