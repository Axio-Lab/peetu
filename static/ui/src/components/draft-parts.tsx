import type { DraftPart } from "../types";
import { FormattedText } from "./formatted-text";

export const PART_LABELS: Record<string, string> = { bid: "Bid", brief: "Brief", diagram: "Diagram", calculation: "Calculation" };

export function Output({ text }: { text: string }) {
  return <FormattedText text={text} />;
}

// One drafted section: the drawing first when there is one, then the text the engineer signs off.
export function DraftPartView({ part }: { part: DraftPart }) {
  return (
    <div className="flex flex-col gap-4">
      {part.diagram?.svg ? <div className="overflow-x-auto rounded-md bg-secondary p-4 [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: part.diagram.svg }} /> : null}
      {part.text ? <Output text={part.text} /> : null}
    </div>
  );
}
