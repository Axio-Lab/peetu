import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as ToggleGroup from "@radix-ui/react-toggle-group";
import { Check, Plus } from "lucide-react";
import { cn } from "../../lib/utils";

export const TabsRoot = TabsPrimitive.Root;

// Section navigation inside a page. The underline marks where you are, like a drawing's sheet tabs.
export function TabsList({ className, ...props }: TabsPrimitive.TabsListProps) {
  return <TabsPrimitive.List className={cn("flex w-full gap-1 overflow-x-auto border-b border-border", className)} {...props} />;
}

export function TabsTrigger({ className, ...props }: TabsPrimitive.TabsTriggerProps) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap px-3 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        "after:absolute after:inset-x-3 after:bottom-[-1px] after:h-0.5 after:rounded-full after:bg-transparent data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:after:bg-ink",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: TabsPrimitive.TabsContentProps) {
  return <TabsPrimitive.Content className={cn("pt-4 focus-visible:outline-none", className)} {...props} />;
}

export function Count({ value }: { value: number }) {
  return <span className={cn("min-w-6 rounded-md px-1.5 text-center text-xs tabular-nums", value ? "bg-ink text-card" : "bg-secondary text-muted-foreground")}>{value}</span>;
}

// A single choice between lists, such as the review queues.
export function Tabs({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; count?: number }[];
  onChange: (value: string) => void;
}) {
  return (
    <TabsRoot value={value} onValueChange={onChange}>
      <TabsList aria-label={label}>
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            {option.label}
            {option.count === undefined ? null : <Count value={option.count} />}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}

// Several choices at once, such as the sectors the firm bids for.
export function MultiTabs({
  label,
  values,
  options,
  onToggle,
}: {
  label: string;
  values: string[];
  options: { value: string; label: string }[];
  onToggle: (value: string) => void;
}) {
  const id = `${label.toLowerCase().replace(/\W+/g, "-")}-choices`;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium" id={id}>
        {label}
      </span>
      <ToggleGroup.Root
        type="multiple"
        aria-labelledby={id}
        value={values}
        onValueChange={(next) => {
          const changed = next.find((entry) => !values.includes(entry)) || values.find((entry) => !next.includes(entry));
          if (changed) onToggle(changed);
        }}
        className="flex flex-wrap gap-2"
      >
        {options.map((option) => (
          <ToggleGroup.Item
            key={option.value}
            value={option.value}
            className={cn(
              "inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              "border-input bg-card text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-secondary",
              "data-[state=on]:border-ink data-[state=on]:bg-secondary data-[state=on]:text-foreground",
            )}
          >
            {values.includes(option.value) ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
            {option.label}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}
