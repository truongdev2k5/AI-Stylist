import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({
  title,
  close,
  className,
  children,
}: {
  title: string;
  close: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog className={className} aria-labelledby="dialog-title" ref={ref} onCancel={close}>
      <header>
        <h2 id="dialog-title">{title}</h2>
        <button aria-label="Đóng" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
