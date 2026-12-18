# Peetu demo script

Read the voice lines as written. Lines marked **On screen** are what you click while you speak. The chips are the overlay labels used in the sample video: the chapter chip at top right, the feature chip at top left.

## Demo data, ready on the site

- **INFRA-9**, Draft: "Calder cutting drainage pumping package, revision C". It has nothing drafted yet. Its work item says efficiency 0.74, and the Confluence design basis says 0.70. That mismatch is the conflict Peetu catches.
- **INFRA-6** and **INFRA-8** are earlier Calder packages, already issued with transmittals. INFRA-6 is used for the Rovo Search question at the end.
- The client request is raised live, on camera, so Peetu's automatic link and draft happen in the recording. Use these words:
  - Summary: `Pennine Rail Partnership: which pump efficiency does the Calder cutting revision C calculation use, and what motor rating does it give?`
  - Description: `Our asset team is checking the revision C drainage pumping submission before the resilience review. Please confirm the pump efficiency used in the duty calculation, where it comes from, and the resulting motor rating.`

Before recording:
- In Peetu, choose the **Infrastructure Delivery (INFRA)** project.
- Open a second browser tab on the RFI queue in Jira Service Management.
- Close the Rovo panel.
- Don't run anything on INFRA-9 before you record.

---

## Opening

Chapter chip: **Peetu**. Feature chip: **AI workspace for engineering consultancies**.

> Engineering consultancies run on Jira and Confluence, but the real work happens in between: a client asks a question, an engineer digs through design pages, asset registers and old tickets, then writes a package that someone senior has to sign. Peetu is the AI workspace that does that in-between work inside Atlassian, and never sends anything an engineer has not approved.

**On screen:** the Peetu sidebar. Hover over Pursuits, Packages, Requests and Review.

> Four places. Pursuits for winning work, Packages for doing it, Requests for answering clients, and Review for signing it off.

## Pursuits

Chapter chip: **Win the work**. Feature chip: **Jira Product Discovery**.

**On screen:** open Pursuits and show an opportunity with its screening result.

> Opportunities come in from Jira Product Discovery. Peetu screens each one against our capability and capacity, and says whether to bid and why, with the sources it used.

## A client asks a question

Chapter chip: **Answer the client**. Feature chip: **Jira Service Management**.

**On screen:** in the Jira Service Management tab, raise the request in the RFI project: Create, request type Technical support, with the summary and description above. Show it as "Waiting for support".

> A client question has just arrived through our service desk. Pennine Rail want to know which pump efficiency our Calder calculation uses, and what motor it gives.

**On screen:** wait about half a minute, then refresh the request. Show the internal note that begins "Draft reply. Not sent to the client." and the link to INFRA-9.

> Before anyone has touched it, Peetu has linked the request to the live package, revision C, and left a draft reply as an internal note. The client sees none of it.

**On screen:** switch to Peetu and open Requests. Select the new request and show the "Holds INFRA-9" badge.

> Same request, inside Peetu, already holding the package it belongs to.

## Doing the work

Chapter chip: **Do the work**. Feature chip: **Jira, Confluence, Assets**.

**On screen:** open Packages and select INFRA-9. On the Brief tab, click Prepare brief.

> Peetu reads the work item, the design basis in Confluence and the client's pumps in Assets, then writes the brief: what's open, what to raise with the client, and where each figure came from.

**On screen:** open the Calculation tab and run the calculation.

> The calculation runs from the inputs on the work item. And look: Peetu caught it. The work item says 74 percent efficiency, but the design basis page says 70. That's exactly what the client is asking about. Peetu doesn't pick one. It flags the conflict for the engineer.

**On screen:** open the Diagram tab and draft the diagram.

> It drafts the system diagram from the same sources, so the brief, calculation and diagram always agree.

## Teamwork Graph

Chapter chip: **Who knows this**. Feature chip: **Teamwork Graph**.

**On screen:** open the Evidence tab and scroll to From Teamwork Graph.

> This is where Teamwork Graph comes in. Peetu asks the graph who owns the pages behind this package and what work is linked to it. It tells me Awoeze worked on the design basis, so that's who confirms the efficiency, and it shows the client's request is linked to this package.

## Peetu in Rovo

Chapter chip: **Ask Peetu anywhere**. Feature chip: **Rovo agents**.

**On screen:** click Ask Rovo, then click the agent name at the top of the panel. Search for "Peetu" so all seven Peetu agents show.

> Peetu also lives in Rovo, as seven agents: Screener, Bid, Prep, Diagram, Calculation, Requests and Monitor. One for every stage of the work.

**On screen:** choose **Peetu Requests**. Type "Draft a reply to client request RFI-…", using the new request's key. When the Draft client reply card appears, click Confirm.

> I'll ask Peetu Requests to answer the client. It shows me the action before it runs, I confirm, and it drafts the reply from the package, the design basis and Teamwork Graph. It saves the draft as an internal note, so the client sees nothing yet.

## Reply and resolve

Chapter chip: **Answer the client**. Feature chip: **Jira sync**.

**On screen:** close Rovo. In Peetu, open Requests and select the new request. The reply box is filled from the draft.

> Back in Peetu, the draft is waiting for me. Every claim has its source: the 70 percent from the design basis, the 74 on the work item, the two 37 kilowatt pumps from Assets, and Awoeze as the engineer to confirm with.

**On screen:** edit one sentence in the reply box, then click **Send to client and resolve**.

> I check it, change what I want, and send. It goes out from my account as a public reply, and the request is resolved.

**On screen:** switch to the Jira Service Management tab and refresh the request. Show the public reply and the Resolved status.

> And in Jira: the reply is on the request, the status is Resolved, and the resolution is set. No copying and pasting, and no second system.

## Review and issue

Chapter chip: **Sign it off**. Feature chip: **Human approval**.

**On screen:** in Packages, open INFRA-9's Review tab. Open the Engineer list to show only real people, choose Awoeze Emmanuel, and click Submit for review.

> The package goes to a named engineer. Only real people can review: no bots, no service accounts. And Peetu can never approve its own work.

**On screen:** open Review and the Waiting tab. Select INFRA-9, read the conflict, and click Approve.

> The engineer sees the brief, calculation and diagram together, with the evidence and the efficiency conflict in plain view, and approves. That decision is written onto the Jira work item.

**On screen:** open the Approved tab and click **Record the issue**.

> When it's issued, Peetu creates the transmittal in Confluence and closes the work item.

**On screen:** open INFRA-9 in Jira. Show Done and the transmittal comment, then click through to the Confluence transmittal page.

> In Jira, INFRA-9 is Done, with the transmittal linked. In Confluence, the transmittal records who approved it and who issued it. And in Peetu's Review page, it's under Issued.

## Knowledge that stays

Chapter chip: **Knowledge that stays**. Feature chip: **Teamwork Graph connector**.

**On screen:** open Peetu Settings and show the Teamwork Graph card: records published and "Rovo Search: indexed".

> Every package Peetu drafts is published into Teamwork Graph through our own connector, visible only to people who can see the Jira project.

**On screen:** in the Atlassian search bar, type "Peetu engineering record for INFRA-6" and press Enter. Show the Rovo answer at the top.

> So months later, anyone can just search. Rovo answers from the Peetu record: who reviewed it, who approved it, when it was issued, and the flow, head and efficiency, with links back to the work item and the transmittal.

**On screen:** optional. Show the Peetu MCP server answering from an external AI client.

> And through our MCP server, the same tools work from any AI assistant your engineers already use.

## Close

Chapter chip: **Peetu**. Feature chip: **Built on Forge**.

**On screen:** in Peetu, show Review with nothing Waiting, then Requests with nothing open for the client.

> Every client request answered, with its sources. Every package reviewed by a named engineer. And everything in Jira, Confluence and Teamwork Graph, where the team already works. Peetu: the AI workspace for engineering consultancies, built on Forge and running on Atlassian.
