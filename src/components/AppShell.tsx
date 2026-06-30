import { Outlet, NavLink, useLocation, useNavigate, Link } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Store,
} from "lucide-react";
import { useAuth } from "../features/auth/AuthProvider";
import { useComparisons } from "../lib/dataService";
import { Button } from "./ui/button";
import { NotificationCenter } from "./NotificationCenter";
import { initials, cn } from "../lib/utils";
import type { Role } from "../types";

const navItems: Array<{ href: string; label: string; icon: typeof LayoutDashboard; roles: Role[] }> = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["employee"] },
  { href: "/admin", label: "Admin", icon: BarChart3, roles: ["admin"] },
  { href: "/comparisons", label: "Compare", icon: Boxes, roles: ["employee", "admin"] },
  { href: "/vendors", label: "Vendors", icon: Store, roles: ["employee", "admin"] },
  { href: "/documents", label: "Documents", icon: FileText, roles: ["employee", "admin"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["employee", "admin"] },
];

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, logout, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);

  const visibleNav = navItems.filter((item) => item.roles.includes(profile?.role ?? "employee"));
  const isActiveNav = (href: string) => location.pathname === href || location.pathname.startsWith(`${href}/`);
  const clearActiveElement = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  return (
    <div className="min-h-dvh bg-background text-on-background md:flex">
      <aside className="hidden w-64 shrink-0 border-r border-outline-variant bg-surface-container-lowest md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <div className="flex h-16 items-center border-b border-outline-variant px-6">
          <button className="text-headline-md font-bold text-primary" onClick={() => navigate("/dashboard")}>
            ProcureTrack
          </button>
        </div>
        {profile?.role === "employee" ? (
          <div className="px-4 py-4">
            <Button className="w-full justify-start gap-2" asChild>
              <Link to="/comparisons/new">
                <Plus className="size-4" />
                New Comparison
              </Link>
            </Button>
          </div>
        ) : null}
        <nav className="flex flex-1 flex-col gap-1 px-3 py-0">
          {visibleNav.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === "/dashboard" || item.href === "/admin"}
              onClick={clearActiveElement}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-secondary transition-colors hover:bg-surface-container-low",
                  isActive && "bg-secondary-container text-primary",
                )
              }
            >
              <item.icon className="size-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-outline-variant p-4">
          <div className="mb-4 flex items-center gap-3">
            <div className="grid size-10 place-items-center overflow-hidden rounded-full bg-primary-container text-sm font-bold text-white">
              {profile?.photoURL ? (
                <img src={profile.photoURL} alt="" className="h-full w-full object-cover" />
              ) : (
                initials(profile?.displayName ?? "PT")
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile?.displayName}</p>
              <p className="text-xs capitalize text-secondary">{profile?.role}</p>
            </div>
          </div>
          <Button variant="secondary" className="w-full" onClick={() => void logout()}>
            <LogOut className="size-4" />
            Logout
          </Button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-outline-variant bg-surface/95 px-4 backdrop-blur sm:h-16 md:px-6">
          <div className="flex min-w-0 items-center">
            <button className="truncate text-xl font-bold text-primary sm:text-headline-md md:hidden" onClick={() => navigate("/dashboard")}>
              ProcureTrack
            </button>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {profile ? <NotificationCenter comparisons={comparisons} profile={profile} /> : null}
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Logout" onClick={() => void logout()}>
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>

        <main className="max-w-full px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-4 md:px-6 md:pb-6 lg:px-8">
          <Outlet />
        </main>

        <nav className="fixed bottom-0 left-0 right-0 z-50 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-start justify-around border-t border-outline-variant bg-surface-container-lowest px-1.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))] pt-1.5 md:hidden">
          {visibleNav.slice(0, 5).map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.href === "/dashboard" || item.href === "/admin"}
              onClick={clearActiveElement}
              className={({ isActive }) =>
                cn(
                  "flex h-12 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center rounded-lg px-1 text-[11px] font-semibold leading-tight text-secondary transition-colors",
                  (isActive || isActiveNav(item.href)) && "bg-secondary-container text-primary",
                )
              }
            >
              <item.icon className="mb-1 size-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
