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

People keep working in Confluence and Service Management, and Peetu reacts on its own:

- When a client request arrives in the service project, Peetu links it to that client's open work, drafts a reply as an internal note, and comments on the work item. A linked request holds a package until it is closed.
- When a page in the connected space changes, Peetu checks every package that relies on it. If a figure no longer agrees, it comments on the work item, and it sends back a package that was waiting for review or already approved.

A project admin chooses the Confluence space, the service project, and the discovery project in Settings, and saves the firm's criteria on Pursuits. If a product cannot be read, Peetu names it instead of leaving it out.

## Setting up a work item

Put one fact on each line of the description:

```
Client: Harbourline Airport Group
Scope: Pier C LV distribution
Method: Electrical demand
Connected load kW: 3150
Diversity: 0.65
Components: Utility intake | MV switchgear | Main LV board
Systems: Airport BIM platform
Requirement: Airside safety plan | met | Plan approved
```

A pursuit also takes `Sector`, `Region`, `Value`, `Currency`, `Deadline`, and `Classified`.

## How a package moves

1. Peetu writes the draft on the Jira work item.
2. Peetu assigns the engineer and leaves the work waiting for review.
3. The engineer checks the draft, the diagram, the calculation, and what Peetu read, then approves it or sends it back. If the inputs changed after the calculation, Peetu asks for it to be run again first.
4. The package can be issued only after that approval, and only when every client request linked to it is closed.
5. Recording the issue moves the work item to done and creates a transmittal page in Confluence.

Peetu does not approve its own work. Peetu does not send the package to the client.

## Who uses it

On an airport job, the package manager asks whether the terminal-systems package can go to the client. On a railway job, the discipline lead asks what is holding the signalling package. On an energy job, the project director asks the same question of the substation package before the issue date. The answer stays on the work item.

## Scope

Peetu covers pursuits and design packages that the consultancy already tracks in Jira, with the specification and review comments in Confluence.

Drawings, models, and submittals stay in the project system the firm already uses for them. The construction schedule stays in the planning system. Classified work, and defense work that needs a higher authorization than FedRAMP Moderate, is outside Peetu.
