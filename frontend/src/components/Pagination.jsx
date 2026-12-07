import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

// Navigation entre les pages d'une liste. Ne s'affiche pas s'il n'y a qu'une page.
export default function Pagination({ page, limit, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  const debut = (page - 1) * limit + 1;
  const fin = Math.min(page * limit, total);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs text-muted-foreground tabular-nums">
      <span>
        {debut}–{fin} sur {total.toLocaleString("fr-FR")}
      </span>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft className="size-3.5" />
          Précédent
        </Button>
        <span className="px-1 font-medium text-foreground">
          Page {page} / {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Suivant
          <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}
