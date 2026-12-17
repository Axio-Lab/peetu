import { useEffect, useState } from "react";
import { money } from "@engine";
import { Badge, Button, Card, controlClass, Field, Key } from "../components/ui";
import { Pagination, usePage } from "../components/ui/pagination";
import { Table, THead, Td, Th, Tr } from "../components/ui/table";
import { MultiTabs } from "../components/ui/tabs";
import { Output } from "../components/draft-parts";
import { EvidencePanel, OpenLink } from "../components/evidence";
import { ReviewForm } from "../components/review-form";
import { usePeetu, useWork } from "../store";
import type { WorkItem } from "../types";

const sectorOptions = [
  { value: "airport", label: "Airport" },
  { value: "railway", label: "Railway" },
  { value: "energy", label: "Energy" },
];
const regionOptions = [
  { value: "EU", label: "EU" },
  { value: "UK", label: "UK" },
  { value: "Middle East", label: "Middle East" },
];

function statusTone(item: WorkItem): "neutral" | "success" | "warning" | "danger" {
  if (item.status === "in-review") return "warning";
  if (item.status === "approved" || item.status === "issued") return "success";
  if (item.status === "returned") return "danger";
  if (item.listed === true) return "success";
  return "neutral";
}

function statusLabel(item: WorkItem) {
  if (item.status === "in-review") return "In review";
  if (item.status === "approved") return "Approved";
  if (item.status === "returned") return "Sent back";
  if (item.listed === true) return "Shortlisted";
  if (item.listed === false) return "Passed over";
  return "Not screened";
}

export function PursuitsPage() {
  const store = usePeetu();
  const work = useWork();
  const [selectedKey, setSelectedKey] = useState("");
  const [criteria, setCriteria] = useState(work.workspace.criteria);
  const [since, setSince] = useState(() => new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10));
  useEffect(() => setCriteria(work.workspace.criteria), [work.workspace.criteria]);
  const changed = JSON.stringify(criteria) !== JSON.stringify(work.workspace.criteria);
  const selected = work.pursuits.find((item) => item.key === selectedKey) || work.pursuits[0];
  const checks = selected?.drafts?.bid?.bid?.checks;
  const page = usePage(work.pursuits, `${store.projectKey}-${work.pursuits.length}`);
  const changes = usePage(store.monitor?.changes || [], `${store.monitor?.since}-${store.monitor?.changes.length || 0}`);

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Pursuits</h1>
        <p className="max-w-prose text-sm text-muted-foreground">Shortlist the opportunities that match the firm, then write a go or no-go.</p>
      </div>
      <Card className="flex flex-col gap-4 p-4">
        <MultiTabs label="Sectors" values={criteria.sectors} options={sectorOptions} onToggle={(value) => setCriteria({ ...criteria, sectors: toggle(criteria.sectors, value) })} />
        <MultiTabs label="Regions" values={criteria.regions} options={regionOptions} onToggle={(value) => setCriteria({ ...criteria, regions: toggle(criteria.regions, value) })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum value">
            <input className={`${controlClass} tabular-nums`} type="text" inputMode="numeric" autoComplete="off" value={criteria.minValue.toLocaleString("en-GB")} onChange={(event) => setCriteria({ ...criteria, minValue: Number(event.target.value.replace(/\D/g, "")) })} />
          </Field>
          <Field label="Maximum value">
            <input className={`${controlClass} tabular-nums`} type="text" inputMode="numeric" autoComplete="off" value={criteria.maxValue.toLocaleString("en-GB")} onChange={(event) => setCriteria({ ...criteria, maxValue: Number(event.target.value.replace(/\D/g, "")) })} />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={changed || !work.pursuits.length} loading={store.pending === "screen"} onClick={() => void store.act("screen")}>
            Run screener
          </Button>
          {changed ? (
            <Button variant="secondary" disabled={!work.canConfigure} loading={store.pending === "saveWorkspace"} onClick={() => void store.saveWorkspace({ criteria })}>
              Save criteria
            </Button>
          ) : null}
          {changed ? <p className="text-sm text-muted-foreground">{work.canConfigure ? "Save the criteria before you screen." : "Only a project administrator can change the criteria."}</p> : null}
        </div>
      </Card>
      {work.pursuits.length === 0 ? (
        <Card className="p-4">
          <p className="text-sm">No pursuits in this project. Label a work item peetu and put Client, Scope, Sector, Region, Value, and Deadline lines in its description.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table>
            <THead>
              <tr>
                <Th>Client</Th>
                <Th>Scope</Th>
                <Th>Value</Th>
                <Th>Deadline</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {page.slice.map((item) => (
                <Tr key={item.key} className={selected?.key === item.key ? "bg-secondary" : "cursor-pointer hover:bg-accent"} onClick={() => setSelectedKey(item.key)}>
                  <Td className="font-medium">{item.client}</Td>
                  <Td className="whitespace-normal">{item.scope}</Td>
                  <Td className="tabular-nums">{money(item.value || 0, item.currency)}</Td>
                  <Td className="tabular-nums">{item.deadline}</Td>
                  <Td>
                    <Badge tone={statusTone(item)}>{statusLabel(item)}</Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page.page} pages={page.pages} onPage={page.setPage} />
        </div>
      )}
      {selected ? (
        <Card className="flex flex-col gap-4 p-4">
          <div>
            <h2 className="break-words text-lg font-medium">
              <OpenLink url={`/browse/${selected.key}`}>
                <Key>{selected.key}</Key> {selected.client}
              </OpenLink>
            </h2>
            <p className="mt-1 text-sm">{selected.scope}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="capitalize">{selected.sector}</span> work in {selected.region}, worth <span className="tabular-nums">{money(selected.value || 0, selected.currency)}</span>, due <span className="tabular-nums">{selected.deadline}</span>.
            </p>
          </div>
          {selected.agent || selected.why ? <Output text={selected.agent || selected.why || ""} /> : <p className="text-sm text-muted-foreground">Not screened yet.</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={selected.status === "in-review"} loading={store.pending === `bid:${selected.key}`} onClick={() => void store.act("bid", { issueKey: selected.key })}>
              Write go or no-go
            </Button>
          </div>
          {checks ? (
            <Table>
              <THead>
                <tr>
                  <Th>Check</Th>
                  <Th>Result</Th>
                </tr>
              </THead>
              <tbody>
                {checks.map((check) => (
                  <Tr key={check.item}>
                    <Td>{check.item}</Td>
                    <Td>
                      <Badge tone={check.met ? "success" : "danger"}>{check.met ? "Met" : "Not met"}</Badge>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          ) : null}
          {selected.draft?.text ? <Output text={selected.draft.text} /> : null}
          <ReviewForm key={selected.key} item={selected} />
        </Card>
      ) : null}
      {selected ? <EvidencePanel issueKey={selected.key} /> : null}
      <Ideas />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Accounts</h2>
        <p className="max-w-prose text-sm text-muted-foreground">New tenders, moved deadlines, status changes, client requests, and updated pages.</p>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Changes since">
            <input className={controlClass} type="date" value={since} onChange={(event) => setSince(event.target.value)} />
          </Field>
          <Button variant="secondary" disabled={!since} loading={store.pending === "monitor"} onClick={() => void store.act("monitor", { since })}>
            Check accounts
          </Button>
        </div>
        {store.monitor ? <p className="max-w-prose whitespace-pre-line text-sm">{store.monitor.narrative}</p> : null}
        {store.monitor?.unavailable.map((gap) => (
          <p key={gap.product} className="text-sm text-destructive">
            {gap.product} was not read. {gap.reason}
          </p>
        ))}
        {store.monitor && store.monitor.changes.length > 0 ? (
          <div className="flex flex-col gap-3">
            <Table>
              <THead>
                <tr>
                  <Th>When</Th>
                  <Th>Account</Th>
                  <Th>Change</Th>
                </tr>
              </THead>
              <tbody>
                {changes.slice.map((change) => (
                  <Tr key={`${change.at}-${change.text}`}>
                    <Td className="tabular-nums">{change.at.slice(0, 10)}</Td>
                    <Td>{change.account}</Td>
                    <Td className="whitespace-normal">
                      <span className={change.kind === "deadline" ? "rev" : undefined}>{change.text}</span>
                      <span className="block text-xs capitalize text-muted-foreground">{change.kind}</span>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={changes.page} pages={changes.pages} onPage={changes.setPage} />
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Ideas() {
  const store = usePeetu();
  const { ideas, workspace } = useWork();
  const page = usePage(ideas, `${workspace.discoveryProject}-${ideas.length}`);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">Early opportunities</h2>
      <p className="max-w-prose text-sm text-muted-foreground">Ideas from Jira Product Discovery that name a client, checked against the firm's criteria.</p>
      {ideas.length === 0 ? (
        <p className="text-sm">{workspace.discoveryProject ? `No open idea in ${workspace.discoveryProject} has a Client line.` : "Choose the discovery project in Settings."}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <Table>
            <THead>
              <tr>
                <Th>Idea</Th>
                <Th>Value</Th>
                <Th>Fit</Th>
                <Th>Pursuit</Th>
              </tr>
            </THead>
            <tbody>
              {page.slice.map((idea) => (
                <Tr key={idea.key}>
                  <Td className="whitespace-normal">
                    <OpenLink url={`/browse/${idea.key}`}>
                      {idea.key} {idea.summary}
                    </OpenLink>
                  </Td>
                  <Td className="tabular-nums">{money(idea.value || 0, idea.currency)}</Td>
                  <Td className="whitespace-normal">
                    {idea.listed ? "Matches. " : "Does not match. "}
                    <span className="text-muted-foreground">{idea.why}</span>
                  </Td>
                  <Td>
                    {idea.pursuit ? (
                      <OpenLink url={`/browse/${idea.pursuit}`}>{idea.pursuit}</OpenLink>
                    ) : (
                      <Button variant="secondary" disabled={!idea.listed} loading={store.pending === `promote:${idea.key}`} onClick={() => void store.act("promote", { ideaKey: idea.key })}>
                        Create pursuit
                      </Button>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page.page} pages={page.pages} onPage={page.setPage} />
        </div>
      )}
    </section>
  );
}
