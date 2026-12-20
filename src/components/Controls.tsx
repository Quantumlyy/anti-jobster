import { X, type LucideIcon } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useJobster } from "@/lib/useJobster";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Switch as Toggle } from "./ui/switch";

export function ErrorNotice() {
  const { error, clearError } = useJobster();
  if (!error) return null;
  return <div role="alert" className="error-notice">{error}
    <button className="icon-button" onClick={clearError} aria-label="Dismiss error"><X /></button>
  </div>;
}

export function Modal({ title, children, onClose, variant = "" }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  variant?: string;
}) {
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className={`modal ${variant}`} aria-describedby={undefined} showCloseButton={false}
        onOpenAutoFocus={() => {
          const active = document.activeElement;
          opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          if (document.querySelector('[role="dialog"]')) return;
          const trigger = opener.current;
          if (trigger?.isConnected && !trigger.matches(":disabled")) trigger.focus({ preventScroll: true });
          if (document.activeElement === document.body) {
            const fallback = document.querySelector<HTMLElement>(".reading .brief-back button, .compare:not(.reading) .selected .result-main")
              ?? document.querySelector<HTMLElement>("main button:not(:disabled)") ?? document.querySelector<HTMLElement>(".brand-button");
            fallback?.focus();
          }
        }}>
        <DialogHeader className="dialog-heading">
          <DialogTitle>{title}</DialogTitle>
          <DialogClose aria-label="Close"><X /></DialogClose>
        </DialogHeader>
        <ErrorNotice />
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Switch({ checked, onChange, disabled, label }: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <label className="switch">{label}
      <Toggle aria-label={label} checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

export function Empty({ icon: Icon, title, text, children }: {
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <section className="empty">
      <Icon />
      <h2>{title}</h2>
      <p>{text}</p>
      {children}
    </section>
  );
}
