import { cn } from "@/lib/utils";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-2xl font-black tracking-tight lowercase", className)} aria-label="Aurevo">
      aurevo<span className="text-gold">.</span>
    </span>
  );
}
