import { X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useJobster } from "@/lib/useJobster";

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
  const ref = useRef<HTMLDialogElement>(null);
  const label = useId();

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog ref={ref} className={variant} onCancel={onClose} aria-labelledby={label}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
      }}>
      <header className="dialog-heading">
        <h2 id={label}>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="Close"><X /></button>
      </header>
      <ErrorNotice />
      {children}
    </dialog>
  );
}

export function Switch({ checked, onChange, disabled, label }: {
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button type="button" role="switch" className="switch" disabled={disabled}
      aria-checked={checked} onClick={onChange}>{label}<span aria-hidden="true" /></button>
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
