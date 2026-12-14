import { useId } from "react";
import type { SelectFieldProps } from "@/types/util";
import { Label } from "./ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

export default function SelectField({
  label,
  value,
  onChange,
  options,
}: SelectFieldProps) {
  const id = useId();
  if (options.length === 0) return null;
  const isDisabled = options.length < 2;

  return (
    <fieldset className="group relative min-w-0" disabled={isDisabled}>
      <Label
        htmlFor={id}
        className="mb-2 text-xs font-medium text-muted-foreground"
      >
        {label}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={isDisabled}>
        <SelectTrigger
          id={id}
          name={id}
          className="h-10 w-full rounded-md border-input bg-background dark:bg-background px-3 shadow-none focus-visible:border-ring focus-visible:ring-ring/25"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </fieldset>
  );
}
