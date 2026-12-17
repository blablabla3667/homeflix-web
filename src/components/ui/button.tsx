import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "quiet" | "danger";

export function Button({
  variant = "primary",
  className = "",
  children,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button type={type} className={`hf-button hf-button--${variant} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}

export function IconButton({
  className = "",
  children,
  type = "button",
  "aria-label": ariaLabel,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; "aria-label": string }) {
  return (
    <button type={type} aria-label={ariaLabel} className={`hf-icon-button ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}
