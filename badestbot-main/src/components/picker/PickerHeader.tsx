import { ActionButton } from "@/components/common/ActionButton";
import { ThemeToggle } from "@/components/ThemeToggle";

type Props = {
  showAdmin: boolean;
  onAdmin: () => void;
  onSignOut: () => void;
};

/** Logo plus account actions shown at the top of the picker. */
export function PickerHeader({ showAdmin, onAdmin, onSignOut }: Props) {
  return (
    <header className="text-center">
      <img
        src="/logo.png"
        alt="Badbot"
        width={320}
        height={80}
        className="mx-auto h-auto w-full max-w-[220px] sm:max-w-[260px]"
      />
      <nav aria-label="Account" className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {showAdmin && (
          <ActionButton variant="ghost" compact onClick={onAdmin}>
            Admin
          </ActionButton>
        )}
        <ActionButton variant="ghost" compact onClick={onSignOut}>
          Sign out
        </ActionButton>
        <ThemeToggle />
      </nav>
    </header>
  );
}
