import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

export function Button({
  className,
  variant = "default",
  type = "button",
  loading = false,
  disabled,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "secondary" | "ghost" | "destructive";
  loading?: boolean;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50",
        variant === "default" && "bg-primary text-primary-foreground hover:bg-[#164a83]",
        variant === "secondary" && "border border-input bg-card text-foreground hover:bg-accent",
        variant === "ghost" && "hover:bg-accent",
