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
