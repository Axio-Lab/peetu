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

  useEffect(() => {
    let cancel = false;
    setFound(null);
    readEvidence(issueKey)
      .then((evidence) => !cancel && setFound({ key: issueKey, evidence }))
      .catch((error: Error) => !cancel && setFound({ key: issueKey, error: error.message }));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issueKey, attempt, workspace]);

  const evidence = found?.evidence;
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-medium">What Peetu reads</h2>
        <Button variant="secondary" disabled={!found} onClick={() => setAttempt((current) => current + 1)}>
          Read again
        </Button>
      </div>
      {!found ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner /> Reading the connected products.
