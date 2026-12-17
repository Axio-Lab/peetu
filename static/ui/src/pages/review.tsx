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
