import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "buy" | "sell" | "secondary" | "ghost" | "outline";
  size?: "xs" | "sm" | "md" | "lg";
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", fullWidth = false, type = "button", disabled, children, ...props }, ref) => {
    const variantStyles = {
      primary: "bg-brand-yellow text-[#181A20] hover:bg-brand-yellow-hover active:bg-brand-yellow-active shadow-subtle hover:shadow-glow-yellow font-bold",
      buy: "bg-financial-up text-white hover:brightness-110 active:brightness-95 shadow-subtle hover:shadow-glow-green font-bold",
      sell: "bg-financial-down text-white hover:brightness-110 active:brightness-95 shadow-subtle hover:shadow-glow-red font-bold",
      secondary: "bg-muted text-foreground hover:bg-muted/80 border border-border font-semibold",
      ghost: "bg-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60 font-medium",
      outline: "bg-transparent text-foreground hover:bg-muted/50 border border-border font-semibold",
    }[variant];

    const sizeStyles = {
      xs: "px-2.5 py-1 text-2xs min-h-[28px]",
      sm: "px-3 py-1.5 text-xs min-h-[34px]",
      md: "px-4 py-2 text-xs font-semibold min-h-[40px]",
      lg: "px-5 py-2.5 text-sm font-bold min-h-[44px]", // WCAG AA Touch friendly 44px
    }[size];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled}
        className={cn(
          "rounded-pill inline-flex items-center justify-center gap-1.5 transition-all duration-150 cursor-pointer select-none",
          "active:scale-95 disabled:opacity-50 disabled:pointer-events-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          variantStyles,
          sizeStyles,
          fullWidth && "w-full",
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
