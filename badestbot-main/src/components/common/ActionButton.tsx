import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost";

const base =
  "inline-flex items-center justify-center rounded-full text-sm font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  secondary: "border border-input bg-background text-foreground hover:bg-accent",
  ghost:
    "text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-offset-0",
};

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  /** Smaller pill used for header/nav actions. */
  compact?: boolean;
};

/** The pill button used across the app. */
export function ActionButton({
  variant = "primary",
  compact = false,
  className,
  type = "button",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={cn(
        base,
        variants[variant],
        compact ? "min-h-9 px-3 text-xs" : "min-h-11 px-5 py-2.5",
        className,
      )}
      {...props}
    />
  );
}
