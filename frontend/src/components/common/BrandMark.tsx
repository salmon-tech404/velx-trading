import { cn } from "@/lib/utils";

export function BrandMark({
  className = "h-6 w-6",
}: {
  className?: string;
}) {
  return (
    <img
      src="/logo.jpg"
      alt="Veltrix Trading Logo"
      className={cn("rounded-full object-cover shrink-0 select-none", className)}
    />
  );
}
