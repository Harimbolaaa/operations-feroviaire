import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, Menu, TrainFront, UserCircle2, X } from "lucide-react";
import { useAuth } from "../AuthContext";
import ThemeSwitch from "./ThemeSwitch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export default function AppSidebarLayout({ roleLabel, navItems }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const doLogout = () => {
    logout();
    navigate("/");
  };

  const renderLinks = (onNavigate) => (
    <nav className="flex-1 space-y-1 px-3 py-2 overflow-y-auto">
      {navItems.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
              isActive
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )
          }
        >
          <Icon className="size-4 shrink-0" />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );

  const sidebarFooter = (
    <div className="mt-auto border-t border-border p-3 space-y-3">
      <div className="flex items-center gap-2.5 px-2">
        <UserCircle2 className="size-5 text-muted-foreground shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">{user?.nom || user?.username}</div>
          <div className="truncate text-xs text-muted-foreground">{roleLabel}</div>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full justify-center text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20"
        onClick={doLogout}
      >
        <LogOut className="size-4" />
        Déconnexion
      </Button>
    </div>
  );

  return (
    <div className="app-shell flex min-h-screen bg-background text-foreground">
      {/* Barre latérale bureau */}
      <aside className="sidebar hidden lg:flex w-64 shrink-0 flex-col border-r border-border bg-card">
        <div className="flex items-center justify-between gap-2 px-4 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <TrainFront className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold leading-tight tracking-tight truncate">Gare FCE</div>
              <div className="text-[11px] text-muted-foreground truncate">Fianarantsoa</div>
            </div>
          </div>
          <ThemeSwitch compact />
        </div>
        <Separator />
        {renderLinks()}
        {sidebarFooter}
      </aside>

      {/* Contenu principal */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* En-tête mobile */}
        <header className="no-print flex lg:hidden items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Ouvrir le menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
            <div className="flex items-center gap-2 min-w-0">
              <TrainFront className="size-4 text-primary shrink-0" />
              <span className="text-sm font-bold truncate">Gare FCE</span>
            </div>
          </div>
          <ThemeSwitch />
        </header>

        {/* Tiroir mobile */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-card border-r border-border shadow-xl">
              <div className="flex items-center justify-between px-4 py-4 border-b border-border">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <TrainFront className="size-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold">Gare FCE</div>
                    <div className="text-[11px] text-muted-foreground">Fianarantsoa</div>
                  </div>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setMobileOpen(false)}>
                  <X className="size-4" />
                </Button>
              </div>
              {renderLinks(() => setMobileOpen(false))}
              {sidebarFooter}
            </div>
          </div>
        )}

        <main className="main flex-1 p-4 md:p-6 lg:p-8 overflow-x-hidden">
          <div className="mx-auto max-w-[1400px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
