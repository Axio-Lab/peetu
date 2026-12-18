import { useState } from "react";
import { Badge, Button, Card, Key } from "../components/ui";
import { Pagination, usePage } from "../components/ui/pagination";
import { Table, THead, Td, Th, Tr } from "../components/ui/table";
import { Tabs, TabsContent, TabsList, TabsRoot, TabsTrigger } from "../components/ui/tabs";
import { DraftPartView, PART_LABELS } from "../components/draft-parts";
import { EvidencePanel, OpenLink } from "../components/evidence";
import { usePeetu, useWork } from "../store";
import type { WorkItem } from "../types";

const queues = [
  { value: "in-review", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "returned", label: "Sent back" },
  { value: "issued", label: "Issued" },
];

export function ReviewPage() {
  const work = useWork();
  const [queue, setQueue] = useState("in-review");
  const [selectedId, setSelectedId] = useState("");
  const listed = [...work.pursuits, ...work.packages].filter((item) => item.status === queue);
  const page = usePage(listed, `${queue}-${listed.length}`);
  const selected = listed.find((item) => item.key === selectedId) || listed[0];
  const counts = Object.fromEntries(queues.map((entry) => [entry.value, [...work.pursuits, ...work.packages].filter((item) => item.status === entry.value).length]));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Review</h1>
        <p className="max-w-prose text-sm text-muted-foreground">The assigned engineer approves the draft. Peetu does not approve its own work, and it does not send the package.</p>
      </div>
      <Tabs
        label="Queue"
        value={queue}
        options={queues.map((entry) => ({ value: entry.value, label: entry.label, count: counts[entry.value] || 0 }))}
        onChange={(value) => {
          setQueue(value);
          setSelectedId("");
        }}
      />
      {listed.length === 0 ? (
        <Card className="p-4">
          <p className="text-sm">{queue === "in-review" ? "Nothing is waiting. Write a draft on Pursuits or Packages, assign an engineer, and submit it." : "Nothing in this queue."}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table>
            <THead>
              <tr>
                <Th>Work</Th>
                <Th>Client</Th>
                <Th>Engineer</Th>
              </tr>
            </THead>
            <tbody>
              {page.slice.map((item) => (
                <Tr key={item.key} className={selected?.key === item.key ? "bg-secondary" : "cursor-pointer hover:bg-accent"} onClick={() => setSelectedId(item.key)}>
                  <Td className="font-medium">{item.key}</Td>
                  <Td>{item.client}</Td>
                  <Td>{item.engineer?.name || "Unassigned"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page.page} pages={page.pages} onPage={page.setPage} />
        </div>
      )}
      {selected ? <ReviewDetail key={selected.key} item={selected} /> : null}
    </div>
  );
}

function ReviewDetail({ item }: { item: WorkItem }) {
  const [tab, setTab] = useState("decision");
  const parts = Object.keys(PART_LABELS).filter((kind) => item.drafts?.[kind]?.text);
  return (
    <section className="flex flex-col gap-4" aria-label={`${item.key} review`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="break-words text-xl font-medium">
            <OpenLink url={`/browse/${item.key}`}>
              <Key>{item.key}</Key> {item.client}
            </OpenLink>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{item.scope}</p>
        </div>
        <Badge tone={item.status === "approved" || item.status === "issued" ? "success" : item.status === "returned" ? "danger" : "warning"}>{item.engineer ? item.engineer.name : "Unassigned"}</Badge>
      </div>
      <TabsRoot value={tab} onValueChange={setTab}>
        <TabsList aria-label="Review sections">
          <TabsTrigger value="decision">Decision</TabsTrigger>
          {parts.map((kind) => (
            <TabsTrigger key={kind} value={kind}>
              {PART_LABELS[kind]}
            </TabsTrigger>
          ))}
          {item.status !== "issued" ? <TabsTrigger value="evidence">Evidence</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="decision">
          <Decision item={item} parts={parts} />
        </TabsContent>
        {parts.map((kind) => (
          <TabsContent key={kind} value={kind}>
            <Card className="p-4">
              <DraftPartView part={item.drafts![kind]} />
            </Card>
          </TabsContent>
        ))}
        {item.status !== "issued" ? (
          <TabsContent value="evidence">
            <EvidencePanel issueKey={item.key} />
          </TabsContent>
        ) : null}
      </TabsRoot>
    </section>
  );
}

function listed(parts: string[]) {
  const names = parts.map((kind) => PART_LABELS[kind].toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

function Decision({ item, parts }: { item: WorkItem; parts: string[] }) {
  const store = usePeetu();
  const mine = item.engineer?.id === store.actorId;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="max-w-prose text-sm text-muted-foreground">
        {!parts.length ? "No sections were drafted." : item.status === "in-review" ? `Read the ${listed(parts)} in the tabs above, and check the evidence, before you decide.` : `The ${listed(parts)} are in the tabs above.`}
      </p>
      {item.status === "in-review" && !mine ? <p className="text-sm">Only {item.engineer?.name} can approve this or send it back.</p> : null}
      {item.status === "in-review" && mine ? (
        <div className="flex flex-wrap gap-2">
          <Button loading={store.pending === `decide:approve:${item.key}`} onClick={() => void store.act("decide", { issueKey: item.key, decision: "approve" })}>
            Approve
          </Button>
          <Button variant="secondary" loading={store.pending === `decide:return:${item.key}`} onClick={() => void store.act("decide", { issueKey: item.key, decision: "return" })}>
            Send back
          </Button>
        </div>
      ) : null}
      {item.kind === "package" && item.status === "approved" ? (
        <div>
          <Button loading={store.pending === `issue:${item.key}`} onClick={() => void store.act("issue", { issueKey: item.key })}>
            Record the issue
          </Button>
        </div>
      ) : null}
      {item.kind === "package" && item.status !== "approved" && item.status !== "issued" ? <p className="text-sm text-muted-foreground">The package can be issued only after the engineer approves it.</p> : null}
      {item.status === "issued" ? (
        <p className="text-sm">{item.transmittal ? <OpenLink url={item.transmittal.url}>{item.transmittal.title}</OpenLink> : "Issued by the project team."}</p>
      ) : null}
    </Card>
  );
}
