import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition duration-200 ease-out active:scale-[0.96] active:duration-75 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-text text-ground shadow-[inset_0_1px_0_#fff,0_1px_2px_#0008,0_6px_20px_-8px_#fff3] hover:bg-white hover:shadow-[inset_0_1px_0_#fff,0_1px_2px_#0008,0_10px_28px_-8px_#fff5]",
        glass: "border bg-white/8 shadow-[inset_0_1px_0_#ffffff12] backdrop-blur-md hover:border-white/20 hover:bg-white/16",
        ghost: "text-muted hover:bg-white/8 hover:text-text",
        danger: "border border-danger/40 text-danger hover:border-danger/60 hover:bg-danger/12",
      },
      size: { sm: "h-9 px-4 text-sm", md: "h-11 px-5", lg: "h-13 px-7 text-base", icon: "size-11", "icon-sm": "size-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Props = React.ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean };

export function Button({ className, variant, size, asChild, type, ...props }: Props) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(button({ variant, size }), className)} type={asChild ? undefined : (type ?? "button")} {...props} />;
}
