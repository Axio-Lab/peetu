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
