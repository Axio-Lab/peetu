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

