import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { callForge } from "./lib/forge";
import { useToast } from "./components/ui/toaster";
import type { ClientRequest, Connection, EngineResult, Evidence, Gap, Person, Project, WorkItem, Workspace, Change } from "./types";

type AiProvider = { id: string; label: string; hosted: boolean; configured: boolean; keyHint: string };
type AiSettings = { provider: string; providers: AiProvider[] };
type Profile = { accountId: string; name: string; email: string; avatarUrl: string };
type Session = Profile & { projects: Project[]; ai: AiSettings; isAdmin: boolean };
type ProjectWork = { workspace: Workspace; canConfigure: boolean; people: Person[]; pursuits: WorkItem[]; packages: WorkItem[]; ideas: WorkItem[]; requests: ClientRequest[]; unavailable: Gap[] };
type Monitor = { changes: Change[]; narrative: string; since: string; unavailable: Gap[] };

const PROJECT_KEY = "peetu-project";

const SUCCESS: Record<string, string> = {
  bid: "The go or no-go is on the work item. Assign an engineer to review it.",
  brief: "The brief is on the work item.",
  diagram: "The diagram is attached to the work item.",
  calculation: "The calculation is on the work item.",
  decide: "The decision is on the work item.",
  issue: "The issue is recorded. Peetu did not send the package.",
  reply: "The draft is an internal note on the request. The client cannot see it.",
  link: "The request is linked to the package.",
};

type Store = {
  status: "loading" | "ready" | "failed";
  failure: string;
  actorId: string;
  profile: Profile | null;
  isAdmin: boolean;
  ai: AiSettings;
  projects: Project[];
  projectKey: string;
  work: ProjectWork | null;
  monitor: Monitor | null;
  pending: string;
  act: (action: string, payload?: Record<string, unknown>) => Promise<boolean>;
  loadProject: (key: string) => Promise<void>;
  saveProvider: (provider: string) => Promise<void>;
  saveProviderKey: (provider: string, apiKey: string) => Promise<void>;
  removeProviderKey: (provider: string) => Promise<void>;
  saveWorkspace: (changes: Partial<Workspace>) => Promise<boolean>;
  readEvidence: (issueKey: string) => Promise<Evidence>;
  readConnections: () => Promise<Connection[]>;
  publishGraph: () => Promise<{ published: number }>;
};

const PeetuContext = createContext<Store | null>(null);

async function ask<T>(name: string, payload: Record<string, unknown>): Promise<T> {
  const response = await callForge<T>(name, payload);
  if (!response?.ok || response.result === undefined) throw new Error(response?.error || "Peetu could not finish that.");
  return response.result;
}

const reason = (error: unknown) => (error instanceof Error ? error.message : "Peetu could not finish that.");

export function PeetuProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Store["status"]>("loading");
  const [failure, setFailure] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [projectKey, setProjectKey] = useState("");
  const [work, setWork] = useState<ProjectWork | null>(null);
  const [monitor, setMonitor] = useState<Monitor | null>(null);
  const [pending, setPending] = useState("");
  const flight = useRef("");
  const { toast } = useToast();

  async function once<T>(key: string, task: () => Promise<T>): Promise<T | undefined> {
    if (flight.current) return undefined;
    flight.current = key;
    setPending(key);
    try {
      return await task();
    } catch (error) {
      toast(reason(error), { persist: true });
      return undefined;
    } finally {
      flight.current = "";
      setPending("");
    }
  }

  async function loadProject(key: string) {
    await once("loadProject", async () => {
      const loaded = await ask<ProjectWork>("loadProject", { projectKey: key });
      setProjectKey(key);
      setWork(loaded);
      setMonitor(null);
      try {
        localStorage.setItem(PROJECT_KEY, key);
      } catch {
        /* The choice lasts for this view. */
      }
    });
  }

  useEffect(() => {
    let cancel = false;
    ask<Session>("session", {})
      .then((found) => {
        if (cancel) return;
        setSession(found);
        setStatus("ready");
        let saved = "";
        try {
          saved = localStorage.getItem(PROJECT_KEY) || "";
        } catch {
          saved = "";
        }
        if (found.projects.some((project) => project.key === saved)) void loadProject(saved);
      })
      .catch((error) => {
        if (cancel) return;
        setFailure(error instanceof Error && error.message !== "bridge" ? error.message : "Open Peetu from the Apps menu in Jira.");
        setStatus("failed");
      });
    return () => {
      cancel = true;
    };
    // The session is read once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyResult(action: string, payload: Record<string, unknown>, result: EngineResult) {
    if (action === "monitor") {
      setMonitor({ changes: result.changes || [], narrative: result.narrative || "", since: result.since || "", unavailable: result.unavailable || [] });
      return;
    }
    setWork((current) => {
      if (!current) return current;
      const write = (list: WorkItem[]) =>
        list.map((entry) => {
          const row = result.rows?.find((candidate) => candidate.key === entry.key);
          if (row) return { ...entry, listed: row.listed, why: row.why, agent: row.agent };
          return entry.key === result.item?.key ? { ...entry, ...result.item } : entry;
        });
      return {
        ...current,
        pursuits: write(current.pursuits),
        packages: write(current.packages),
        requests: (action === "respond" && result.status ? current.requests.filter((request) => request.key !== payload.requestKey) : current.requests).map((request) => {
          if (request.key !== payload.requestKey) return request;
          if (action === "reply") return { ...request, reply: result.reply };
          if (action === "link") return { ...request, linked: true, itemKey: String(payload.issueKey) };
          return request;
        }),
      };
    });
  }

  async function act(action: string, payload: Record<string, unknown> = {}) {
    const id = String(payload.issueKey || payload.requestKey || payload.ideaKey || "");
    const key = [action, payload.decision, id].filter(Boolean).join(":");
    const result = await once(key, async () => {
      const done = await ask<EngineResult>("commit", { projectKey, ...payload, action });
      applyResult(action, payload, done);
      if (action === "screen") {
        const listed = done.rows?.filter((row) => row.listed).length || 0;
        toast(`${listed} shortlisted, ${(done.rows?.length || 0) - listed} passed over.${done.failed?.length ? ` No comment on ${done.failed.join(", ")}.` : ""}`);
      } else if (action === "submit") toast(`Assigned to ${done.item?.engineer?.name}.`);
      else if (action === "promote" || action === "respond") toast(done.comment || "Done.");
      else if (SUCCESS[action]) toast(SUCCESS[action]);
      return true;
    });
    if (result && (action === "promote" || action === "respond")) await loadProject(projectKey);
    return Boolean(result);
  }

  async function saveWorkspace(changes: Partial<Workspace>) {
    const saved = await once("saveWorkspace", () => ask<Workspace>("saveWorkspace", { projectKey, changes }));
    if (!saved) return false;
    await loadProject(projectKey);
    toast("Saved for this project.");
    return true;
  }

  async function applyAi(name: string, payload: Record<string, unknown>, success: string) {
    const ai = await once(name, () => ask<AiSettings>(name, payload));
    if (!ai) return;
    setSession((current) => (current ? { ...current, ai } : current));
    toast(success);
  }

  const value: Store = {
    status,
    failure,
    actorId: session?.accountId || "",
    profile: session,
    isAdmin: Boolean(session?.isAdmin),
    ai: session?.ai || { provider: "atlassian", providers: [] },
    projects: session?.projects || [],
    projectKey,
    work,
    monitor,
    pending,
    act,
    loadProject,
    saveWorkspace,
    saveProvider: (provider) => applyAi("saveProvider", { provider }, "Provider saved."),
    saveProviderKey: (provider, apiKey) => applyAi("setProviderKey", { provider, apiKey }, "Key saved."),
    removeProviderKey: (provider) => applyAi("removeProviderKey", { provider }, "Key removed."),
    readEvidence: (issueKey) => ask<Evidence>("evidence", { issueKey }),
    readConnections: () => ask<Connection[]>("connections", {}),
    publishGraph: () => ask<{ published: number }>("publishGraph", {}),
  };

  return <PeetuContext.Provider value={value}>{children}</PeetuContext.Provider>;
}

export function usePeetu() {
  const store = useContext(PeetuContext);
  if (!store) throw new Error("Peetu is not ready.");
  return store;
}

export function useWork() {
  const { work } = usePeetu();
  if (!work) throw new Error("Choose a project first.");
  return work;
}
