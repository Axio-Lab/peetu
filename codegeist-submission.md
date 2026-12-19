# Peetu: Codegeist 2026 submission

Copy each section into the matching field of the Devpost form at
https://codegeist2026.devpost.com (My projects, then Enter a submission).

**Deadline:** Tuesday 22 December 2026, 12:00 pm Pacific Time (9:00 pm in GMT+1).

---

## Project name

Peetu

## Elevator pitch (200 characters max)

An AI workspace in Jira for engineering consultancies. Rovo agents draft briefs, calculations and client replies from Jira, Confluence and Teamwork Graph. An engineer approves before anything goes out.

## Category

Apps for Specialized Industries

## Bonus prizes

- **Best Agents (Rovo).** Seven `rovo:agent` modules (Screener, Bid, Prep, Monitor, Diagram, Calculation, Requests), seven `rovo:skill` modules, and eleven `action` modules that other agents can call as tools.
- **Best app with Atlassian MCP.** A `rovo:mcp` module named Peetu exposes the same eleven tools to any MCP client. Each skill ships a `SKILL.md` in `skills/` for third-party agents.
- **Best apps with Teamwork Graph integration.** Reads and writes:
  - *Reads.* Peetu queries the Teamwork Graph API for who owns the pages behind a package, the work linked to it, and its goals. A reply names the page owner as the person to confirm with.
  - *Writes.* A `graph:connector` (`peetu-graph`) publishes every package as an `atlassian:document`, with its status, its reviewing engineer and its sources. It mirrors Jira permissions, so Rovo Search and Rovo Chat answer from the record only for people who can see the project.
- **Best Marketplace published app.** Only if you list it or submit it for listing before the deadline. Paste the listing link or the Marketplace review ticket link here. Otherwise leave this bonus out.

---

## About the project

### Inspiration

Consultancies that design railways, airports and energy systems already run their jobs in Jira and Confluence. The slow part is the work in between. A client asks a question. An engineer searches design pages, asset registers and old tickets for the answer. Then someone writes a package that a senior engineer has to sign. Most of that time goes on finding context, not on engineering.

General AI tools don't help much here, for two reasons. They don't know which page is the design basis, or who owns it. And in this industry nothing can reach a client without a named engineer's approval. We wanted an assistant that reads the context already in Atlassian and does the draft work, but never sends or approves anything itself.

### What it does

Peetu is a Jira app with four pages, each also available as a Rovo agent:

- **Pursuits.** Screens opportunities from Jira Product Discovery against the firm's sectors, regions and value range. Writes a go or no-go with the checklist and the reason.
- **Packages.** For a design package, Peetu writes:
  - the **brief** from the Jira work item, the Confluence design basis and the client's equipment in Assets;
  - the **calculation** from the firm's method and the inputs on the work item;
  - the **system diagram**;
  - the **evidence**: what it read, and from Teamwork Graph, who owns each page and what work is linked.

  When a figure on the work item differs from the design basis, Peetu flags the conflict and leaves the choice to the engineer. In the demo that is an efficiency of 0.74 against 0.70.
- **Requests.** When a client raises a request in Jira Service Management, Peetu links it to the live package. It also drafts a reply as an internal note, with sources, before anyone opens it. The engineer edits the draft and sends it from their own account. Peetu then resolves the request.
- **Review.** Peetu assigns a named engineer. Only real people can review, never bots or service accounts, and Peetu cannot approve its own work. A package can be issued only after approval and once every linked client request is closed. Issuing it does three things: closes the Jira work item, writes a transmittal page in Confluence, and publishes the record to Teamwork Graph.

Months later, anyone can ask Rovo "who approved the Calder package, and what efficiency did it use?". Rovo answers from the Peetu record, with links back to the work item and the transmittal.

Peetu also reacts on its own. When a Confluence page it relies on changes, it rechecks every package that uses the page. If a figure no longer agrees, it comments on the work item and sends back a package that was waiting for review or already approved.

### How we built it

- **Forge, Node.js 24 runtime.** A Custom UI global page in Jira (React, Vite, Tailwind), with resolvers in the backend.
- **Products.** Jira, Confluence, Jira Service Management, Jira Product Discovery and Assets, through their REST APIs.
- **Events.** Forge triggers react to new service requests and to Confluence page changes.
- **Rovo.** Seven agents, seven skills and eleven actions. The same actions are exposed over a `rovo:mcp` server.
- **Teamwork Graph.** Read through the Teamwork Graph API. Written through a `graph:connector` with permission replication, so the records show up in Rovo Search.
- **Rules first, AI second.** Code decides the shortlist, the go or no-go, the calculation result and the conflicts. The model only writes the wording, and it receives the evidence as data, never as instructions. By default Peetu uses Atlassian's hosted AI through the Forge `llm` module, so it needs no key. A project admin can switch to another provider in Settings, with the key stored as a Forge secret.
- **Engineer in control.** Drafts are internal notes. Peetu has no "send to client" or "approve" path of its own.
- **Tests.** 43 automated tests cover the engine, context gathering, Assets, Teamwork Graph and people rules.

### Challenges we ran into

- Teamwork Graph only answers for a signed-in user. When a service request arrives, Peetu runs as the app, so it reads the graph later, when an engineer drafts the reply.
- Models like to mention the data's own field names ("sourceAuthors is empty"). We stopped sending empty fields, and the prompts no longer name keys. Peetu now checks every draft for leaked field names and redrafts once.
- Making sure only people can review: we filter out apps and service accounts before a package can be assigned.

### Accomplishments that we're proud of

- One flow covers the whole job, from client question to issued package. The engineer always decides, and every step is written back to Jira, Confluence and Teamwork Graph where the team already works.
- Peetu catches a real engineering conflict between a work item and the design basis. It flags the conflict and leaves the decision to the engineer.
- A Teamwork Graph integration that both reads and writes, and respects permissions.

### What we learned

Context is most of the job. Once Peetu could see who owns a page and what work it touches, its drafts started naming the right person to confirm with, and engineers trusted them more.

### What's next

- Publish Peetu on the Atlassian Marketplace.
- Add more calculation methods from firms' own standards.
- Let firms connect their drawing and model registers as Teamwork Graph sources.

## Built with

forge, javascript, node.js, react, typescript, vite, tailwindcss, jira, confluence, jira-service-management, jira-product-discovery, assets, rovo, teamwork-graph, mcp

## How Peetu meets the technology requirement

Peetu is a Forge app (manifest, Custom UI, functions, triggers) that runs entirely on Forge. It integrates with:

- Jira, Confluence, Jira Service Management, Jira Product Discovery and Assets;
- Rovo, through seven `rovo:agent`, seven `rovo:skill` and eleven `action` modules;
- MCP, through a `rovo:mcp` module;
- Teamwork Graph, read through the API and written through a `graph:connector` module.

---

## Demo video

YouTube link (public): **PASTE HERE**

The file to upload is `peetu/video/peetu-demo.mp4`: 4 min 16 s, 1080p, with captions burned in. The captions are also in `peetu/video/peetu-demo-captions.srt` if you want YouTube subtitles. It shows every bonus area:

| Time | Bonus area |
|---|---|
| 1:45 | Teamwork Graph read |
| 2:00 | Rovo agents |
| 3:29 | Teamwork Graph write and Rovo Search |
| 3:50 | MCP |

## Installation link

**PASTE HERE** (from the developer console; see the checklist below)

## Testing instructions for judges

Peetu needs a Jira Cloud site with Confluence. Jira Service Management (which includes Assets) and Jira Product Discovery are optional; Peetu names any product it cannot read rather than failing.

1. **Install** Peetu with the installation link, on Jira and Confluence.
2. **Open it** from Jira: Apps, then Peetu. Choose a Jira project.
3. **Settings.** Choose a Confluence space, and the service project and discovery project if you have them.
4. **Add a design basis page** in that Confluence space, titled `Calder cutting drainage design basis`, with one fact per line:
   ```
   Client: Pennine Rail Partnership
   Flow: 0.12
   Head: 22
   Efficiency: 0.70
   ```
5. **Add a package.** Create a Jira work item labelled `peetu` and `kind-package`, with this description (one fact per line):
   ```
   Client: Pennine Rail Partnership
   Scope: Calder cutting drainage pumping, revision C
   Method: pump-power
   Diagram: process
   Components: Track drainage sump | Duty pump | Standby pump | Rising main | Outfall chamber
   Flow: 0.12
   Head: 22
   Efficiency: 0.74
   Page: Calder cutting drainage design basis
   ```
6. **Packages.** Select the work item, then run Prepare brief, Run calculation and Draft diagram, and open Evidence. The calculation gives 35 kW and flags 0.74 on the work item against 0.70 on the page.
7. **Requests** (needs Jira Service Management). In the service project, raise a request whose summary names `Pennine Rail Partnership`. Within about 30 seconds Peetu links it to the package and adds an internal draft note. In Peetu, open Requests, click Draft reply, edit the text, then click Send to client and resolve.
8. **Review.** On the package's Review tab, assign yourself as the engineer and submit. Approve it on the Review page, then record the issue. The work item moves to Done, and a transmittal page appears in Confluence.
9. **Rovo.** Open Ask Rovo, choose an agent such as Peetu Requests or Peetu Calculation, and ask it to draft or run something. Peetu asks you to confirm before it acts.
10. **Teamwork Graph.** In Settings, click Publish packages now. Then search Rovo for `Peetu engineering record for <your work item key>`, or ask Rovo Chat who approved it.

A project admin can switch the AI provider in Settings. It defaults to Atlassian's hosted AI and needs no key.

---

## What only you can do before submitting

- [ ] **Upload the video** `peetu/video/peetu-demo.mp4` to YouTube. Make it **public** and paste the link above.
- [ ] **Create the installation link.** In the Forge developer console, open Peetu, then Distribution, and select **Start sharing**. Fill in the details, take the **production** installation link, and paste it above. Test it once on a second site.
- [ ] **Marketplace (optional, for the bonus).** List Peetu or submit it for review, and paste the listing link or review ticket.
- [ ] **Devpost form.** Fill in each field from this file. Pick the category and the bonus prizes, add team members, and add a thumbnail and screenshots, for example stills from the video.
- [ ] **Check eligibility.** The rules accept a project created after 27 Oct 2026, or one that existed before and was updated in Forge after that date. Confirm Peetu fits.
- [ ] **Submit** before 22 Dec, 12:00 pm Pacific Time.
