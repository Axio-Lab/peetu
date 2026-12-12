import test from "node:test";
import assert from "node:assert/strict";
import {
  assessBid,
  bidComment,
  decideReview,
  draftDiagram,
  issuePackage,
  monitorAccounts,
  accountFromText,
  eventsFromText,
  parseWorkItem,
  prepareBrief,
  run,
  runCalculation,
  screen,
  screenComment,
  submitForReview,
} from "../src/engine.mjs";
import { firm } from "./fixtures/firm.mjs";

const day = "2026-12-14";

test("screener shortlists the firm's sectors and names the client, scope, deadline, and why", () => {
  const rows = screen(firm.opportunities, firm.criteria, day);
