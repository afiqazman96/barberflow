"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  confirmVariant = "danger",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  confirmVariant?: "default" | "secondary" | "outline" | "ghost" | "danger" | "success";
  onConfirm: () => unknown;
}) {
  // Tracks the confirm action in flight — the dialog used to close the
  // instant this button was clicked, before an awaited `onConfirm` (a real
  // delete/merge network call) had actually resolved, so a slow request and
  // a failed one both looked identical to "done". Now it stays open and
  // busy until the action settles.
  const [working, setWorking] = useState(false);

  async function handleConfirm() {
    setWorking(true);
    try {
      await onConfirm();
    } finally {
      setWorking(false);
      onOpenChange(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!working) onOpenChange(next);
      }}
      title={title}
      description={description}
      className="max-w-sm"
    >
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={working}>
          Cancel
        </Button>
        <Button variant={confirmVariant} onClick={handleConfirm} loading={working}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
