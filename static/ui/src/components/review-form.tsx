import { useState } from "react";
import { usePeetu, useWork } from "../store";
import type { WorkItem } from "../types";
import { Button } from "./ui";
import { Dropdown } from "./ui/dropdown";

export function ReviewForm({ item }: { item: WorkItem }) {
  const store = usePeetu();
  const { people } = useWork();
  const [engineerId, setEngineerId] = useState("");
  if (item.status === "issued" || item.status === "approved") return null;
  if (item.status === "in-review") return <p className="text-sm">Waiting for {item.engineer?.name}.</p>;
  return (
    <div className="flex flex-col gap-4">
      <Dropdown label="Engineer" value={engineerId} options={people.map((person) => ({ value: person.id, label: person.name }))} onChange={setEngineerId} placeholder="Choose an engineer" hint="People who can be assigned work in this project." />
      <div>
        <Button disabled={!item.draft || !engineerId} loading={store.pending === `submit:${item.key}`} onClick={() => void store.act("submit", { issueKey: item.key, engineerId })}>
          Submit for review
        </Button>
      </div>
    </div>
  );
}
