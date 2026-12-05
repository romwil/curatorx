import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { dismissToast, toast } from "../lib/toast";

type UndoToastProps = {
  message?: ReactNode;
  undoLabel?: string;
  onUndo?: () => void;
  onDismiss?: () => void;
};

const UNDO_TOAST_ID = "undo-toast";

/**
 * Short-lived undo (e.g. after deleting a chat thread), shown in the one toast
 * stack. The caller owns the timing, so the toast stays until it is cleared.
 */
export default function UndoToast({ message, undoLabel = "Undo", onUndo, onDismiss }: UndoToastProps) {
  const undoRef = useRef(onUndo);
  const dismissRef = useRef(onDismiss);
  useLayoutEffect(() => {
    undoRef.current = onUndo;
    dismissRef.current = onDismiss;
  });
  const hasUndo = Boolean(onUndo);

  useEffect(() => {
    if (!message) return undefined;
    toast({
      id: UNDO_TOAST_ID,
      text: message,
      sticky: true,
      actionLabel: hasUndo ? undoLabel : undefined,
      onAction: () => undoRef.current?.(),
      onClose: () => dismissRef.current?.(),
      testId: "undo-toast",
      actionTestId: "undo-toast-undo",
      closeTestId: "undo-toast-dismiss",
    });
    return () => dismissToast(UNDO_TOAST_ID);
  }, [message, undoLabel, hasUndo]);

  return null;
}
