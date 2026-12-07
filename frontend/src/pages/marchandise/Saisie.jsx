import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  MapPin,
  PackagePlus,
  Phone,
  Plus,
  Receipt,
  Trash2,
  User,
  X,
} from "lucide-react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { aujourdhui, formatNombre } from "../../utils/dates";
import Facture from "../../components/Facture";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const heureActuelle = () => new Date().toTimeString().slice(0, 5);
const LIGNE = () => ({ designation: "", type: "", sigle: "", nombre_colis: 1, poids_kg: "" });
const VIDE = () => ({
  date: aujourdhui(),
  heure: heureActuelle(),
  gare_depart_id: "",
  gare_arrivee_id: "",
  client: "",
  tel: "",
  lignes: [LIGNE()],
});
const arrondi = (n) => Math.round(n * 100) / 100;

// Ajout d'une expédition : un client, un trajet, plusieurs articles → une facture (11 lignes par page).
export default function Saisie() {
  const [gares, setGares] = useState([]);
  const [config, setConfig] = useState({ types: [], tarifs: [], piqure: 0 });
  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [facture, setFacture] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const { status, succes, erreur, fermer } = useStatus();

  useEffect(() => {
    Promise.all([api.get("/gares?actif=1"), api.get("/factures/config")])
      .then(([g, c]) => {
        setGares(g.data);
        setConfig(c.data);
      })
      .catch((err) => erreur(messageErreur(err, "Impossible de charger les données.")));
  }, [erreur]);

  const [jour] = useState(aujourdhui);
  const params = useMemo(() => ({ date: jour }), [jour]);
  const liste = useApi("/factures", params);
  const factures = Array.isArray(liste.data) ? liste.data : [];

  // Zone du trajet : |zone départ − zone arrivée| + 1.
  const zone = useMemo(() => {
    const d = gares.find((g) => String(g.id) === String(form.gare_depart_id));
    const a = gares.find((g) => String(g.id) === String(form.gare_arrivee_id));
    if (!d || !a || !d.zone_numero || !a.zone_numero) return null;
    return Math.abs(d.zone_numero - a.zone_numero) + 1;
  }, [gares, form.gare_depart_id, form.gare_arrivee_id]);

  const piqureFixe = Number(config.piqure) || 0;
  const calcul = useMemo(() => {
    const lignes = form.lignes.map((l) => {
      const type = config.types.find((t) => t.nom === l.type);
      const tarif =
        zone && type ? config.tarifs.find((t) => t.type === type.nom && t.zone === zone)?.tarif_kg || 0 : 0;
      const poids = Number(l.poids_kg) || 0;
      const ht = arrondi(poids * tarif);
      return { tarif, ht };
    });
    const ht = arrondi(lignes.reduce((s, l) => s + l.ht, 0));
    const colis = form.lignes.reduce((s, l) => s + (Number(l.nombre_colis) || 0), 0);
    // NET À PAYER = TOTAL HT + piqûre (valeur fixe saisie par l'admin).
    const piqure = arrondi(piqureFixe);
    return { lignes, ht, colis, piqure, net: arrondi(ht + piqure) };
  }, [form.lignes, config, zone, piqureFixe]);

  const maj = (patch) => setForm((f) => ({ ...f, ...patch }));
  const majLigne = (i, patch) =>
    setForm((f) => ({ ...f, lignes: f.lignes.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  const vider = () => {
    setForm(VIDE());
    setEditing(null);
  };

  const valider = async (e) => {
    e.preventDefault();
    if (!zone) return erreur("Choisissez deux gares ayant une zone.");
    setEnvoi(true);
    try {
      const corps = {
        ...form,
        lignes: form.lignes.map((l) => ({
          ...l,
          nombre_colis: Number(l.nombre_colis),
          poids_kg: Number(l.poids_kg),
        })),
      };
      const r = editing ? await api.put("/factures/" + editing, corps) : await api.post("/factures", corps);
      succes(r.data.message || "Ajout réussi");
      vider();
      liste.reload();
      setFacture(r.data);
    } catch (err) {
      erreur(messageErreur(err, "Enregistrement échoué"));
    } finally {
      setEnvoi(false);
    }
  };

  const ouvrir = useCallback(
    async (id) => {
      try {
        setFacture((await api.get("/factures/" + id)).data);
      } catch (err) {
        erreur(messageErreur(err, "Facture introuvable"));
      }
    },
    [erreur]
  );

  const modifier = async (id) => {
    try {
      const f = (await api.get("/factures/" + id)).data;
      setEditing(id);
      setForm({
        date: f.date,
        heure: (f.heure || "").slice(0, 5),
        gare_depart_id: f.gare_depart_id,
        gare_arrivee_id: f.gare_arrivee_id,
        client: f.client,
        tel: f.tel || "",
        lignes: f.lignes.map((l) => ({
          designation: l.designation,
          type: l.type,
          sigle: l.sigle || "",
          nombre_colis: l.nombre_colis || 1,
          poids_kg: l.poids_kg,
        })),
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      erreur(messageErreur(err, "Chargement impossible"));
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      const r = await api.delete("/factures/" + deleteId);
      if (editing === deleteId) vider();
      succes(r.data.message || "Suppression réussie");
      liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression échouée"));
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        {editing ? (
          <Edit3 className="size-6 text-primary shrink-0" />
        ) : (
          <PackagePlus className="size-6 text-primary shrink-0" />
        )}
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          {editing ? "Modifier la facture" : "Ajout d'une expédition"}
        </h1>
      </div>

      <Card className={editing ? "border-primary ring-2 ring-primary/20" : undefined}>
        <CardContent className="pt-5">
          <form onSubmit={valider} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Calendar className="size-3.5 text-muted-foreground" />
                  Date
                </Label>
                <Input type="date" value={form.date} onChange={(e) => maj({ date: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Clock className="size-3.5 text-muted-foreground" />
                  Heure
                </Label>
                <Input type="time" value={form.heure} onChange={(e) => maj({ heure: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  Gare de départ
                </Label>
                <Select
                  value={form.gare_depart_id}
                  onChange={(e) => maj({ gare_depart_id: e.target.value })}
                  required
                >
                  <option value="">--</option>
                  {gares.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nom} ({g.code})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <MapPin className="size-3.5 text-muted-foreground" />
                  Gare d'arrivée
                </Label>
                <Select
                  value={form.gare_arrivee_id}
                  onChange={(e) => maj({ gare_arrivee_id: e.target.value })}
                  required
                >
                  <option value="">--</option>
                  {gares.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nom} ({g.code})
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <User className="size-3.5 text-muted-foreground" />
                  Client
                </Label>
                <Input value={form.client} onChange={(e) => maj({ client: e.target.value })} placeholder="Nom du client" required />
              </div>
              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Phone className="size-3.5 text-muted-foreground" />
                  Téléphone
                </Label>
                <Input type="tel" value={form.tel} onChange={(e) => maj({ tel: e.target.value })} placeholder="034..." />
              </div>
              <div className="space-y-1.5">
                <Label>Zone (automatique)</Label>
                <Input
                  readOnly
                  className="bg-muted/50 font-semibold"
                  value={zone ? `Zone ${zone}` : ""}
                  placeholder="Choisir les gares"
                />
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Boxes className="size-4 text-primary" />
                  Articles
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">({form.lignes.length})</span>
                </h3>
                {form.lignes.length > 11 && (
                  <span className="text-xs text-muted-foreground">
                    La facture comptera {Math.ceil(form.lignes.length / 11)} pages.
                  </span>
                )}
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[180px]">Désignation</TableHead>
                    <TableHead className="min-w-[140px]">Type</TableHead>
                    <TableHead className="w-[100px]">Sigle</TableHead>
                    <TableHead className="w-[110px]">Nombre colis</TableHead>
                    <TableHead className="w-[110px]">Poids (kg)</TableHead>
                    <TableHead className="text-right">Tarif/kg</TableHead>
                    <TableHead className="text-right">Montant HT</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {form.lignes.map((l, i) => (
                    <TableRow key={i} className="hover:bg-transparent">
                      <TableCell>
                        <Input
                          className="h-8 text-xs px-2.5"
                          value={l.designation}
                          onChange={(e) => majLigne(i, { designation: e.target.value })}
                          placeholder="Désignation"
                          required
                        />
                      </TableCell>
                      <TableCell>
                        <Select
                          className="h-8 text-xs pl-2.5"
                          value={l.type}
                          onChange={(e) => majLigne(i, { type: e.target.value })}
                          required
                        >
                          <option value="">--</option>
                          {config.types.map((t) => (
                            <option key={t.nom} value={t.nom}>
                              {t.nom}
                            </option>
                          ))}
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs px-2.5 w-24"
                          value={l.sigle}
                          onChange={(e) => majLigne(i, { sigle: e.target.value })}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs px-2.5 w-24 font-mono tabular-nums"
                          type="number"
                          min="1"
                          step="1"
                          value={l.nombre_colis}
                          onChange={(e) => majLigne(i, { nombre_colis: e.target.value })}
                          required
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="h-8 text-xs px-2.5 w-24 font-mono tabular-nums"
                          type="number"
                          min="0"
                          step="any"
                          value={l.poids_kg}
                          onChange={(e) => majLigne(i, { poids_kg: e.target.value })}
                          required
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        {calcul.lignes[i].tarif ? formatNombre(calcul.lignes[i].tarif) : "-"}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-medium tabular-nums whitespace-nowrap">
                        {formatNombre(calcul.lignes[i].ht)}
                      </TableCell>
                      <TableCell className="text-right">
                        {form.lignes.length > 1 && (
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="destructive"
                            title="Retirer cet article"
                            onClick={() => maj({ lignes: form.lignes.filter((_, k) => k !== i) })}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => maj({ lignes: [...form.lignes, LIGNE()] })}
                >
                  <Plus className="size-3.5" />
                  Ajouter un article
                </Button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-t border-border pt-4">
              <div className="flex items-center gap-2">
                <Button type="submit" disabled={envoi}>
                  <CheckCircle2 className="size-4" />
                  {editing ? "Enregistrer la modification" : "Valider et générer la facture"}
                </Button>
                {editing && (
                  <Button type="button" variant="outline" onClick={vider}>
                    <X className="size-4" />
                    Annuler
                  </Button>
                )}
              </div>

              <div className="rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm space-y-1 sm:min-w-[260px]">
                <div className="flex justify-between gap-4 text-muted-foreground">
                  <span>TOTAL HT</span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatNombre(calcul.ht)} Ar
                  </span>
                </div>
                <div className="flex justify-between gap-4 text-muted-foreground">
                  <span>Nombre de colis</span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatNombre(calcul.colis)}
                  </span>
                </div>
                <div className="flex justify-between gap-4 text-muted-foreground">
                  <span>Piqûre</span>
                  <span className="font-mono font-semibold text-foreground tabular-nums">
                    {formatNombre(calcul.piqure)} Ar
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-t border-border pt-1.5 text-base font-bold text-foreground">
                  <span>NET À PAYER</span>
                  <span className="font-mono text-primary tabular-nums">{formatNombre(calcul.net)} Ar</span>
                </div>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between flex-wrap gap-2">
            <span className="flex items-center gap-2">
              <Receipt className="size-4 text-primary" />
              Factures du jour
              <span className="font-mono text-sm font-normal text-muted-foreground tabular-nums">
                ({factures.length})
              </span>
            </span>
            <span className="font-mono text-sm font-semibold text-primary tabular-nums">
              {formatNombre(factures.reduce((s, f) => s + f.net, 0))} Ar
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {liste.error && (
            <Alert variant="warning" className="mb-4">
              <AlertTriangle />
              <AlertDescription>{liste.error}</AlertDescription>
            </Alert>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N°</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Client</TableHead>
                <TableHead>Trajet</TableHead>
                <TableHead className="text-right">Articles</TableHead>
                <TableHead className="text-right">Colis</TableHead>
                <TableHead className="text-right">Net à payer</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {factures.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    {liste.loading ? "Chargement..." : "Aucune facture aujourd'hui."}
                  </TableCell>
                </TableRow>
              )}
              {factures.map((f) => (
                <TableRow key={f.id} className={editing === f.id ? "bg-primary-soft/60" : undefined}>
                  <TableCell className="font-mono text-xs">{String(f.id).padStart(6, "0")}</TableCell>
                  <TableCell className="font-mono text-xs">{f.heure?.slice(0, 5) || "-"}</TableCell>
                  <TableCell className="font-medium">{f.client}</TableCell>
                  <TableCell>
                    {f.gare_depart_nom} → {f.gare_arrivee_nom}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{f.nb_lignes}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{formatNombre(f.total_colis)}</TableCell>
                  <TableCell className="text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                    {formatNombre(f.net)} Ar
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button size="sm" onClick={() => ouvrir(f.id)}>
                        <FileText className="size-3.5" />
                        Facture
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => modifier(f.id)}>
                        <Edit3 className="size-3.5" />
                        Modifier
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setDeleteId(f.id)}>
                        <Trash2 className="size-3.5" />
                        Supprimer
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Supprimer cette facture ?"
        description="Cette facture et tous ses articles associés seront définitivement supprimés."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />

      {facture && <Facture facture={facture} onClose={() => setFacture(null)} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
