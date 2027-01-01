import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "sm" | "md" | "lg";
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "md", children, ...props }, ref) => {
    const radiusStyle = {
      sm: "rounded-card-sm",
      md: "rounded-card-md",
      lg: "rounded-card-lg",
    }[variant];

    return (
      <div
        ref={ref}
        className={cn(
          "bg-card/90 backdrop-blur-md border border-border/80 text-card-foreground shadow-subtle transition-all",
          radiusStyle,
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex items-center justify-between shrink-0 p-3 sm:p-4 pb-2", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("text-xs sm:text-sm font-bold tracking-tight text-foreground flex items-center gap-1.5", className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-2xs text-muted-foreground", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-3 sm:p-4 pt-1 flex-1 min-h-0", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-3 sm:p-4 pt-2 border-t border-border/60 shrink-0", className)} {...props}>
      {children}
    </div>
  );
}
