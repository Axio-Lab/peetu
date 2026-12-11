import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { CheckCheck, Compass, Layers, MessageSquare, LogOut, PanelLeftClose, PanelLeftOpen, Settings } from "lucide-react";
import { usePeetu } from "../store";
import { signOut } from "../lib/forge";
import { useToast } from "./ui/toaster";
import { Dropdown } from "./ui/dropdown";
import { PeetuMark } from "./ui/mark";
import { Spinner } from "./ui/spinner";
import { cn } from "../lib/utils";

const SIDEBAR_KEY = "peetu-sidebar";

function readCollapsed() {
  try {
    const saved = localStorage.getItem(SIDEBAR_KEY);
    if (saved === "collapsed") return true;
    if (saved === "open") return false;
  } catch {
    /* The preview can run without storage. */
  }
  return window.matchMedia("(max-width: 767px)").matches;
}

const links = [
  { to: "/", label: "Pursuits", icon: Compass, end: true },
  { to: "/packages", label: "Packages", icon: Layers, end: false },
  { to: "/requests", label: "Requests", icon: MessageSquare, end: false },
  { to: "/review", label: "Review", icon: CheckCheck, end: false },
];

export function Shell() {
  const store = usePeetu();
  const { toast } = useToast();
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [pathname, store.projectKey]);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const waiting = [...(store.work?.pursuits || []), ...(store.work?.packages || [])].filter((item) => item.status === "in-review").length;

  function toggleSidebar() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "open");
      } catch {
        /* Keep the choice for this view even if storage is blocked. */
      }
      return next;
    });
  }

  async function leave() {
    try {
      if (!("__bridge" in window)) throw new Error("bridge");
      await signOut();
    } catch {
      toast("Sign out opens Atlassian from the installed app.");
    }
  }

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden">
      {collapsed ? null : (
        <button type="button" className="absolute inset-0 z-30 bg-foreground/20 md:hidden" aria-label="Collapse sidebar" onClick={toggleSidebar} />
      )}
      <aside
        className={cn(
          "flex h-full shrink-0 flex-col gap-4 bg-secondary py-4",
          collapsed ? "w-16 px-2" : "absolute inset-y-0 left-0 z-40 w-64 px-3 md:static",
        )}
      >
        <div className={cn("flex gap-3", collapsed ? "flex-col items-center" : "items-start justify-between")}>
          <div className={cn("flex min-w-0 items-center", collapsed ? "justify-center" : "gap-3")}>
            <PeetuMark className="h-10 w-10 shrink-0" />
            {collapsed ? null : <p className="text-lg font-medium">Peetu</p>}
          </div>
          <button
            type="button"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {collapsed ? null : <p className="text-xs text-muted-foreground">AI workspace for engineering consultancies.</p>}
        <nav className="flex flex-1 flex-col gap-1" aria-label="Peetu">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              title={link.label}
              className={({ isActive }) =>
                cn(
                  "relative inline-flex h-11 items-center gap-2 rounded-md text-sm",
                  collapsed ? "justify-center px-0" : "justify-between px-3",
                  isActive ? "bg-card font-medium text-foreground" : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                )
              }
            >
              <span className="inline-flex items-center gap-2">
                <link.icon className="h-4 w-4 shrink-0" aria-hidden />
                <span className={collapsed ? "sr-only" : undefined}>{link.label}</span>
              </span>
              {link.to === "/review" && waiting > 0 ? (
                collapsed ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-warning" aria-label={`${waiting} waiting`} /> : <span className="rounded-md bg-warning px-1.5 text-xs tabular-nums text-card" aria-label={`${waiting} waiting for review`}>{waiting}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1">
          <NavLink
            to="/settings"
            title="Settings"
            className={({ isActive }) =>
              cn(
                "inline-flex h-11 items-center gap-2 rounded-md text-sm",
                collapsed ? "justify-center px-0" : "px-3",
                isActive ? "bg-card font-medium text-foreground" : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
              )
            }
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden />
            <span className={collapsed ? "sr-only" : undefined}>Settings</span>
          </NavLink>
          <button
            type="button"
            title="Sign out"
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-md text-sm text-destructive hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed ? "justify-center px-0" : "px-3",
            )}
            onClick={() => void leave()}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden />
            <span className={collapsed ? "sr-only" : undefined}>Sign out</span>
          </button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <main ref={main} className="min-w-0 flex-1 overflow-auto px-4 pb-16 pt-4 sm:px-8">
          <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-8">
            <header className="flex flex-col gap-3">
              <Dropdown
                className="w-full max-w-sm"
                label="Project"
                value={store.projectKey}
                loading={store.status === "loading" || store.pending === "loadProject"}
                placeholder="Choose a project"
                options={store.projects.filter((project) => project.type === "software" || project.type === "business").map((project) => ({ value: project.key, label: `${project.name} (${project.key})` }))}
                onChange={(key) => {
                  if (key) void store.loadProject(key);
                }}
              />
              {store.work?.unavailable.map((gap) => (
                <p key={gap.product} className="text-sm text-destructive">
                  {gap.product} was not read. {gap.reason}
                </p>
              ))}
            </header>
            {store.status === "loading" ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Spinner /> Opening Peetu.
              </p>
            ) : store.status === "failed" ? (
              <p className="text-sm text-destructive">{store.failure}</p>
            ) : store.work || pathname === "/settings" ? (
              <Outlet />
            ) : (
              <p className="text-sm">{store.pending === "loadProject" ? "Reading the project." : "Choose a project to read its work labelled peetu."}</p>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
