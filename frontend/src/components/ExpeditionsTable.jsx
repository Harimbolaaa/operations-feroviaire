import { FileText, PackageOpen } from "lucide-react";
import { formatNombre, formatDateFR } from "../utils/dates";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

// Tableau des lignes de marchandises (une ligne par article de facture ; les anciennes expéditions restent visibles).
export default function ExpeditionsTable({ rows, loading, onFacture }) {
  const actions = Boolean(onFacture);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Heure</TableHead>
          <TableHead>Facture</TableHead>
          <TableHead>Client</TableHead>
          <TableHead>Tél</TableHead>
          <TableHead>Gare de départ</TableHead>
          <TableHead>Gare d'arrivée</TableHead>
          <TableHead>Désignation</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Zone</TableHead>
          <TableHead>Sigle</TableHead>
          <TableHead className="text-right">Poids (kg)</TableHead>
          <TableHead className="text-right">Montant HT (Ar)</TableHead>
          {actions && <TableHead className="text-right">Actions</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={actions ? 14 : 13} className="h-24 text-center text-muted-foreground">
              <div className="inline-flex items-center gap-2">
                <PackageOpen className="size-4" />
                {loading ? "Chargement..." : "Aucune expédition."}
              </div>
            </TableCell>
          </TableRow>
        )}
        {rows.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="whitespace-nowrap">{formatDateFR(r.date)}</TableCell>
            <TableCell className="font-mono text-xs">{r.heure?.slice(0, 5) || "-"}</TableCell>
            <TableCell className="font-mono text-xs whitespace-nowrap">
              {r.facture_id ? "N° " + String(r.facture_id).padStart(6, "0") : "-"}
            </TableCell>
            <TableCell className="font-medium">{r.client || r.expediteur_nom || "-"}</TableCell>
            <TableCell className="font-mono text-xs">{r.tel || r.expediteur_tel || "-"}</TableCell>
            <TableCell>{r.gare_depart_nom || "-"}</TableCell>
            <TableCell>{r.gare_arrivee_nom || "-"}</TableCell>
            <TableCell>{r.nature || "-"}</TableCell>
            <TableCell>{r.type_marchandise || "-"}</TableCell>
            <TableCell className="whitespace-nowrap">{r.zone ? "Zone " + r.zone : "-"}</TableCell>
            <TableCell>{r.sigle || "-"}</TableCell>
            <TableCell className="text-right font-mono">
              {r.poids_kg === null || r.poids_kg === undefined ? "-" : formatNombre(r.poids_kg)}
            </TableCell>
            <TableCell className="text-right font-mono font-medium">
              {formatNombre(r.montant)}
            </TableCell>
            {actions && (
              <TableCell className="text-right whitespace-nowrap">
                {r.facture_id && (
                  <Button size="sm" onClick={() => onFacture(r.facture_id)}>
                    <FileText className="size-3.5" />
                    Facture
                  </Button>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
