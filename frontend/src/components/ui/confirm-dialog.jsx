import { useState } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// Remplace window.confirm / window.prompt par un Dialog shadcn accessible.
export function ConfirmDialog({
  open,
  onOpenChange,
  title = "Confirmer l'action",
  description,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  destructive = true,
  requireText = "",
  onConfirm,
}) {
  const [typed, setTyped] = useState("");
  const valid = !requireText || typed === requireText;

  const handleOpenChange = (next) => {
    if (!next) setTyped("");
    onOpenChange(next);
  };

  const handleConfirm = async () => {
    if (!valid) return;
    setTyped("");
    onOpenChange(false);
    await onConfirm?.();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className={destructive ? "size-5 text-destructive" : "size-5 text-primary"} />
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {requireText && (
          <div className="space-y-2">
            <Label htmlFor="confirm-required-input">
              Tapez <span className="font-mono font-semibold text-foreground">{requireText}</span> pour confirmer
            </Label>
            <Input
              id="confirm-required-input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireText}
              autoFocus
            />
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
            <X className="size-4" />
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            disabled={!valid}
            onClick={handleConfirm}
          >
            {destructive && <Trash2 className="size-4" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
