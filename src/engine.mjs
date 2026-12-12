const PEETU_ID = "peetu";

const METHODS = {
  "electrical-demand": {
    name: "Electrical demand",
    unit: "A",
    run(inputs) {
      const connected = requiredNumber(inputs.connectedLoadKw, "connected load");
      const diversity = requiredNumber(inputs.diversity, "diversity");
      const voltage = requiredNumber(inputs.voltage, "voltage");
      const powerFactor = requiredNumber(inputs.powerFactor, "power factor");
      if (diversity <= 0 || diversity > 1) throw new Error("Diversity must be between 0 and 1.");
      if (powerFactor <= 0 || powerFactor > 1) throw new Error("Power factor must be between 0 and 1.");
      if (voltage <= 0) throw new Error("Voltage must be positive.");
      const demandKw = round(connected * diversity);
      const current = round((demandKw * 1000) / (Math.sqrt(3) * voltage * powerFactor));
      return {
        result: current,
        unit: "A",
        steps: [
          `Demand = ${connected} kW × ${diversity} = ${demandKw} kW.`,
          `Current = ${demandKw} × 1000 / (√3 × ${voltage} V × ${powerFactor}) = ${current} A.`,
        ],
        extras: { demandKw },
      };
    },
  },
  "pump-power": {
    name: "Pump power",
    unit: "kW",
    run(inputs) {
      const flow = requiredNumber(inputs.flowM3s, "flow");
      const head = requiredNumber(inputs.headM, "head");
      const efficiency = requiredNumber(inputs.efficiency, "efficiency");
      if (flow <= 0) throw new Error("Flow must be positive.");
      if (head <= 0) throw new Error("Head must be positive.");
      if (efficiency <= 0 || efficiency > 1) throw new Error("Efficiency must be between 0 and 1.");
      const hydraulicKw = round(flow * head * 9.81);
      const shaftKw = round(hydraulicKw / efficiency);
      return {
        result: shaftKw,
        unit: "kW",
        steps: [
          `Hydraulic power = ${flow} m³/s × ${head} m × 9.81 = ${hydraulicKw} kW.`,
          `Shaft power = ${hydraulicKw} / ${efficiency} = ${shaftKw} kW.`,
        ],
        extras: { hydraulicKw },
      };
    },
  },
};

const DEFAULT_CRITERIA = {
  sectors: ["airport", "railway", "energy"],
  regions: ["EU", "UK", "Middle East"],
  minValue: 5000000,
  maxValue: 80000000,
};

const INPUT_LABELS = [
  ["connectedLoadKw", "Connected load kW"],
  ["diversity", "Diversity"],
  ["voltage", "Voltage"],
  ["powerFactor", "Power factor"],
  ["flowM3s", "Flow"],
  ["headM", "Head"],
  ["efficiency", "Efficiency"],
];

const REGION_FROM_LABEL = {
  eu: "EU",
  uk: "UK",
  "middle-east": "Middle East",
};

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function requiredNumber(value, label) {
  const number = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isFinite(number)) throw new Error(`Enter the ${label}.`);
  return number;
}

function todayIso(today) {
  if (today) return String(today).slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function inRange(value, criteria) {
  return Number(value) >= Number(criteria.minValue) && Number(value) <= Number(criteria.maxValue);
}

function listedReasons(item, criteria, today) {
  const hits = [];
  const misses = [];
  if (item.classified) misses.push("classified work is outside Peetu");
  if (!criteria.sectors.includes(item.sector)) misses.push(`${item.sector || "unknown"} is outside the firm's sectors`);
  else hits.push(item.sector);
  if (!criteria.regions.includes(item.region)) misses.push(`${item.region || "unknown"} is outside the firm's regions`);
  else hits.push(item.region);
  if (!inRange(item.value, criteria)) misses.push("the value is outside the firm's range");
  else hits.push(money(item.value, item.currency));
  if (!item.deadline || item.deadline < today) misses.push("the deadline has passed");
  else hits.push(`deadline ${item.deadline}`);
  return { listed: misses.length === 0, why: misses.length ? misses.join("; ") : hits.join(", ") };
}

function screen(opportunities, criteria, today) {
  const day = todayIso(today);
  return (opportunities || []).map((item) => {
    const verdict = listedReasons(item, criteria, day);
    return { ...item, listed: verdict.listed, why: verdict.why };
  });
}

function screenComment(item) {
  const verdict = item.listed ? `Shortlisted. ${item.why}.` : `Not shortlisted. ${item.why}.`;
  const lines = [`Client: ${item.client}`, `Scope: ${item.scope}`, `Deadline: ${item.deadline || "none"}`, verdict];
  if (item.agent) lines.push(item.agent);
  return lines.join("\n");
}

function assessBid(tender, criteria, today) {
  const day = todayIso(today);
  const checks = [
    { item: "Sector", met: criteria.sectors.includes(tender.sector), detail: tender.sector || "missing" },
    { item: "Region", met: criteria.regions.includes(tender.region), detail: tender.region || "missing" },
    { item: "Value", met: inRange(tender.value, criteria), detail: money(tender.value, tender.currency) },
    { item: "Deadline", met: Boolean(tender.deadline) && tender.deadline >= day, detail: tender.deadline || "missing" },
    { item: "Classification", met: !tender.classified, detail: tender.classified ? "classified work is outside Peetu" : "unclassified" },
  ];
  for (const requirement of tender.requirements || []) {
    checks.push({ item: requirement.item, met: Boolean(requirement.met), detail: requirement.detail || "" });
  }
  const failed = checks.filter((check) => !check.met);
  const decision = failed.length ? "no-go" : "go";
  const reason = decision === "go" ? "Every check passed." : failed.map((check) => check.item).join(", ") + (failed.length === 1 ? " did not pass." : " did not pass.");
  return { decision, checks, reason, client: tender.client, scope: tender.scope };
}

function bidComment(bid) {
  const lines = [`Decision: ${bid.decision}.`, bid.reason, "", "Checklist:"];
  for (const check of bid.checks) lines.push(`- ${check.item}: ${check.met ? "met" : "not met"}${check.detail ? ` (${check.detail})` : ""}`);
  return lines.join("\n");
}

function prepareBrief(account, evidence) {
  const items = account.items || [];
  const listed = new Set((account.items || []).map((item) => String(item.summary).split(" ")[0]));
  const requests = (evidence?.requests || []).filter((request) => !listed.has(request.key)).map((request) => `${request.key} ${request.summary} (client request, ${request.status})`);
  return {
    account: account.name,
    status: account.status,
    openItems: [...items.filter((item) => item.open).map((item) => item.summary), ...requests],
    raise: account.raise || [],
    pages: [...new Set([...(account.pages || []).map((page) => page.title), ...(evidence?.pages || []).map((page) => page.title)])],
    systems: (evidence?.systems || []).map((system) => system.name),
  };
}

// Pages and assets that the Sources list already links are not listed a second time.
function briefComment(brief, evidence) {
  const linked = new Set((evidence?.pages || []).map((page) => page.title));
  const pages = (brief.pages || []).filter((page) => !linked.has(page));
  const lines = [`${brief.account}`, `Status: ${brief.status}`, "", "Open items:"];
  if (!brief.openItems.length) lines.push("- None.");
  for (const item of brief.openItems) lines.push(`- ${item}`);
  lines.push("", "Raise:");
  if (!brief.raise.length) lines.push("- Nothing additional.");
  for (const item of brief.raise) lines.push(`- ${item}`);
  if (pages.length) {
    lines.push("", "Read:");
    for (const page of pages) lines.push(`- ${page}`);
  }
  if (brief.systems?.length && !evidence?.systems?.length) {
    lines.push("", "Assets:");
    for (const system of brief.systems) lines.push(`- ${system}`);
  }
  return lines.join("\n");
}

function monitorAccounts(events, since) {
  const from = since || "0000-01-01";
  return (events || [])
    .filter((event) => event.at > from)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((event) => ({ kind: event.kind, text: event.text, at: event.at, account: event.account, key: event.key || "" }));
}

function monitorComment(changes) {
  if (!changes.length) return "Nothing changed on the accounts Peetu is watching.";
  return changes.map((change) => `${change.at.slice(0, 10)} · ${change.kind} · ${change.account}: ${change.text}`).join("\n");
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[character]);
}

function wrapLabel(label, width = 18, rows = 3) {
  const lines = [""];
  for (const word of String(label).split(/\s+/)) {
    const last = lines.length - 1;
    if (!lines[last]) lines[last] = word;
    else if (`${lines[last]} ${word}`.length <= width) lines[last] = `${lines[last]} ${word}`;
    else lines.push(word);
  }
  const kept = lines.slice(0, rows).map((line) => (line.length > width ? `${line.slice(0, width - 1)}…` : line));
  if (lines.length > rows) kept[rows - 1] = `${kept[rows - 1].slice(0, width - 1)}…`;
  return kept;
}

function draftDiagram(pkg) {
  const nodes = Array.isArray(pkg.components) ? pkg.components.filter(Boolean) : [];
  if (!nodes.length) throw new Error("This package has no components to draw.");
  const boxW = 148;
  const boxH = 64;
  const gap = 36;
  const pad = 28;
  const width = pad * 2 + nodes.length * boxW + (nodes.length - 1) * gap;
  const height = 148;
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(pkg.diagramKind || "System diagram")}">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="${pad}" y="28" fill="#111111" font-family="Space Grotesk Variable, sans-serif" font-size="14">${escapeXml(pkg.diagramKind === "process" ? "Process flow" : "Single-line diagram")}</text>`,
  ];
  nodes.forEach((label, index) => {
    const x = pad + index * (boxW + gap);
    const y = 52;
    if (index < nodes.length - 1) {
      const x1 = x + boxW;
      const x2 = x + boxW + gap;
      parts.push(`<line x1="${x1}" y1="${y + boxH / 2}" x2="${x2}" y2="${y + boxH / 2}" stroke="#111111" stroke-width="1.5"/>`);
    }
    parts.push(`<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="8" fill="#ffffff" stroke="#111111"/>`);
    const lines = wrapLabel(label);
    lines.forEach((line, row) => {
      const textY = y + boxH / 2 + 4 + (row - (lines.length - 1) / 2) * 16;
      parts.push(`<text x="${x + boxW / 2}" y="${textY}" text-anchor="middle" fill="#111111" font-family="Space Grotesk Variable, sans-serif" font-size="13">${escapeXml(line)}</text>`);
    });
  });
  parts.push("</svg>");
  return {
    kind: pkg.diagramKind || "single-line",
    inputs: nodes,
    svg: parts.join(""),
  };
}

function diagramComment(diagram) {
  return [`${diagram.kind === "process" ? "Process flow" : "Single-line diagram"}`, "Inputs:", ...diagram.inputs.map((input) => `- ${input}`)].join("\n");
}

function runCalculation(pkg) {
  const method = METHODS[pkg.method];
  if (!method) throw new Error("This package has no calculation method.");
  const outcome = method.run(pkg.inputs || {});
  return {
    method: pkg.method,
    methodName: method.name,
    inputs: { ...(pkg.inputs || {}) },
    steps: outcome.steps,
    result: outcome.result,
    unit: outcome.unit,
  };
}

function calculationComment(calculation) {
  const inputs = Object.entries(calculation.inputs)
    .map(([key, value]) => `${INPUT_LABELS.find(([name]) => name === key)?.[1] || key} ${value}`)
    .join(", ");
  return [`Method: ${calculation.methodName}`, `Inputs: ${inputs}`, "Steps:", ...calculation.steps.map((step) => `- ${step}`), `Result: ${calculation.result} ${calculation.unit}`].join("\n");
}

function inputConflicts(item, pages) {
  const conflicts = [];
  for (const page of pages || []) {
    for (const [key, label] of INPUT_LABELS) {
      const used = item.inputs?.[key];
      if (used === undefined) continue;
      const match = String(page.text || "").match(new RegExp(`^${label}\\b[^\\d\\n]*(\\d[\\d,]*(?:\\.\\d+)?)`, "im"));
      if (!match) continue;
      const written = Number(match[1].replace(/,/g, ""));
      if (Number.isFinite(written) && written !== used) conflicts.push({ input: label, used, written, page: page.title });
    }
  }
  return conflicts;
}

function conflictComment(conflicts) {
  return ["Check before approving:", ...conflicts.map((row) => `- ${row.input} is ${row.used} on the work item and ${row.written} in "${row.page}".`)].join("\n");
}

function sourceComment(evidence) {
  if (!evidence) return "";
  const lines = [];
  for (const page of evidence.pages || []) lines.push(`- Confluence: ${page.title}${page.url ? ` ${page.url}` : ""}`);
  for (const request of evidence.requests || []) lines.push(`- Client request: ${request.key} ${request.summary}`);
  for (const idea of evidence.ideas || []) lines.push(`- Discovery idea: ${idea.key} ${idea.summary}`);
  for (const system of evidence.systems || []) lines.push(`- Assets: ${system.key ? `${system.key} ` : ""}${system.name}${/^https?:/.test(system.url || "") ? ` ${system.url}` : ""}`);
  const shown = new Set((evidence.requests || []).map((request) => request.key));
  for (const entry of evidence.graph?.linked || []) if (!shown.has(entry.key)) lines.push(`- Linked work: ${entry.key} ${entry.summary}${entry.status ? ` (${entry.status})` : ""}`);
  for (const goal of evidence.graph?.goals || []) lines.push(`- Goal: ${goal.name}${/^https?:/.test(goal.url || "") ? ` ${goal.url}` : ""}`);
  for (const person of evidence.graph?.people || []) lines.push(`- Teamwork Graph: ${person.name} ${person.owns.length ? "owns" : "worked on"} ${person.pages.map((title) => `"${title}"`).join(" and ")}`);
  for (const gap of evidence.unavailable || []) lines.push(`- Not read: ${gap.product}. ${gap.reason}`);
  return lines.length ? ["Sources:", ...lines].join("\n") : "";
}

function withSources(text, evidence) {
  const sources = sourceComment(evidence);
  return sources ? `${text}\n\n${sources}` : text;
}

function replyComment(text, evidence) {
  return withSources(`Draft reply. Not sent to the client.\n\n${text}`, evidence);
}

function clientFor(request, items) {
  const linked = new Set(request.linkedKeys || []);
  const byLink = items.find((item) => linked.has(item.key));
  if (byLink) return byLink;
  const text = `${request.summary} ${request.description || ""}`.toLowerCase();
  const matches = items.filter((item) => item.client && text.includes(item.client.toLowerCase()));
  return matches.find((item) => item.kind === "package") || matches[0] || null;
}

// Which open work a new client request belongs to. Issued work is finished, so it is left alone.
function requestTarget(request, items) {
  return clientFor(request, items.filter((item) => item.status !== "issued"));
}

function requestNotice(request, item) {
  const blocks = item.kind === "package" ? " The package cannot be issued until the request is closed." : "";
  return `${request.key} came in from ${item.client}: "${request.summary}". Peetu linked it here and drafted a reply as an internal note on the request.${blocks}`;
}

// What a changed Confluence page means for one package.
function pageReaction(item, page) {
  if (item.kind !== "package" || item.status === "issued") return null;
  const named = `${page.title}\n${page.text}`.toLowerCase().includes(String(item.client || "").toLowerCase()) || (item.description || "").includes(page.title);
  if (!item.client || !named) return null;
  const conflicts = inputConflicts(item, [page]);
  const signature = conflicts.map((row) => `${row.input}=${row.written}`).sort().join(";");
  const sendBack = conflicts.length > 0 && (item.status === "in-review" || item.status === "approved");
  const lines = conflicts.length
    ? [`"${page.title}" changed and no longer agrees with this work item:`, ...conflicts.map((row) => `- ${row.input} is ${row.used} here and ${row.written} in the page.`)]
    : [`"${page.title}" changed. The inputs on this work item agree with it again.`];
  if (sendBack) lines.push("", "Peetu sent the package back, because the approval was given on different inputs. Fix the work item or the page, then run the calculation again.");
  if (page.url) lines.push("", page.url);
  return { conflicts, signature, sendBack, comment: lines.join("\n") };
}

function changesFromJira(issue, item) {
  const events = [];
  const add = (kind, at, text) => events.push({ id: `${issue.key}-${at}-${events.length}`, key: issue.key, account: item.client, kind, at: new Date(at).toISOString(), text });
  if (issue.created) add(item.kind === "package" ? "package" : "tender", issue.created, `${issue.key} ${issue.summary} was added.`);
  for (const history of issue.changelog || []) {
    for (const change of history.items || []) {
      if (change.field === "status") add("status", history.created, `${issue.key} moved from ${change.fromString} to ${change.toString}.`);
      if (change.field === "labels") {
        const find = (text) => String(text || "").split(/\s+/).find((label) => label.startsWith("deadline-"))?.slice(9) || "";
        const before = find(change.fromString);
        const after = find(change.toString);
        if (before !== after && after) add("deadline", history.created, before ? `${issue.key} deadline moved from ${before} to ${after}.` : `${issue.key} deadline set to ${after}.`);
      }
    }
  }
  return events;
}

function pursuitFromIdea(idea) {
  const labels = ["peetu", "kind-pursuit"];
  const slug = (value) => String(value).trim().toLowerCase().replace(/\s+/g, "-");
  if (idea.sector) labels.push(`sector-${slug(idea.sector)}`);
  if (idea.region) labels.push(`region-${slug(idea.region)}`);
  if (idea.value) labels.push(`value-${idea.value}`);
  if (idea.deadline) labels.push(`deadline-${idea.deadline}`);
  return { summary: idea.summary, labels, description: idea.description };
}

// A draft made from inputs that have since changed must not be approved or issued.
function assertCurrent(item) {
  const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());
  const { calculation, diagram } = item?.drafts || {};
  if (calculation?.calculation && (calculation.calculation.method !== item.method || !same(calculation.calculation.inputs, item.inputs))) {
    throw new Error("The inputs changed after the calculation. Run the calculation again.");
  }
  if (diagram?.diagram && !same(diagram.diagram.inputs, item.components)) {
    throw new Error("The components changed after the diagram. Draft the diagram again.");
  }
}

function assertPerson(actorId) {
  if (!actorId || actorId === PEETU_ID) throw new Error("Peetu does not approve its own work.");
}

function submitForReview(item, engineer, actorId) {
  assertPerson(actorId);
  if (!engineer?.id || !engineer?.name) throw new Error("Choose the engineer who will review this.");
  if (engineer.id === PEETU_ID) throw new Error("Peetu does not review its own work.");
  if (!item?.draft) throw new Error("Write the draft before sending it for review.");
  if (item.status === "issued") throw new Error("This package has been issued.");
  assertCurrent(item);
  return {
    ...item,
    status: "in-review",
    engineer: { id: engineer.id, name: engineer.name },
    submittedBy: actorId,
  };
}

function decideReview(item, decision, actorId) {
  assertPerson(actorId);
  if (item?.status !== "in-review") throw new Error("This draft is not waiting for review.");
  if (!item.engineer || actorId !== item.engineer.id) throw new Error("Only the assigned engineer can approve this or send it back.");
  if (decision === "approve") assertCurrent(item);
  if (decision === "approve") return { ...item, status: "approved", decidedBy: actorId };
  if (decision === "return") return { ...item, status: "returned", decidedBy: actorId };
  throw new Error("Choose approve or return.");
}

// Read from the links on the work item, because search can lag behind a request that was just opened or closed.
function linkedRequests(item, serviceProject) {
  if (!serviceProject) return [];
  return (item.linked || []).filter((entry) => !entry.done && entry.key.startsWith(`${serviceProject}-`)).map((entry) => ({ ...entry, linked: true }));
}

function issuePackage(item, actorId, evidence) {
  if (!actorId || actorId === PEETU_ID) throw new Error("Peetu does not send the package to the client.");
  if (item?.kind !== "package") throw new Error("Only a design package is issued to the client.");
  if (item.status !== "approved") throw new Error("The package can be issued only after an engineer approves it.");
  assertCurrent(item);
  const open = (evidence?.requests || []).filter((request) => request.linked);
  if (open.length) throw new Error(`Close the linked client requests first: ${open.map((request) => request.key).join(", ")}.`);
  return { ...item, status: "issued", issuedBy: actorId };
}

function attachDraft(item, draft) {
  if (item.status === "issued") throw new Error("This package has been issued.");
  const drafts = { ...(item.drafts || {}), [draft.kind]: draft };
  const text = ["bid", "brief", "diagram", "calculation"].map((kind) => drafts[kind]?.text).filter(Boolean);
  // Each draft names its sources, so the combined text lists them once, at the end.
  const blocks = [...new Set(text.join("\n\n").split(/\n{2,}/))];
  const sources = new Set(blocks.filter((block) => block.startsWith("Sources:\n")).flatMap((block) => block.split("\n").slice(1)));
  const body = blocks.filter((block) => !block.startsWith("Sources:\n"));
  if (sources.size) body.push(["Sources:", ...sources].join("\n"));
  return { ...item, drafts, draft: { kind: draft.kind, text: body.join("\n\n"), parts: drafts }, status: "draft" };
}

function agentText(narrative, id) {
  if (!narrative) throw new Error("The Rovo agent has not written this draft.");
  if (id && narrative.byId) {
    const text = String(narrative.byId[id] || "").trim();
    if (!text) throw new Error("The Rovo agent has not written this draft.");
    return text;
  }
  const text = String(narrative.text || (typeof narrative === "string" ? narrative : "")).trim();
  if (!text) throw new Error("The Rovo agent has not written this draft.");
  return text;
}

function gather(action, payload) {
  if (action === "screen") return { rows: screen(payload.opportunities, payload.criteria) };
  if (action === "bid") return { bid: assessBid(payload.tender, payload.criteria) };
  if (action === "brief") return { brief: prepareBrief(payload.account, payload.evidence) };
  if (action === "monitor") return { changes: monitorAccounts(payload.events, payload.since) };
  if (action === "diagram") return { diagram: draftDiagram(payload.item) };
  if (action === "calculation") return { calculation: runCalculation(payload.item), conflicts: inputConflicts(payload.item, payload.evidence?.pages) };
  if (action === "reply") return { request: payload.request, work: payload.item || null };
  throw new Error("Peetu does not know that action.");
}

function factsFor(action, gathered) {
  if (action === "screen") {
    return {
      rows: (gathered.rows || []).map((row) => ({
        id: row.id,
        client: row.client,
        scope: row.scope,
        sector: row.sector,
        region: row.region,
        value: row.value,
        currency: row.currency,
        deadline: row.deadline,
        classified: row.classified,
        listed: row.listed,
        why: row.why,
      })),
    };
  }
  if (action === "bid") return gathered.bid;
  if (action === "diagram") return { kind: gathered.diagram.kind, inputs: gathered.diagram.inputs };
  if (action === "calculation") return { ...gathered.calculation, conflicts: gathered.conflicts };
  if (action === "brief") return gathered.brief;
  if (action === "monitor") return { changes: gathered.changes };
  return gathered;
}

function forModel(action, gathered, evidence) {
  const facts = factsFor(action, gathered);
  if (!evidence) return facts;
  // Who owns the pages goes in only when Teamwork Graph named someone, so an empty list
  // never invites the model to report that a field is empty.
  const owners = (evidence.graph?.people || []).map(({ name, pages, owns }) => ({ name, pages, owns }));
  return {
    ...facts,
    evidence: {
      pages: (evidence.pages || []).map((page) => ({ title: page.title, text: String(page.text || "").slice(0, 5000) })),
      requests: (evidence.requests || []).map(({ key, summary, status, priority, description }) => ({ key, summary, status, priority, description: String(description || "").slice(0, 1000) })),
      ideas: (evidence.ideas || []).map(({ key, summary, description }) => ({ key, summary, description: String(description || "").slice(0, 1000) })),
      systems: (evidence.systems || []).map(({ name, type, details }) => ({ name, type, details: (details || []).map((detail) => `${detail.name}: ${detail.value}`).join("; ") })),
      linkedWork: (evidence.graph?.linked || []).map(({ key, summary, status, type }) => ({ key, summary, status, type })),
      goals: (evidence.graph?.goals || []).map(({ name }) => name),
      ...(owners.length ? { pageOwners: owners } : {}),
    },
  };
}

function run(action, payload, actorId) {
  if (action === "screen") {
    const rows = gather(action, payload).rows.map((row) => ({ ...row, agent: agentText(payload.narrative, row.id) }));
    return { rows, comment: rows.map(screenComment).join("\n\n") };
  }
  if (action === "bid") {
    const bid = gather(action, payload).bid;
    const written = agentText(payload.narrative);
    const lines = [`Decision: ${bid.decision}.`, written, "", "Checklist:"];
    for (const check of bid.checks) lines.push(`- ${check.item}: ${check.met ? "met" : "not met"}${check.detail ? ` (${check.detail})` : ""}`);
    const comment = withSources(lines.join("\n"), payload.evidence);
    return { bid, comment, item: attachDraft(payload.tender, { kind: "bid", text: comment, bid, source: "agent" }) };
  }
  if (action === "brief") {
    const brief = gather(action, payload).brief;
    const comment = withSources(`${agentText(payload.narrative)}\n\n${briefComment(brief, payload.evidence)}`, payload.evidence);
    return { brief, comment, item: payload.item ? attachDraft(payload.item, { kind: "brief", text: comment, brief, source: "agent" }) : null };
  }
  if (action === "monitor") {
    const changes = gather(action, payload).changes;
    const comment = `${agentText(payload.narrative)}\n\n${monitorComment(changes)}`;
    return { changes, comment };
  }
  if (action === "diagram") {
    const diagram = gather(action, payload).diagram;
    const comment = withSources(`${agentText(payload.narrative)}\n\n${diagramComment(diagram)}`, payload.evidence);
    return { diagram, comment, item: attachDraft(payload.item, { kind: "diagram", text: comment, diagram, source: "agent" }) };
  }
  if (action === "calculation") {
    const { calculation, conflicts } = gather(action, payload);
    const parts = [agentText(payload.narrative), `Checked with the firm's method:\n${calculationComment(calculation)}`];
    if (conflicts.length) parts.push(conflictComment(conflicts));
    const comment = withSources(parts.join("\n\n"), payload.evidence);
    return { calculation, conflicts, comment, item: attachDraft(payload.item, { kind: "calculation", text: comment, calculation, conflicts, source: "agent" }) };
  }
  if (action === "reply") {
    return { reply: agentText(payload.narrative), comment: replyComment(agentText(payload.narrative), payload.evidence) };
  }
  if (action === "submit") {
    const item = submitForReview(payload.item, payload.engineer, actorId);
    return { item, comment: `Assigned to ${item.engineer.name} for review. The draft is ${Object.keys(item.drafts || {}).join(", ") || item.draft.kind}.` };
  }
  if (action === "decide") {
    const item = decideReview(payload.item, payload.decision, actorId);
    const comment = item.status === "approved" ? (item.kind === "package" ? "Approved. The package can be issued." : "Approved.") : "Sent back. The draft needs another pass.";
    return { item, comment };
  }
  if (action === "issue") {
    const item = issuePackage(payload.item, actorId, payload.evidence);
    return { item, comment: "Issued by the project team. Peetu did not send it." };
  }
  throw new Error("Peetu does not know that action.");
}

function money(value, currency = "EUR") {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "unknown value";
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function eventsFromText(text, account) {
  const events = [];
  const pattern = /^Event:\s*(deadline|tender|decision)\s*\|\s*(\d{4}-\d{2}-\d{2})\s*\|\s*(.+)$/gim;
  let match;
  while ((match = pattern.exec(String(text || "")))) {
    events.push({
      id: `${account || "account"}-${match[2]}-${events.length}`,
      account: account || "Account",
      kind: match[1].toLowerCase(),
      at: match[2],
      text: match[3].trim(),
    });
  }
  return events;
}

function accountFromText(text, item) {
  const open = fieldValues(text, "Open").map((summary) => ({ summary, open: true }));
  const linked = (item.linked || []).filter((entry) => !entry.done).map((entry) => ({ summary: `${entry.key} ${entry.summary} (${entry.status})`, open: true }));
  return {
    name: item.client,
    status: fieldValue(text, "Status") || item.summary || item.scope || "",
    items: [...open, ...linked],
    raise: fieldValues(text, "Raise"),
    pages: fieldValues(text, "Page").map((title) => ({ title })),
  };
}

function fieldValues(description, label) {
  return [...String(description || "").matchAll(new RegExp(`^${label}:[ \\t]*(.+)$`, "gim"))].map((match) => match[1].trim()).filter(Boolean);
}

function fieldValue(description, label) {
  return fieldValues(description, label)[0] || "";
}

function amount(text) {
  const match = String(text || "").replace(/[, ]/g, "").match(/(\d+(?:\.\d+)?)(m|million|bn|billion)?/i);
  if (!match) return 0;
  const unit = (match[2] || "").toLowerCase();
  return Math.round(Number(match[1]) * (unit.startsWith("b") ? 1e9 : unit ? 1e6 : 1));
}

function requirementsFrom(description) {
  return fieldValues(description, "Requirement").map((line) => {
    const [item, state, ...detail] = line.split("|").map((part) => part.trim());
    const met = /^(met|yes)$/i.test(state || "");
    return { item, met, detail: detail.join(" ") || (state ? "" : "no evidence recorded") };
  });
}

function parseWorkItem(issue) {
  const labels = issue.labels || [];
  const description = issue.description || "";
  const labelled = (prefix) => labels.find((label) => label.startsWith(`${prefix}-`))?.slice(prefix.length + 1) || "";
  const region = labelled("region") || fieldValue(description, "Region");
  const regionKey = region.toLowerCase().replace(/\s+/g, "-");
  const inputs = {};
  for (const [key, label] of INPUT_LABELS) {
    const raw = fieldValue(description, label);
    if (raw && Number.isFinite(Number(raw))) inputs[key] = Number(raw);
  }
  return {
    id: issue.key,
    key: issue.key,
    issueId: issue.issueId || "",
    kind: labelled("kind") || "pursuit",
    client: fieldValue(description, "Client") || issue.summary || issue.key,
    scope: fieldValue(description, "Scope") || issue.summary || "",
    sector: (labelled("sector") || fieldValue(description, "Sector")).toLowerCase(),
    region: REGION_FROM_LABEL[regionKey] || region,
    value: Number(labelled("value")) || amount(fieldValue(description, "Value")),
    currency: fieldValue(description, "Currency") || "EUR",
    deadline: labelled("deadline") || fieldValue(description, "Deadline"),
    classified: labels.includes("classified") || /^yes$/i.test(fieldValue(description, "Classified")),
    requirements: requirementsFrom(description),
    method: fieldValue(description, "Method"),
    inputs,
    components: fieldValue(description, "Components").split("|").map((part) => part.trim()).filter(Boolean),
    diagramKind: fieldValue(description, "Diagram") || "single-line",
    systems: fieldValue(description, "Systems").split("|").map((part) => part.trim()).filter(Boolean),
    summary: issue.summary || issue.key,
    description,
    linked: issue.linked || [],
    status: "draft",
    draft: null,
  };
}

export {
  requestTarget,
  requestNotice,
  pageReaction,
  linkedRequests,
  DEFAULT_CRITERIA,
  inputConflicts,
  sourceComment,
  clientFor,
  changesFromJira,
  pursuitFromIdea,
  PEETU_ID,
  METHODS,
  screen,
  screenComment,
  assessBid,
  bidComment,
  prepareBrief,
  briefComment,
  monitorAccounts,
  monitorComment,
  draftDiagram,
  diagramComment,
  runCalculation,
  calculationComment,
  submitForReview,
  decideReview,
  issuePackage,
  attachDraft,
  money,
  parseWorkItem,
  accountFromText,
  eventsFromText,
  gather,
  forModel,
  run,
};
