import { ActionButton } from "@/components/common/ActionButton";
import { PillInput } from "@/components/common/PillInput";

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  inputId: string;
  label: string;
  actionLabel: string;
  onAction: () => void;
  actionDisabled?: boolean;
  actionBusy?: boolean;
  actionVariant?: "primary" | "secondary";
};

/** Input + button row (name a set, bulk generate, …). */
export function InlineActionForm({
  inputId,
  label,
  actionLabel,
  onAction,
  actionDisabled,
  actionBusy,
  actionVariant = "primary",
  ...inputProps
}: Props) {
  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
      <PillInput id={inputId} label={label} {...inputProps} />
      <ActionButton
        variant={actionVariant}
        onClick={onAction}
        disabled={actionDisabled}
        aria-busy={actionBusy}
        className="shrink-0"
      >
        {actionLabel}
      </ActionButton>
    </div>
  );
}
