# Peetu

Peetu is an AI workspace for engineering consultancies that plan and deliver airports, railways, energy systems, and other major infrastructure. It lives in Jira. Rovo agents do the operational and engineering draft work. An engineer reviews and approves it before anything is issued.

A project director, a package manager, or a discipline lead opens the job in Jira and asks the question they would otherwise chase through email. Peetu reads the work items, the Confluence pages, the client requests in Jira Service Management, the ideas in Jira Product Discovery, and the client's equipment in Assets. It does the draft, assigns an engineer, and waits.

## What Peetu does

- **Screener.** Reads new opportunities in the project and shortlists the ones that match the firm's sectors, regions, and value range. The comment names the client, the scope, the deadline, and why it made the list.
- **Bid.** Reads a tender on a work item and writes a go or no-go, with the requirements checklist and the reason.
- **Prep.** Before a client meeting, reads the account's work items and Confluence pages and posts the brief: status, open items, and what to raise.
- **Monitor.** Watches the accounts the firm names and posts what changed: a new tender, a decision, a deadline.
- **Diagram.** Drafts a system sketch for the package, such as a single-line diagram or a process flow, and attaches it to the work item with the inputs it used.
- **Calculation.** Runs a calculation from the firm's method and the inputs on the work item, and writes the inputs, the steps, and the result. When an input differs from the figure in a Confluence page, Peetu says so.
- **Requests.** Drafts the answer to a client request in Jira Service Management as an internal note. The client sees nothing until an engineer sends it.

Each of these is a Rovo agent, and each also has a page in the Peetu app in Jira. Rules decide the shortlist, the go or no-go, and the calculation. The AI model only writes the wording.

## What Peetu reads

| Product | What Peetu uses it for |
| --- | --- |
| Jira | Pursuits and packages, labelled `peetu` and `kind-pursuit` or `kind-package`. Comments, the diagram attachment, the assignee, and the status. |
| Confluence | Pages that name the client, read as evidence. A transmittal page when a package is issued. |
| Jira Service Management | Open client requests that name the client or link to the work item. Draft replies as internal notes. |
| Jira Product Discovery | Ideas that name a client, checked against the firm's criteria and turned into a pursuit on request. |
| Assets | The client equipment named on a `Systems:` line in the work item, matched by exact name in any object schema. Comes with Jira Service Management. |
| Rovo | Seven agents, with actions also offered over MCP. |
