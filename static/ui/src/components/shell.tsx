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
