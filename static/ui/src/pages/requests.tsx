import { useEffect, useState } from "react";
import { Badge, Button, Card, Key } from "../components/ui";
import { OpenLink } from "../components/evidence";
import { Dropdown } from "../components/ui/dropdown";
import { Pagination, usePage } from "../components/ui/pagination";
import { Table, THead, Td, Th, Tr } from "../components/ui/table";
import { Output } from "../components/draft-parts";
import { Textarea } from "../components/ui/textarea";
import { usePeetu, useWork } from "../store";
import type { ClientRequest } from "../types";

export function RequestsPage() {
  const work = useWork();
  const [selectedKey, setSelectedKey] = useState("");
  const page = usePage(work.requests, `${work.workspace.serviceProject}-${work.requests.length}`);
  const selected = work.requests.find((request) => request.key === selectedKey) || work.requests[0];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-medium tracking-tight">Requests</h1>
        <p className="max-w-prose text-sm text-muted-foreground">Open client requests from Jira Service Management that name a client in this project. Peetu drafts the reply as an internal note. An engineer checks it, sends it to the client, and resolves the request here.</p>
      </div>
      {work.requests.length === 0 ? (
        <Card className="p-4">
          <p className="text-sm">{work.workspace.serviceProject ? `No open request in ${work.workspace.serviceProject} names a client in this project.` : "Choose the service project that receives client requests in Settings."}</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Table>
            <THead>
              <tr>
                <Th>Request</Th>
                <Th>Client</Th>
                <Th>Work item</Th>
                <Th>Status</Th>
              </tr>
            </THead>
            <tbody>
              {page.slice.map((request) => (
                <Tr key={request.key} className={selected?.key === request.key ? "bg-secondary" : "cursor-pointer hover:bg-accent"} onClick={() => setSelectedKey(request.key)}>
                  <Td className="whitespace-normal font-medium">
                    <Key>{request.key}</Key> {request.summary}
                  </Td>
                  <Td>{request.client}</Td>
                  <Td>{request.itemKey}</Td>
                  <Td>{request.status}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <Pagination page={page.page} pages={page.pages} onPage={page.setPage} />
        </div>
      )}
      {selected ? <RequestCard key={selected.key} request={selected} /> : null}
    </div>
  );
}

function RequestCard({ request }: { request: ClientRequest }) {
  const store = usePeetu();
  const { packages } = useWork();
  const options = packages.filter((item) => item.client === request.client && item.status !== "issued");
  const [packageKey, setPackageKey] = useState(options[0]?.key || "");
  return (
    <Card className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-medium">
          <OpenLink url={`/browse/${request.key}`}>
            <Key>{request.key}</Key> {request.summary}
          </OpenLink>
        </h2>
        <Badge tone={request.linked ? "warning" : "neutral"}>{request.linked ? `Holds ${request.itemKey}` : "Not linked"}</Badge>
      </div>
      <p className="whitespace-pre-line text-sm">{request.description || "No description."}</p>
      <div>
        <Button loading={store.pending === `reply:${request.key}`} onClick={() => void store.act("reply", { requestKey: request.key })}>
          Draft reply
        </Button>
      </div>
      {request.reply ? <Output text={request.reply} /> : null}
      <SendReply request={request} />
      {!request.linked && options.length ? (
        <div className="flex flex-col gap-4">
          <Dropdown label="Package" value={packageKey} options={options.map((item) => ({ value: item.key, label: `${item.scope} (${item.key})` }))} onChange={setPackageKey} hint="A linked request must be closed before the package is issued." />
          <div>
            <Button variant="secondary" disabled={!packageKey} loading={store.pending === `link:${packageKey}`} onClick={() => void store.act("link", { requestKey: request.key, issueKey: packageKey })}>
              Link to package
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

// The client reads exactly what is in the box, so the engineer edits the draft before it goes.
function SendReply({ request }: { request: ClientRequest }) {
  const store = usePeetu();
  const [text, setText] = useState(request.reply || "");
  useEffect(() => {
    if (request.reply) setText(request.reply);
  }, [request.reply]);
  const id = `reply-${request.key}`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        Reply to the client
      </label>
      <Textarea id={id} value={text} onChange={(event) => setText(event.target.value)} placeholder={request.reply ? undefined : "Draft a reply first, or write your own."} />
      <p className="text-xs text-muted-foreground">Sent from your account as a public reply on {request.key}. The request is then resolved.</p>
      <div>
        <Button disabled={text.trim().length < 20} loading={store.pending === `respond:${request.key}`} onClick={() => void store.act("respond", { requestKey: request.key, text })}>
          Send to client and resolve
        </Button>
      </div>
    </div>
  );
}
