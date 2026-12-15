import { useEffect, useState, type ReactNode } from "react";
import { openUrl } from "../lib/forge";
import { usePeetu, useWork } from "../store";
import type { Evidence } from "../types";
import { Button, Card, Key } from "./ui";
import { Spinner } from "./ui/spinner";

export function OpenLink({ url, children }: { url: string; children: ReactNode }) {
  return (
    <button type="button" className="break-words text-left underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => void openUrl(url)}>
      {children}
    </button>
  );
}

function Group({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h3 className="text-sm font-medium">{title}</h3>
      {children.length ? <ul className="flex flex-col gap-1 text-sm">{children}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

export function EvidencePanel({ issueKey }: { issueKey: string }) {
  const { readEvidence } = usePeetu();
  const { workspace } = useWork();
  const [found, setFound] = useState<{ key: string; evidence?: Evidence; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancel = false;
    setFound(null);
    readEvidence(issueKey)
      .then((evidence) => !cancel && setFound({ key: issueKey, evidence }))
      .catch((error: Error) => !cancel && setFound({ key: issueKey, error: error.message }));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueKey, attempt, workspace]);

  const evidence = found?.evidence;
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">What Peetu reads</h2>
        <Button variant="secondary" disabled={!found} onClick={() => setAttempt((current) => current + 1)}>
          Read again
        </Button>
      </div>
      {!found ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner /> Reading the connected products.
        </p>
      ) : null}
      {found?.error ? <p className="text-sm text-destructive">{found.error}</p> : null}
      {evidence?.conflicts.length ? (
        <div className="rounded-md bg-secondary p-4 text-sm" role="alert">
          <p className="font-medium">Inputs that differ from the pages</p>
          <ul className="mt-1 flex flex-col gap-1">
            {evidence.conflicts.map((row) => (
              <li key={`${row.input}-${row.page}`}>
                {row.input} is <span className="rev font-mono">{String(row.used)}</span> on the work item and <span className="font-mono">{String(row.written)}</span> in {row.page}.
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {evidence ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Group title="Confluence" empty={workspace.spaceKey ? "No page names this client." : "Choose a space in Settings."}>
            {evidence.pages.map((page) => (
              <li key={page.id}>
                <OpenLink url={page.url}>{page.title}</OpenLink>
              </li>
            ))}
          </Group>
          <Group title="Client requests" empty={workspace.serviceProject ? "No open request names this client." : "Choose a service project in Settings."}>
            {evidence.requests.map((request) => (
              <li key={request.key}>
                <OpenLink url={`/browse/${request.key}`}>
                  <Key>{request.key}</Key> {request.summary}
                </OpenLink>
                {request.linked ? <span className="block text-xs text-muted-foreground">Linked to this package. It must be closed before the issue.</span> : null}
              </li>
            ))}
          </Group>
          <Group title="Discovery ideas" empty={workspace.discoveryProject ? "No open idea names this client." : "Choose a discovery project in Settings."}>
            {evidence.ideas.map((idea) => (
              <li key={idea.key}>
                <OpenLink url={`/browse/${idea.key}`}>
                  <Key>{idea.key}</Key> {idea.summary}
                </OpenLink>
              </li>
            ))}
          </Group>
          <Group title="Client assets" empty={evidence.unavailable.some((gap) => gap.product === "Assets") ? "Not read." : "Name the client's equipment on a Systems line in the work item."}>
            {evidence.systems.map((system) => (
              <li key={system.id}>
                <OpenLink url={system.url}>
                  {system.key ? <Key>{system.key}</Key> : null} {system.name}
                </OpenLink>
                {system.details.length ? <span className="block text-xs text-muted-foreground">{system.details.map((detail) => `${detail.name}: ${detail.value.replace(/\.$/, "")}.`).join(" ")}</span> : null}
              </li>
            ))}
          </Group>
        </div>
      ) : null}
      {evidence?.graph ? <GraphPanel graph={evidence.graph} /> : null}
      {evidence?.unavailable.map((gap) => (
        <p key={gap.product} className="text-sm text-destructive">
          {gap.product} was not read. {gap.reason}
        </p>
      ))}
    </Card>
  );
}

// Teamwork Graph answers what the work item itself does not say: who wrote the sources, and what else is tied to it.
function GraphPanel({ graph }: { graph: NonNullable<Evidence["graph"]> }) {
  return (
    <section className="flex flex-col gap-3 rounded-md bg-secondary p-4" aria-labelledby="graph-heading">
      <div>
        <h3 id="graph-heading" className="text-sm font-medium">
          From Teamwork Graph
        </h3>
        <p className="text-xs text-muted-foreground">Only what you can already see in Jira and Confluence.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Group title="Who to ask about the sources" empty="The graph names no owner or contributor for these pages.">
          {graph.people.map((person) => (
            <li key={person.accountId}>
              <span className="font-medium">{person.name}</span>
              <span className="block text-xs text-muted-foreground">
                {person.owns.length ? "Owns" : "Worked on"} {person.pages.join(" and ")}
              </span>
            </li>
          ))}
        </Group>
        <Group title="Linked work and goals" empty="Nothing else is linked to this work item.">
          {[
            ...graph.linked.map((entry) => (
              <li key={entry.key}>
                <OpenLink url={entry.url || `/browse/${entry.key}`}>
                  <Key>{entry.key}</Key> {entry.summary}
                </OpenLink>
                <span className="block text-xs text-muted-foreground">{[entry.type, entry.status].filter(Boolean).join(", ")}</span>
              </li>
            )),
            ...graph.goals.map((goal) => (
              <li key={goal.key || goal.name}>
                <span className="text-muted-foreground">Goal: </span>
                {goal.url ? <OpenLink url={goal.url}>{goal.name}</OpenLink> : goal.name}
              </li>
            )),
          ]}
        </Group>
      </div>
      {graph.errors.map((error) => (
        <p key={error} className="text-xs text-muted-foreground">
          The graph left part out: {error}
        </p>
      ))}
    </section>
  );
}
