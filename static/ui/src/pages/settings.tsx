import { useEffect, useState } from "react";
import { Badge, Button, Card, controlClass, Field } from "../components/ui";
import { Dropdown } from "../components/ui/dropdown";
import { ProviderIcon } from "../components/ui/provider-icon";
import { Spinner } from "../components/ui/spinner";
import { usePeetu } from "../store";
import type { Connection, Workspace } from "../types";

export function SettingsPage() {
  const store = usePeetu();
  const [apiKey, setApiKey] = useState("");
  const active = store.ai.providers.find((provider) => provider.id === store.ai.provider) || store.ai.providers[0];
  const profile = store.profile;

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">The products Peetu reads, your profile, and the model that writes the drafts.</p>
      </div>
      <Connections />
      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-medium">Profile</h2>
        {profile ? (
          <div className="flex items-center gap-4">
            {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-12 w-12 rounded-full" /> : null}
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <p className="font-medium">{profile.name}</p>
              {profile.email ? <p className="break-all text-muted-foreground">{profile.email}</p> : null}
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Profile is available when Peetu is open in Jira.</p>
        )}
      </Card>
      <Card className="flex flex-col gap-4 p-4">
        <h2 className="text-lg font-medium">AI</h2>
        <p className="text-sm text-muted-foreground">Atlassian AI is included and needs no key. A key for another provider is stored as an encrypted secret on this site.</p>
        <Dropdown
          label="Provider"
          value={store.ai.provider}
          options={store.ai.providers.map((provider) => ({
            value: provider.id,
            label: provider.hosted ? `${provider.label}, included` : provider.configured ? `${provider.label}, key saved` : provider.label,
            icon: <ProviderIcon id={provider.id} />,
          }))}
          loading={store.pending === "saveProvider"}
          disabled={!store.isAdmin}
          hint={store.isAdmin ? undefined : "Only a Jira administrator can change the provider."}
          onChange={(provider) => void store.saveProvider(provider)}
        />
        {!store.isAdmin && !active?.hosted ? null : active?.hosted ? (
          <p className="text-sm">Included. No key.</p>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void store.saveProviderKey(active?.id || "gemini", apiKey).then(() => setApiKey(""));
            }}
          >
            <Field label={active?.configured ? `Replace ${active.label} key` : `${active?.label || "Provider"} key`} hint={active?.keyHint ? `Saved key ends in ${active.keyHint}.` : "Paste the full key. Peetu stores it encrypted."}>
              <input id="provider-key" className={controlClass} type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!apiKey.trim()} loading={store.pending === "setProviderKey"}>
                Save key
              </Button>
              {active?.configured ? (
                <Button variant="secondary" loading={store.pending === "removeProviderKey"} onClick={() => void store.removeProviderKey(active.id)}>
                  Remove key
                </Button>
              ) : null}
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}

const PRODUCTS = [
  { id: "jira", name: "Jira", use: "Pursuits, packages, and reviews." },
  { id: "confluence", name: "Confluence", use: "Specifications to read, and the transmittal when a package is issued.", field: "spaceKey" },
  { id: "service", name: "Jira Service Management", use: "Client requests to answer. A linked request holds its package.", field: "serviceProject" },
  { id: "discovery", name: "Jira Product Discovery", use: "Early opportunities to turn into pursuits.", field: "discoveryProject" },
  { id: "assets", name: "Assets", use: "The client equipment named on a Systems line in a package." },
  {
    id: "graph",
    name: "Teamwork Graph",
    use: "Reads who wrote each source page and what else is linked to a package. Publishes each drafted package, with its status and approving engineer, so Rovo Search and Chat can answer from it.",
  },
] as const;

function Connections() {
  const store = usePeetu();
  const [found, setFound] = useState<Connection[] | null>(null);
  const [error, setError] = useState("");
  const { readConnections } = store;

  useEffect(() => {
    let cancel = false;
    readConnections()
      .then((list) => !cancel && setFound(list))
      .catch((failure: Error) => !cancel && setError(failure.message));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card className="flex flex-col gap-4 p-4">
      <h2 className="text-lg font-medium">Products</h2>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {!found && !error ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner /> Checking each product.
        </p>
      ) : null}
      {found && !store.work ? <p className="text-sm text-muted-foreground">Choose a project to connect a space, a service project, and a discovery project to it.</p> : null}
      {found
        ? PRODUCTS.map((product) => {
            const state = found.find((entry) => entry.id === product.id);
            const field = "field" in product ? product.field : undefined;
            return (
              <div key={product.id} className="flex flex-col gap-2 rounded-md bg-secondary p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-medium">{product.name}</h3>
                  <Badge tone={state?.ok ? "success" : "warning"}>{state?.ok ? "Connected" : "Not available"}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{product.use}</p>
                <p className="text-sm">{state?.detail}</p>
                {product.id === "graph" && store.isAdmin && state?.ok ? <PublishGraph onDone={setFound} /> : null}
                {field && store.work && state?.ok ? (
                  <Dropdown
                    label={`Used by ${store.projectKey}`}
                    value={store.work.workspace[field]}
                    disabled={!store.work.canConfigure}
                    loading={store.pending === "saveWorkspace"}
                    hint={store.work.canConfigure ? undefined : "Only a project administrator can change this."}
                    options={[{ value: "", label: "None" }, ...(state.options || []).map((option) => ({ value: option.key, label: `${option.name} (${option.key})` }))]}
                    onChange={(value) => void store.saveWorkspace({ [field]: value } as Partial<Workspace>)}
                  />
                ) : null}
              </div>
            );
          })
        : null}
    </Card>
  );
}

function PublishGraph({ onDone }: { onDone: (list: Connection[]) => void }) {
  const store = usePeetu();
  const [state, setState] = useState<{ busy: boolean; note: string }>({ busy: false, note: "" });
  const publish = async () => {
    setState({ busy: true, note: "" });
    try {
      const { published } = await store.publishGraph();
      onDone(await store.readConnections());
      setState({ busy: false, note: published ? `${published} records sent to Teamwork Graph.` : "Nothing new to send. Connect Peetu in Atlassian Administration first if the count is zero." });
    } catch (error) {
      setState({ busy: false, note: error instanceof Error ? error.message : "Teamwork Graph did not answer." });
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" disabled={state.busy} onClick={() => void publish()}>
        {state.busy ? <Spinner /> : null}
        {state.busy ? "Publishing" : "Publish packages now"}
      </Button>
      {state.note ? <p className="text-sm text-muted-foreground" role="status">{state.note}</p> : null}
    </div>
  );
}
