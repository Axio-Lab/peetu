import { useState } from "react";
import { Check } from "lucide-react";
import { Badge, Button, Card, Key } from "../components/ui";
import { Pagination, usePage } from "../components/ui/pagination";
import { Table, THead, Td, Th, Tr } from "../components/ui/table";
import { DraftPartView } from "../components/draft-parts";
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from "../components/ui/tabs";
import { EvidencePanel, OpenLink } from "../components/evidence";
import { ReviewForm } from "../components/review-form";
import { usePeetu, useWork } from "../store";
import type { WorkItem } from "../types";

function tone(status: string): "neutral" | "success" | "warning" | "danger" {
  if (status === "in-review") return "warning";
  if (status === "approved" || status === "issued") return "success";
  if (status === "returned") return "danger";
  return "neutral";
}

function label(status: string) {
  if (status === "in-review") return "In review";
  if (status === "approved") return "Approved";
  if (status === "returned") return "Sent back";
  if (status === "issued") return "Issued";
  return "Draft";
}

export function PackagesPage() {
  const store = usePeetu();
  const { packages } = useWork();
  const [selectedKey, setSelectedKey] = useState("");
  const selected = packages.find((item) => item.key === selectedKey) || packages[0];
  const page = usePage(packages, `${store.projectKey}-${packages.length}`);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Packages</h1>
        <p className="max-w-prose text-sm text-muted-foreground">Draft the brief, the diagram, and the calculation. An engineer reviews them before the package is issued.</p>
      </div>
      {packages.length === 0 ? (
        <Card className="p-4">
          <p className="text-sm">No packages in this project. Label a work item peetu and kind-package, and put the method and components in the description.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table>
            <THead>
              <tr>
                <Th>Key</Th>
                <Th>Client</Th>
                <Th>Scope</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {page.slice.map((item) => (
                <Tr key={item.key} className={selected?.key === item.key ? "bg-secondary" : "cursor-pointer hover:bg-accent"} onClick={() => setSelectedKey(item.key)}>
                  <Td className="font-medium">{item.key}</Td>
                  <Td>{item.client}</Td>
                  <Td className="whitespace-normal">{item.scope}</Td>
                  <Td>
                    <Badge tone={tone(item.status)}>{label(item.status)}</Badge>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page.page} pages={page.pages} onPage={page.setPage} />
        </div>
      )}
      {selected ? <PackageDetail key={selected.key} item={selected} /> : null}
    </div>
  );
}

type Section = "brief" | "diagram" | "calculation";

const SECTIONS: { value: Section; label: string; action: string; empty: string }[] = [
  { value: "brief", label: "Brief", action: "Prepare brief", empty: "The brief gathers open items, what to raise with the client, and the pages and assets Peetu read." },
  { value: "diagram", label: "Diagram", action: "Draft diagram", empty: "The diagram is drawn from the Components line on the work item." },
  { value: "calculation", label: "Calculation", action: "Run calculation", empty: "The calculation follows the Method line and checks each input against the Confluence pages." },
];

function PackageDetail({ item }: { item: WorkItem }) {
  const store = usePeetu();
  const [tab, setTab] = useState<string>("brief");
  const locked = item.status === "issued" || item.status === "in-review";
  const missing: Record<Section, string> = {
    brief: "",
    diagram: item.components?.length ? "" : "Add a Components line to the work item to draw the diagram.",
    calculation: item.method ? "" : "Add a Method line to the work item to run the calculation.",
  };
  const done = (section: Section) => Boolean(item.drafts?.[section]?.text);

  return (
    <section className="flex flex-col gap-4" aria-label={`${item.key} package`}>
      <div>
        <h2 className="break-words text-xl font-medium">
          <OpenLink url={`/browse/${item.key}`}>
            <Key>{item.key}</Key> {item.client}: {item.scope}
          </OpenLink>
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{item.summary}</p>
      </div>
      <TabsRoot value={tab} onValueChange={setTab}>
        <TabsList aria-label="Package sections">
          {SECTIONS.map((section) => (
            <TabsTrigger key={section.value} value={section.value}>
              {section.label}
              {done(section.value) ? <Check className="h-4 w-4 text-success" aria-label="drafted" /> : null}
            </TabsTrigger>
          ))}
          <TabsTrigger value="evidence">Evidence</TabsTrigger>
          <TabsTrigger value="review">Review</TabsTrigger>
        </TabsList>
        {SECTIONS.map((section) => {
          const part = item.drafts?.[section.value];
          return (
            <TabsContent key={section.value} value={section.value}>
              <Card className="flex flex-col gap-4 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant={part ? "secondary" : "default"} loading={store.pending === `${section.value}:${item.key}`} disabled={locked || Boolean(missing[section.value])} onClick={() => void store.act(section.value, { issueKey: item.key })}>
                    {part ? `${section.action} again` : section.action}
                  </Button>
                  {locked ? <p className="text-sm text-muted-foreground">{item.status === "issued" ? "This package is issued." : "This package is with the engineer."}</p> : null}
                </div>
                {missing[section.value] ? <p className="text-sm text-muted-foreground">{missing[section.value]}</p> : null}
                {part?.text ? <DraftPartView part={part} /> : <p className="max-w-prose text-sm text-muted-foreground">{section.empty}</p>}
              </Card>
            </TabsContent>
          );
        })}
        <TabsContent value="evidence">
          <EvidencePanel issueKey={item.key} />
        </TabsContent>
        <TabsContent value="review">
          <Card className="flex flex-col gap-4 p-4">
            <p className="max-w-prose text-sm text-muted-foreground">
              {item.draft ? `The engineer receives the ${joined(Object.keys(item.drafts || {})) || "draft"} together.` : "Write at least one section before you send the package for review."}
            </p>
            {item.transmittal ? (
              <p className="text-sm">
                <OpenLink url={item.transmittal.url}>{item.transmittal.title}</OpenLink>
              </p>
            ) : null}
            <ReviewForm item={item} />
          </Card>
        </TabsContent>
      </TabsRoot>
    </section>
  );
}

function joined(names: string[]) {
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0] || "";
}
