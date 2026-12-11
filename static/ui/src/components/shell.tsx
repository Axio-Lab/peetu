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
