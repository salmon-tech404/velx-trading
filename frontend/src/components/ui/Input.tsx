import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  prefixNode?: React.ReactNode;
  suffixNode?: React.ReactNode;
  isPill?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, prefixNode, suffixNode, isPill = false, disabled, ...props }, ref) => {
    return (
      <div
        className={cn(
          "relative flex items-center bg-background border border-border transition-all duration-150",
          isPill ? "rounded-pill" : "rounded-card-sm",
          "focus-within:border-brand-yellow focus-within:ring-1 focus-within:ring-brand-yellow",
          disabled && "opacity-50 pointer-events-none bg-muted/40",
          "min-h-[36px] sm:min-h-[38px] px-2.5 py-1"
        )}
      >
        {prefixNode && <div className="shrink-0 mr-1.5 text-muted-foreground select-none">{prefixNode}</div>}
        <input
          ref={ref}
          disabled={disabled}
          className={cn(
            "w-full bg-transparent text-foreground placeholder:text-muted-foreground/60 outline-none text-xs font-medium tabular-nums",
            className
          )}
          {...props}
        />
        {suffixNode && <div className="shrink-0 ml-1.5 text-muted-foreground select-none text-2xs font-sans tabular-nums">{suffixNode}</div>}
      </div>
    );
  }
);

Input.displayName = "Input";
