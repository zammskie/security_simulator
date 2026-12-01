import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { cn } from "../../lib/cn";

export type ButtonVariant =
  | "primary"
  | "navy"
  | "accent"
  | "secondary"
  | "danger"
  | "ghost";

export type ButtonSize = "sm" | "md" | "lg";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-brand-ink border border-brand hover:bg-brand-hover shadow-xs",
  navy:
    "bg-[#0E1330] text-white border border-[#0E1330] hover:bg-[#18204A] dark:bg-brand dark:border-brand dark:hover:bg-brand-hover",
  accent:
    "bg-accent text-accent-ink border border-accent hover:bg-accent-hover",
  secondary:
    "bg-surface text-fg border border-line hover:border-brand hover:text-brand",
  danger:
    "bg-danger-fg text-white border border-danger-fg hover:opacity-92",
  ghost:
    "bg-transparent text-fg-muted border border-transparent hover:bg-surface-2 hover:text-fg",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-xs rounded-full",
  md: "min-h-11 px-5 text-sm rounded-full",
  lg: "min-h-[52px] px-6 text-[15px] rounded-2xl",
};

export function buttonClassName({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
}): string {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth && "w-full",
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      className={buttonClassName({ variant, size, fullWidth, className })}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  onClick,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={buttonClassName({ variant, size, fullWidth, className })}
    >
      {children}
    </Link>
  );
}
