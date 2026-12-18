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
