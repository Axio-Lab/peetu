import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../../lib/utils";
import { Spinner } from "./spinner";

export type DropdownOption = { value: string; label: string; icon?: ReactNode };

const EMPTY_LABEL = "No records exist";

type DropdownProps = {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  label?: string;
  hint?: string;
  placeholder?: string;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
};

export function Dropdown({
  value,
  options,
  onChange,
