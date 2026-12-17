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

type ForgeHistory = Navigator & {
  action?: HistoryAction;
  location?: Partial<AppLocation>;
  listen: (listener: (location: HistoryUpdate, action?: HistoryAction) => void) => (() => void) | Promise<() => void>;
};

function toLocation(location?: Partial<AppLocation>): AppLocation {
  const raw = location?.pathname || "/";
  const pathname = raw.startsWith("/") ? raw : `/${raw}`;
  return {
    pathname,
    search: location?.search || "",
    hash: location?.hash || "",
    state: location?.state ?? null,
    key: location?.key || "peetu",
  };
}

function readChange(update: HistoryUpdate | undefined, action?: HistoryAction) {
  if (update?.location) return { action: update.action || action || NavigationType.Push, location: toLocation(update.location) };
  return { action: action || NavigationType.Push, location: toLocation(update) };
}

function AppRouter({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState<ForgeHistory | null>(null);
  const [historyState, setHistoryState] = useState<{ action: HistoryAction; location: AppLocation } | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled && !settled) setFallback(true);
    }, 1500);

    (async () => {
      try {
        const { view } = await import("@forge/bridge");
        const created = (await view.createHistory()) as ForgeHistory;
        if (cancelled) return;
        settled = true;
        window.clearTimeout(timer);
        setHistory(created);
        setHistoryState({ action: created.action || NavigationType.Pop, location: toLocation(created.location) });
        const unlisten = await created.listen((location, action) => {
          setHistoryState(readChange(location, action));
        });
        if (typeof unlisten === "function") unsubscribe = unlisten;
      } catch {
        if (!cancelled) {
          settled = true;
          setFallback(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      unsubscribe?.();
    };
  }, []);

  if (history && historyState) {
    return (
      <Router navigator={history} navigationType={historyState.action} location={historyState.location}>
        {children}
      </Router>
    );
  }
  if (fallback) return <HashRouter>{children}</HashRouter>;
  return null;
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<PursuitsPage />} />
        <Route path="pursuits" element={<PursuitsPage />} />
        <Route path="packages" element={<PackagesPage />} />
        <Route path="requests" element={<RequestsPage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <ToastProvider>
      <PeetuProvider>
        <AppRouter>
          <AppRoutes />
        </AppRouter>
      </PeetuProvider>
    </ToastProvider>
  );
}
