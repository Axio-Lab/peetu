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
