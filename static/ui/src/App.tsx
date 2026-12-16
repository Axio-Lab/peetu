import { useEffect, useState, type ReactNode } from "react";
import { HashRouter, NavigationType, Route, Router, Routes, type Navigator } from "react-router-dom";
import { PeetuProvider } from "./store";
import { ToastProvider } from "./components/ui/toaster";
import { Shell } from "./components/shell";
import { PursuitsPage } from "./pages/pursuits";
import { PackagesPage } from "./pages/packages";
import { RequestsPage } from "./pages/requests";
import { ReviewPage } from "./pages/review";
import { SettingsPage } from "./pages/settings";

type HistoryAction = NavigationType;

type AppLocation = {
  pathname: string;
  search: string;
  hash: string;
  state: unknown;
  key: string;
};

type HistoryUpdate = {
  action?: HistoryAction;
  location?: Partial<AppLocation>;
  pathname?: string;
  search?: string;
  hash?: string;
  state?: unknown;
  key?: string;
};
