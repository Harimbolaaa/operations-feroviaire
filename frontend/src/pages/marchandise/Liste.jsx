import { useMemo, useState } from "react";
import { AlertTriangle, Banknote, CheckCircle2, History, Package, Scale, Trash2 } from "lucide-react";
import api from "../../api";
import { useApi } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import { paramsFiltres } from "../../utils/marchandises";
import ExpeditionsTable from "../../components/ExpeditionsTable";
import FiltresDate from "../../components/FiltresDate";
import Pagination from "../../components/Pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const LIMIT = 50;

// Liste en consultation seule de toutes les expéditions, filtrable par date, mois et année.
// purge : affiche le bouton « Supprimer » qui efface tout l'historique d'un seul coup.
export default function Liste({ titre, purge = false }) {
  const [filters, setFilters] = useState({ date: "", mois: "", annee: "" });
  const [page, setPage] = useState(1);
  const [confirmPurge, setConfirmPurge] = useState(false);

  const changer = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const params = useMemo(() => ({ limit: LIMIT, page, ...paramsFiltres(filters) }), [filters, page]);
  const { data, loading, error, reload } = useApi("/marchandises", params);
  const [message, setMessage] = useState("");
  const [erreurPurge, setErreurPurge] = useState("");
  const rows = data?.rows || [];
  const total = data?.total || 0;

  // Purge globale : confirmation sécurisée via saisie de SUPPRIMER.
  const purger = async () => {
    setMessage("");
    setErreurPurge("");
    try {
      await api.delete("/factures");
      setMessage("Historique supprimé.");
      setPage(1);
      reload();
    } catch (e) {
      setErreurPurge(e.response?.data?.error || "Suppression impossible.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2.5">
          {purge ? (
            <History className="size-6 text-primary shrink-0" />
          ) : (
            <Package className="size-6 text-primary shrink-0" />
          )}
          <h1 className="text-xl font-bold tracking-tight text-foreground">{titre}</h1>
        </div>
        {purge && (
          <Button
            size="sm"
            variant="destructive"
            onClick={() => setConfirmPurge(true)}
            disabled={total === 0}
          >
            <Trash2 className="size-4" />
            Supprimer tout l'historique
          </Button>
        )}
      </div>

      {message && (
        <Alert variant="success">
          <CheckCircle2 />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}
      {erreurPurge && (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>{erreurPurge}</AlertDescription>
        </Alert>
      )}

      <FiltresDate filters={filters} onChange={changer} />

      <Card>
        <CardContent className="pt-5 space-y-4">
          {error && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border rounded-lg border border-border bg-muted/30">
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Package className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {total.toLocaleString("fr-FR")}
                </div>
                <div className="text-xs text-muted-foreground">Expéditions</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Scale className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {formatNombre(data?.totalPoids)}
                </div>
                <div className="text-xs text-muted-foreground">Poids total (kg)</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Banknote className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {formatNombre(data?.totalMontant)}
                </div>
                <div className="text-xs text-muted-foreground">Montant total (Ar)</div>
              </div>
            </div>
          </div>

          <ExpeditionsTable rows={rows} loading={loading} />
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmPurge}
        onOpenChange={setConfirmPurge}
        title="Supprimer TOUT l'historique ?"
        description="Toutes les factures et toutes les expéditions seront définitivement effacées. Cette action est irréversible."
        confirmLabel="Tout supprimer"
        requireText="SUPPRIMER"
        onConfirm={purger}
      />
    </div>
  );
}
