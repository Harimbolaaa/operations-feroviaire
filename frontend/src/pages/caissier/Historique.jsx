import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Banknote, Calendar, History, Search, Ticket, User, Users } from "lucide-react";
import api from "../../api";
import { useApi, useDebounce } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import Pagination from "../../components/Pagination";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const LIMIT = 50;

export default function Historique() {
  const [filters, setFilters] = useState({ from: "", to: "", nom: "", caissier: "" });
  const [page, setPage] = useState(1);
  const [caissiers, setCaissiers] = useState([]);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  // Les filtres s'appliquent dès la saisie, comme sur la page d'ajout.
  const changer = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };
  const nom = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page };
    if (filters.from) p.from = filters.from;
    if (filters.to) p.to = filters.to;
    if (filters.caissier) p.caissier = filters.caissier;
    if (nom.trim()) p.nom = nom.trim();
    return p;
  }, [filters.from, filters.to, filters.caissier, nom, page]);

  // Le serveur renvoie une page de lignes et les totaux de toute la sélection.
  const { data, loading, error } = useApi("/passagers", params);
  const rows = data?.rows || [];
  const total = data?.total || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <History className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">Historique des réservations</h1>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground" />
                Du
              </Label>
              <Input
                type="date"
                value={filters.from}
                max={filters.to || undefined}
                onChange={(e) => changer({ from: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground" />
                Au
              </Label>
              <Input
                type="date"
                value={filters.to}
                min={filters.from || undefined}
                onChange={(e) => changer({ to: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Search className="size-3.5 text-muted-foreground" />
                Nom du passager ou téléphone
              </Label>
              <Input
                value={filters.nom}
                onChange={(e) => changer({ nom: e.target.value })}
                placeholder="Rechercher..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <User className="size-3.5 text-muted-foreground" />
                Caissier
              </Label>
              <Select value={filters.caissier} onChange={(e) => changer({ caissier: e.target.value })}>
                <option value="">Tous</option>
                {caissiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {error && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border rounded-lg border border-border bg-muted/30">
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Ticket className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {total.toLocaleString("fr-FR")}
                </div>
                <div className="text-xs text-muted-foreground">Réservations</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Users className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {formatNombre(data?.totalPassagers)}
                </div>
                <div className="text-xs text-muted-foreground">Total passagers</div>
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
                <div className="text-xs text-muted-foreground">Bilan (montant total)</div>
              </div>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Nom passager</TableHead>
                <TableHead>Départ</TableHead>
                <TableHead>Arrivée</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead>Tarif</TableHead>
                <TableHead className="text-right">Nombre</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Caissier</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                    {loading ? "Chargement..." : "Aucune réservation pour ces critères."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs whitespace-nowrap">{r.date?.slice(0, 10)}</TableCell>
                  <TableCell className="font-mono text-xs">{r.heure || "-"}</TableCell>
                  <TableCell className="font-medium">{r.nom_passager || "-"}</TableCell>
                  <TableCell>{r.gare_depart_nom || "-"}</TableCell>
                  <TableCell>{r.gare_arrivee_nom || "-"}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.zone_numero ? `Zone ${r.zone_numero}` : "-"}</TableCell>
                  <TableCell>{r.tarif_categorie || "-"}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{r.nombre}</TableCell>
                  <TableCell className="text-right font-mono font-medium tabular-nums whitespace-nowrap">
                    {formatNombre(r.montant)}
                  </TableCell>
                  <TableCell>{r.caissier_nom || "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>
    </div>
  );
}
