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
