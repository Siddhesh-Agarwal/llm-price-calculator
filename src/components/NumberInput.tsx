import { useId } from "react";
import type { NumberInputProps } from "@/types/util";
import { Field, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

export default function NumberInput({
  label,
  value,
  onChange,
  min = 0,
  suffix,
}: NumberInputProps) {
  const id = useId();

  return (
    <Field className="gap-2">
      <FieldLabel
        htmlFor={id}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
      </FieldLabel>
      <div className="relative">
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          type="number"
          min={min}
          inputMode="numeric"
          className="h-10 rounded-md border-input bg-background dark:bg-background pr-3 font-mono text-base tabular-nums shadow-none [appearance:textfield] focus-visible:border-ring focus-visible:ring-ring/25 sm:pr-20 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {suffix ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-3 hidden items-center text-xs text-muted-foreground sm:flex"
          >
            {suffix}
          </span>
        ) : null}
      </div>
    </Field>
  );
}
