import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition duration-200 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[1.15em] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-text text-ground hover:bg-white",
        glass: "border bg-white/8 backdrop-blur-md hover:bg-white/16",
        ghost: "text-muted hover:bg-white/8 hover:text-text",
        danger: "border border-danger/40 text-danger hover:bg-danger/12",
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
