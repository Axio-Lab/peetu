export type Person = { id: string; name: string };

export type Project = { key: string; name: string; type: string };

export type Workspace = { criteria: Criteria; serviceProject: string; discoveryProject: string; spaceKey: string; spaceId: string };

export type Gap = { product: string; reason: string };

export type Conflict = { input: string; used: number; written: number; page: string };

export type Evidence = {
  pages: { id: string; title: string; url: string }[];
  requests: { key: string; summary: string; status: string; linked: boolean }[];
  ideas: { key: string; summary: string }[];
  systems: { id: string; key: string; name: string; type: string; details: { name: string; value: string }[]; url: string }[];
  graph: GraphContext | null;
  unavailable: Gap[];
  conflicts: Conflict[];
};

export type GraphContext = {
  linked: { key: string; summary: string; status: string; type: string; url: string }[];
  goals: { key: string; name: string; url: string }[];
  people: { accountId: string; name: string; pages: string[]; owns: string[] }[];
  errors: string[];
};

export type ClientRequest = { key: string; summary: string; description: string; status: string; priority: string; created: string; itemKey: string; client: string; linked: boolean; reply?: string };

export type Connection = { id: string; ok: boolean; detail: string; options?: { key: string; name: string }[] };

export type Criteria = {
  sectors: string[];
  regions: string[];
  minValue: number;
  maxValue: number;
};

export type Check = { item: string; met: boolean; detail: string };

export type DraftPart = {
  kind: string;
  text: string;
  diagram?: { svg: string; inputs: string[]; kind: string };
  calculation?: { steps: string[]; result: number; unit: string; methodName: string; inputs: Record<string, number> };
  conflicts?: Conflict[];
  bid?: { decision: string; reason: string; checks: Check[] };
  brief?: { status: string; openItems: string[]; raise: string[]; pages: string[] };
};

export type WorkItem = {
  id: string;
  key: string;
  kind: string;
  client: string;
  scope: string;
  sector?: string;
  region?: string;
  value?: number;
  currency?: string;
  deadline?: string;
  classified?: boolean;
  requirements?: { item: string; met: boolean; detail?: string }[];
  summary?: string;
  status: string;
  draft: { kind: string; text: string } | null;
  drafts?: Record<string, DraftPart>;
  engineer?: { id: string; name: string } | null;
  method?: string;
  inputs?: Record<string, number>;
  components?: string[];
  diagramKind?: string;
  listed?: boolean;
  why?: string;
  agent?: string;
  systems?: string[];
  linked?: { key: string; summary: string; status: string; done: boolean }[];
  pursuit?: string;
  transmittal?: { title: string; url: string };
};

export type Change = { kind: string; text: string; at: string; account: string; key: string };

export type EngineResult = {
  rows?: WorkItem[];
  item?: WorkItem;
  comment?: string;
  changes?: Change[];
  narrative?: string;
  since?: string;
  unavailable?: Gap[];
  failed?: string[];
  reply?: string;
  status?: string;
  requestKey?: string;
  key?: string;
  linkError?: string;
  bid?: { decision: string; reason: string };
  calculation?: { result: number; unit: string };
};
