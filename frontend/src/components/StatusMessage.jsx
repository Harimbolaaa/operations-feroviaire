import { useEffect } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Message de confirmation ou d'erreur en bas de l'écran (voir useStatus dans hooks.js).
// Un succès disparaît seul ; une erreur reste jusqu'au clic, pour laisser le temps de la lire.
export default function StatusMessage({ status, onClose }) {
  useEffect(() => {
    if (status?.type !== "success") return undefined;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [status, onClose]);

  if (!status) return null;
  const isSuccess = status.type === "success";

  return (
    <div
      role="status"
      onClick={onClose}
      className={cn(
        "status-message fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg cursor-pointer transition-all",
        isSuccess
          ? "border-emerald-600/20 bg-emerald-600 text-white"
          : "border-destructive/20 bg-destructive text-destructive-foreground"
      )}
    >
      {isSuccess ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
      <span>{status.text}</span>
      <X className="size-3.5 opacity-80 ml-1 shrink-0" />
    </div>
  );
}
