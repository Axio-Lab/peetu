import type { ReactNode } from "react";
import { OpenLink } from "./evidence";
import { Key } from "./ui";

const URL_PATTERN = /(https?:\/\/[^\s)]+)/g;
const KEY_PATTERN = /\b([A-Z][A-Z0-9]+-\d+)\b/g;
const LABEL_PATTERN = /^([A-Z][A-Za-z ]{1,28}):\s+(.+)$/;

type Block =
  | { kind: "heading"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "pairs"; pairs: { label: string; value: string }[] }
  | { kind: "result"; label: string; value: string }
  | { kind: "paragraph"; text: string };

// Turns the plain text Peetu writes for Jira into blocks: headings, lists, labelled rows, and paragraphs.
export function parseDraft(text: string): Block[] {
  const blocks: Block[] = [];
  let heading = "";
  let fresh = true;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) {
      heading = "";
      fresh = true;
      continue;
    }
    const joins = !fresh;
    fresh = false;
    if (line.startsWith("- ")) {
      const item = line.slice(2);
      if (last?.kind === "list") last.items.push(item);
      else blocks.push({ kind: "list", ordered: /^steps$/i.test(heading), items: [item] });
      continue;
    }
    if (/^[A-Z][^:]{0,40}:$/.test(line)) {
      heading = line.slice(0, -1);
      blocks.push({ kind: "heading", text: heading });
      continue;
    }
    const pair = line.match(LABEL_PATTERN);
    // A label with a short value is a field; a long one is a sentence the writer started with a label.
    if (pair && !/https?:$/.test(pair[1]) && pair[2].length <= 90) {
      if (/^result$/i.test(pair[1])) {
        blocks.push({ kind: "result", label: pair[1], value: pair[2] });
        continue;
      }
      if (last?.kind === "pairs") last.pairs.push({ label: pair[1], value: pair[2] });
      else blocks.push({ kind: "pairs", pairs: [{ label: pair[1], value: pair[2] }] });
      continue;
    }
    if (last?.kind === "paragraph" && !heading && joins) last.text += ` ${line}`;
    else blocks.push({ kind: "paragraph", text: line });
  }
  return blocks;
}

// Links what can be opened: a trailing URL becomes a link on the words before it, and work item keys open in Jira.
function Inline({ text, keys = true }: { text: string; keys?: boolean }) {
  const source = text.match(/^(.*?)\s+(https?:\/\/\S+)$/);
  if (source) {
    const [, words, url] = source;
    const label = words.match(/^([A-Z][A-Za-z ]{1,28}):\s+(.+)$/);
    return label ? (
      <>
        <span className="text-muted-foreground">{label[1]}: </span>
        <OpenLink url={url}>{withKeys(label[2], false)}</OpenLink>
      </>
    ) : (
      <OpenLink url={url}>{withKeys(words, false)}</OpenLink>
    );
  }
  const parts: ReactNode[] = [];
  text.split(URL_PATTERN).forEach((part, index) => {
    if (index % 2) parts.push(<OpenLink key={index} url={part}>{part.replace(/^https?:\/\//, "")}</OpenLink>);
    else if (part) parts.push(...withKeys(part, keys && !/^Assets:/.test(text.trim()), index));
  });
  return <>{parts}</>;
}

function withKeys(text: string, link: boolean, offset = 0): ReactNode[] {
