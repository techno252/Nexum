import { cn } from "@/lib/utils";
import { getProvider } from "@/providers";

/** Lit when the viewer has the service, dimmed when they don't. */
export function ProviderBadge({ id, lit = true, size = "sm" }: { id: string; lit?: boolean; size?: "sm" | "md" | "lg" }) {
  const provider = getProvider(id);
  if (!provider) return null;
  return (
    <span
      title={provider.name}
      style={lit ? { background: provider.color, color: provider.ink } : undefined}
      className={cn(
        "inline-grid shrink-0 place-items-center font-bold tracking-tight",
        lit && "shadow-[inset_0_1px_0_#ffffff38,inset_0_-1px_0_#0000002e,0_1px_2px_#0006]",
        size === "sm" && "size-[22px] rounded-[6px] text-[10px]",
        size === "md" && "size-9 rounded-[10px] text-sm",
        size === "lg" && "size-13 rounded-2xl text-lg",
        !lit && "bg-white/12 text-muted",
      )}
    >
      <span aria-hidden>{provider.mark}</span>
      <span className="sr-only">{provider.name}</span>
    </span>
  );
}
