import { cn } from "@/lib/utils";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  /** Visually hidden label text tied to the input id. */
  label: string;
};

/** Rounded input with an sr-only label, used by the inline forms. */
export function PillInput({ label, id, className, ...props }: Props) {
  return (
    <>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        className={cn(
          "min-h-11 w-full rounded-full border border-input bg-background px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-shadow duration-200 focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        {...props}
      />
    </>
  );
}
