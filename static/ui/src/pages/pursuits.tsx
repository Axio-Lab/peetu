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
