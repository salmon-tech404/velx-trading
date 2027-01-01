import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "danger" | "neutral" | "outline";
  size?: "xs" | "sm" | "md";
}

export function Badge({ className, variant = "default", size = "sm", children, ...props }: BadgeProps) {
  const variantStyles = {
    default: "bg-brand-yellow/15 text-brand-yellow border-brand-yellow/30 font-bold",
    success: "bg-financial-up/15 text-financial-up border-financial-up/30 font-bold",
    danger: "bg-financial-down/15 text-financial-down border-financial-down/30 font-bold",
    neutral: "bg-muted text-muted-foreground border-border font-medium",
    outline: "bg-transparent text-foreground border-border font-medium",
  }[variant];

  const sizeStyles = {
    xs: "px-1.5 py-0.2 rounded-full text-2xs",
    sm: "px-2 py-0.5 rounded-full text-2xs",
    md: "px-2.5 py-1 rounded-full text-xs",
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-pill border select-none transition-colors whitespace-nowrap shrink-0",
        variantStyles,
        sizeStyles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
