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
