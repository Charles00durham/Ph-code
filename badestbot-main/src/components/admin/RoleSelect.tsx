import { ROLE_OPTIONS, isRole, type Role } from "@/lib/users";
import { cn } from "@/lib/utils";

type Props = {
  value: Role;
  onChange: (role: Role) => void;
  id?: string;
  label: string;
  /** Hide the label visually but keep it for screen readers. */
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
};

/** Reusable role picker used by every account-management surface. */
export function RoleSelect({
  value,
  onChange,
  id,
  label,
  hideLabel = false,
  disabled,
  className,
}: Props) {
  return (
    <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => {
          if (isRole(e.target.value)) onChange(e.target.value);
        }}
        className={cn(
          "min-h-9 rounded-full border border-input bg-background px-3 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
          className,
        )}
      >
        {ROLE_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}
