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
  return text.split(KEY_PATTERN).map((part, index) => {
    if (!(index % 2)) return part;
    return link ? (
      <OpenLink key={`${offset}-${index}`} url={`/browse/${part}`}>
        <Key>{part}</Key>
      </OpenLink>
    ) : (
      <Key key={`${offset}-${index}`}>{part}</Key>
    );
  });
}

// "Client request: RFI-4 …" reads as a source type and the source itself, like the Confluence lines.
function ListItem({ text }: { text: string }) {
  const label = text.match(/^(Client request|Assets|Discovery idea|Linked work|Goal|Teamwork Graph|Not read):\s+(.+)$/);
  if (!label || /\shttps?:\/\/\S+$/.test(text)) return <Inline text={text} />;
  return (
    <>
      <span className="text-muted-foreground">{label[1]}: </span>
      <Inline text={label[2]} keys={label[1] !== "Assets"} />
    </>
  );
}

export function FormattedText({ text }: { text: string }) {
  const blocks = parseDraft(text);
  return (
    <div className="flex max-w-prose flex-col gap-3 text-sm [overflow-wrap:anywhere]">
      {blocks.map((block, index) => {
        if (block.kind === "heading") return <h4 key={index} className="mt-2 font-medium first:mt-0">{block.text}</h4>;
        if (block.kind === "result")
          return (
            <p key={index} className="flex items-baseline gap-3 rounded-md bg-secondary px-4 py-3">
              <span className="text-muted-foreground">{block.label}</span>
              <span className="text-xl font-medium tabular-nums">
                <Inline text={block.value} />
              </span>
            </p>
          );
        if (block.kind === "pairs")
          return (
            <dl key={index} className="grid grid-cols-[minmax(6rem,max-content)_1fr] gap-x-4 gap-y-1">
              {block.pairs.map((pair) => (
                <div key={pair.label} className="contents">
                  <dt className="text-muted-foreground">{pair.label}</dt>
                  <dd className="tabular-nums">
                    <Inline text={pair.value} />
                  </dd>
                </div>
              ))}
            </dl>
          );
        if (block.kind === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={index} className={`flex flex-col gap-1 pl-5 tabular-nums ${block.ordered ? "list-decimal" : "list-disc marker:text-muted-foreground"}`}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  <ListItem text={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={index} className="text-pretty">
            <Inline text={block.text} />
          </p>
        );
      })}
    </div>
  );
}
