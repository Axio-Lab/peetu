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
