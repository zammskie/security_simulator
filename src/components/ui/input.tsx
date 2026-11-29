import type { InputHTMLAttributes, SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export function TextInput({
  className,
  pill = false,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  pill?: boolean;
}) {
  return (
    <input
      className={cn(
        "min-h-11 w-full border border-line bg-surface px-4 py-2.5 text-[15px] text-fg placeholder:text-fg-subtle transition-colors focus:border-brand focus:outline-none disabled:cursor-not-allowed disabled:opacity-60",
        pill ? "rounded-full bg-surface-2 border-transparent focus:bg-surface" : "rounded-xl",
        className,
      )}
      {...rest}
    />
  );
}

export function SelectField({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "min-h-11 w-full cursor-pointer rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium text-fg transition-colors focus:border-brand focus:outline-none disabled:opacity-60",
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}
