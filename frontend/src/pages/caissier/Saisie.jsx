import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  Check,
  Edit3,
  Filter,
  List,
  MapPin,
  Plus,
  Search,
  Ticket,
  TicketPlus,
  Trash2,
  X,
} from "lucide-react";
import api, { messageErreur } from "../../api";
import { useApi, useDebounce, useStatus } from "../../hooks";
import { aujourdhui, heureActuelle, formatNombre } from "../../utils/dates";
import { zoneDuTrajet, tarifsPourZone, memeCategorie, prixUnitaire } from "../../utils/tarifs";
import { useAuth } from "../../AuthContext";
import Recu from "../../components/Recu";
import Pagination from "../../components/Pagination";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const BILLETS = ["FIXE", "PPS"];
const LIMIT = 50;
// Date et heure locales du moment (l'ancienne date par défaut était en UTC).
const nouveau = () => ({
  date: aujourdhui(),
  heure: heureActuelle(),
  nom_passager: "",
  telephone: "",
  gare_depart_id: "",
  gare_arrivee_id: "",
  tarif_id: "",
  billet: "FIXE",
  nombre: 1,
});
const memeId = (a, b) => String(a) === String(b);

export default function Saisie() {
  const { user } = useAuth();
  const [gares, setGares] = useState([]);
  const [zones, setZones] = useState([]);
  const [tarifs, setTarifs] = useState([]);
  // Prix par défaut, utilisés quand Paramètres n'a pas de prix pour la catégorie et la zone.
  const [defauts, setDefauts] = useState({});
  const [form, setForm] = useState(nouveau);
  const [editing, setEditing] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  // Reçu du dernier billet enregistré : affiché automatiquement, fermé par le caissier.
  const [recu, setRecu] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [filters, setFilters] = useState({ date: "", nom: "", zone: "" });
  const [page, setPage] = useState(1);
  const { status, succes, erreur, fermer } = useStatus();
  const formRef = useRef(null);
  const nomRef = useRef(null);

  useEffect(() => {
    Promise.all([api.get("/gares"), api.get("/zones"), api.get("/tarifs"), api.get("/tarifs/defaut")])
      .then(([g, z, t, d]) => {
        setGares(g.data);
        setZones(z.data);
        setTarifs(t.data);
        setDefauts(d.data);
      })
      .catch((err) => erreur(messageErreur(err, "Impossible de charger les gares et les tarifs.")));
  }, [erreur]);

  // --- Liste des enregistrements (paginée, filtres appliqués dès la saisie) ---
  const nomFiltre = useDebounce(filters.nom);
  const params = useMemo(() => {
    const p = { limit: LIMIT, page };
    if (filters.date) p.date = filters.date;
    if (filters.zone) p.zone = filters.zone;
    if (nomFiltre.trim()) p.nom = nomFiltre.trim();
    return p;
  }, [filters.date, filters.zone, nomFiltre, page]);
  const liste = useApi("/passagers", params);
  const rows = liste.data?.rows || [];
  const total = liste.data?.total || 0;
  const changerFiltre = (patch) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  };

  // --- Zone, tarif et montant déduits du formulaire ---
  const gareDepart = gares.find((g) => memeId(g.id, form.gare_depart_id));
  const gareArrivee = gares.find((g) => memeId(g.id, form.gare_arrivee_id));
  const zone = zoneDuTrajet(gareDepart, gareArrivee, zones);
  // Une seule ligne par catégorie : le prix de la zone du trajet, sinon le prix "Global".
  const tarifsDispo = tarifsPourZone(tarifs, zone?.id, editing ? form.tarif_id : null);
  // Si le trajet change de zone, on garde la catégorie choisie avec le tarif de la nouvelle zone.
  const tarif = tarifsDispo.find((t) => memeId(t.id, form.tarif_id)) || memeCategorie(tarifs, tarifsDispo, form.tarif_id);
  const prixUnit = prixUnitaire(tarif, zone, defauts);
  // Le montant n'est pas saisi : il se calcule dès que la zone (déduite des gares) et la catégorie sont connues.
  const montant = prixUnit > 0 ? prixUnit * (Number(form.nombre) || 0) : null;
  const garesSansZone = [gareDepart, gareArrivee].filter((g) => g && !g.zone_numero);

  // Gares proposées : les gares actives, plus celles déjà présentes dans la vente en cours de modification.
  const garesDispo = gares.filter(
    (g) => g.actif !== false || memeId(g.id, form.gare_depart_id) || memeId(g.id, form.gare_arrivee_id)
  );

  const reset = () => {
    setForm(nouveau());
    setEditing(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (envoi) return;
    if (memeId(form.gare_depart_id, form.gare_arrivee_id)) {
      erreur("La gare de départ et la gare d'arrivée doivent être différentes.");
      return;
    }
    if (montant === null) {
      erreur("Aucun prix défini pour cette zone et cette catégorie : contactez l'administrateur.");
      return;
    }
    setEnvoi(true);
    try {
      // Le montant est recalculé par le serveur : on n'envoie que le tarif et le nombre.
      const payload = { ...form, tarif_id: tarif?.id || "" };
      const r = editing ? await api.put("/passagers/" + editing, payload) : await api.post("/passagers", payload);
      succes(r.data.message || (editing ? "Modification réussie" : "Ajout réussi"));
      // Nouveau billet : le reçu s'affiche tout de suite, sans clic supplémentaire.
      if (!editing) {
        setRecu({
          id: r.data.id,
          date: form.date,
          heure: form.heure,
          billet: form.billet,
          gareDepart: gareDepart?.nom,
          gareArrivee: gareArrivee?.nom,
          zone: zone?.numero,
          categorie: tarif?.categorie,
          nombre: Number(r.data.nombre) || Number(form.nombre) || 1,
          prixUnitaire: prixUnit,
          montant: Number(r.data.montant),
          nom_passager: form.nom_passager.trim(),
          telephone: form.telephone.trim(),
          caissier: user?.nom || user?.username,
        });
      }
      reset();
      liste.reload();
      if (editing) nomRef.current?.focus();
    } catch (err) {
      erreur(messageErreur(err, editing ? "Modification échouée" : "Ajout échoué"));
    } finally {
      setEnvoi(false);
    }
  };

  const editRow = (r) => {
    setEditing(r.id);
    setForm({
      date: r.date?.slice(0, 10) || "",
      heure: r.heure?.slice(0, 5) || "",
      nom_passager: r.nom_passager || "",
      telephone: r.telephone || "",
      gare_depart_id: r.gare_depart_id || "",
      gare_arrivee_id: r.gare_arrivee_id || "",
      tarif_id: r.tarif_id || "",
      billet: BILLETS.includes(r.billet) ? r.billet : "FIXE",
      nombre: r.nombre,
    });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      const r = await api.delete("/passagers/" + deleteId);
      succes(r.data.message || "Suppression réussie");
      if (editing === deleteId) reset();
      // Dernière ligne de la page supprimée : on revient à la page précédente.
      if (rows.length === 1 && page > 1) setPage(page - 1);
      else liste.reload();
    } catch (err) {
      erreur(messageErreur(err, "Suppression échouée"));
    } finally {
      setDeleteId(null);
    }
  };

  // Passager déjà venu : son nom est retrouvé à partir du numéro de téléphone.
  const chercherTelephone = async () => {
    const tel = form.telephone.trim();
    if (!tel || form.nom_passager.trim()) return;
    try {
      const r = await api.get("/passagers/telephone/" + encodeURIComponent(tel));
      const nom = r.data.nom_passager;
      if (nom) setForm((f) => (f.nom_passager.trim() ? f : { ...f, nom_passager: nom }));
    } catch {
      // simple aide à la saisie : sans réponse, le caissier tape le nom
    }
  };

  // Bouton « Ticket » : affiche le ticket d'un enregistrement de la liste (même ticket qu'à l'ajout).
  const voirTicket = (r) => {
    const nombre = Number(r.nombre) || 1;
    const montantLigne = Number(r.montant) || 0;
    setRecu({
      id: r.id,
      date: r.date?.slice(0, 10),
      heure: r.heure?.slice(0, 5) || "",
      billet: r.billet,
      gareDepart: r.gare_depart_nom,
      gareArrivee: r.gare_arrivee_nom,
      zone: r.zone_numero,
      categorie: r.tarif_categorie,
      nombre,
      prixUnitaire: montantLigne / nombre,
      montant: montantLigne,
      nom_passager: r.nom_passager || "",
      telephone: r.telephone || "",
      caissier: r.caissier_nom,
    });
  };

  const fermerRecu = () => {
    setRecu(null);
    nomRef.current?.focus();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <TicketPlus className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">Ajout d'un enregistrement</h1>
      </div>

      <Card ref={formRef} className={editing ? "border-primary ring-2 ring-primary/20" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {editing ? <Edit3 className="size-4 text-primary" /> : <Plus className="size-4 text-primary" />}
            {editing ? "Modifier l'enregistrement" : "Nouvel enregistrement"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[140px]">Nom du passager</TableHead>
                  <TableHead className="min-w-[120px]">Téléphone</TableHead>
                  <TableHead className="min-w-[130px]">Date</TableHead>
                  <TableHead className="min-w-[100px]">Heure</TableHead>
                  <TableHead className="min-w-[145px]">Gare de départ</TableHead>
                  <TableHead className="min-w-[145px]">Gare d'arrivée</TableHead>
                  <TableHead className="min-w-[85px]">Zone</TableHead>
                  <TableHead className="min-w-[125px]">Catégorie</TableHead>
                  <TableHead className="min-w-[95px]">Billet</TableHead>
                  <TableHead className="min-w-[85px]">Nombre</TableHead>
                  <TableHead className="min-w-[115px]">Montant</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="hover:bg-transparent">
                  <TableCell>
                    <Input
                      ref={nomRef}
                      className="h-8 text-xs px-2.5"
                      value={form.nom_passager}
                      onChange={(e) => setForm({ ...form, nom_passager: e.target.value })}
                      placeholder="Nom"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-xs px-2.5 font-mono"
                      type="tel"
                      value={form.telephone}
                      onChange={(e) => setForm({ ...form, telephone: e.target.value })}
                      onBlur={chercherTelephone}
                      placeholder="Téléphone"
                      title="Pour un passager déjà enregistré, le nom est retrouvé à partir du téléphone"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-xs px-2"
                      type="date"
                      value={form.date}
                      onChange={(e) => setForm({ ...form, date: e.target.value })}
                      required
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-xs px-2"
                      type="time"
                      value={form.heure}
                      onChange={(e) => setForm({ ...form, heure: e.target.value })}
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      className="h-8 text-xs pl-2.5"
                      value={form.gare_depart_id}
                      onChange={(e) => setForm({ ...form, gare_depart_id: e.target.value })}
                      required
                    >
                      <option value="">--</option>
                      {garesDispo.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_arrivee_id)}>
                          {g.nom} ({g.code})
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      className="h-8 text-xs pl-2.5"
                      value={form.gare_arrivee_id}
                      onChange={(e) => setForm({ ...form, gare_arrivee_id: e.target.value })}
                      required
                    >
                      <option value="">--</option>
                      {garesDispo.map((g) => (
                        <option key={g.id} value={g.id} disabled={memeId(g.id, form.gare_depart_id)}>
                          {g.nom} ({g.code})
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold text-xs text-primary whitespace-nowrap">
                      {zone ? `Zone ${zone.numero}` : "-"}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Select
                      className="h-8 text-xs pl-2.5"
                      value={tarif?.id ?? ""}
                      onChange={(e) => setForm({ ...form, tarif_id: e.target.value })}
                      required
                    >
                      <option value="">--</option>
                      {tarifsDispo.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.categorie}
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select
                      className="h-8 text-xs pl-2.5"
                      value={form.billet}
                      onChange={(e) => setForm({ ...form, billet: e.target.value })}
                    >
                      {BILLETS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-xs px-2 font-mono tabular-nums"
                      type="number"
                      min="1"
                      step="1"
                      value={form.nombre}
                      onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                      required
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-xs px-2 font-mono font-semibold tabular-nums bg-muted/50"
                      value={montant === null ? "" : formatNombre(montant)}
                      readOnly
                      placeholder="Auto"
                      title="Calculé selon la zone et la catégorie"
                    />
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1 space-y-2">
                {garesSansZone.length > 0 && (
                  <Alert variant="warning">
                    <AlertTriangle />
                    <AlertDescription>
                      Zone non définie : {garesSansZone.map((g) => g.nom).join(" et ")} n'
                      {garesSansZone.length > 1 ? "ont" : "a"} pas de zone. Demandez à l'administrateur de la compléter
                      pour que la zone et le prix se calculent.
                    </AlertDescription>
                  </Alert>
                )}
                {tarif && montant !== null && (
                  <Alert variant="info">
                    <Calculator />
                    <AlertDescription className="text-sm font-medium">
                      {zone ? `Zone ${zone.numero} · ` : ""}
                      {tarif.categorie} :{" "}
                      <span className="font-mono tabular-nums">
                        {formatNombre(prixUnit)} Ar × {Number(form.nombre) || 0} ={" "}
                        <strong className="text-primary">{formatNombre(montant)} Ar</strong>
                      </span>
                    </AlertDescription>
                  </Alert>
                )}
                {tarif && montant === null && (
                  <Alert variant="warning">
                    <AlertTriangle />
                    <AlertDescription>
                      Aucun prix défini pour « {tarif.categorie} »{zone ? ` en zone ${zone.numero}` : ""} : contactez
                      l'administrateur.
                    </AlertDescription>
                  </Alert>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {editing && (
                  <Button type="button" variant="outline" onClick={reset}>
                    <X className="size-4" />
                    Annuler
                  </Button>
                )}
                <Button type="submit" disabled={envoi || montant === null}>
                  {editing ? <Check className="size-4" /> : <Plus className="size-4" />}
                  {editing ? "Enregistrer" : "Ajouter"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="size-4 text-primary" />
            Filtres
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={filters.date} onChange={(e) => changerFiltre({ date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <Search className="size-3.5 text-muted-foreground" />
                Nom du passager ou téléphone
              </Label>
              <Input
                value={filters.nom}
                onChange={(e) => changerFiltre({ nom: e.target.value })}
                placeholder="Rechercher..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="flex items-center gap-1.5">
                <MapPin className="size-3.5 text-muted-foreground" />
                Zone
              </Label>
              <Select value={filters.zone} onChange={(e) => changerFiltre({ zone: e.target.value })}>
                <option value="">Toutes</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    Zone {z.numero}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <List className="size-4 text-primary" />
            <span>Enregistrements</span>
            <span className="font-mono text-sm font-normal text-muted-foreground tabular-nums">
              ({total.toLocaleString("fr-FR")})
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
                <TableHead>Nom du passager</TableHead>
                <TableHead>Téléphone</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Heure</TableHead>
                <TableHead>Gare de départ</TableHead>
                <TableHead>Gare d'arrivée</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Billet</TableHead>
                <TableHead className="text-right">Nombre</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Caissier</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} className="text-center text-muted-foreground py-8">
                    {liste.loading ? "Chargement..." : "Aucun enregistrement."}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((r) => (
                <TableRow key={r.id} className={editing === r.id ? "bg-primary-soft/60" : undefined}>
                  <TableCell className="font-medium">{r.nom_passager || "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{r.telephone || "-"}</TableCell>
                  <TableCell className="font-mono text-xs whitespace-nowrap">{r.date?.slice(0, 10)}</TableCell>
                  <TableCell className="font-mono text-xs">{r.heure || "-"}</TableCell>
                  <TableCell>{r.gare_depart_nom || "-"}</TableCell>
                  <TableCell>{r.gare_arrivee_nom || "-"}</TableCell>
                  <TableCell className="whitespace-nowrap">{r.zone_numero ? `Zone ${r.zone_numero}` : "-"}</TableCell>
                  <TableCell>{r.tarif_categorie || "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{r.billet || "-"}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{r.nombre}</TableCell>
                  <TableCell className="text-right font-mono font-medium tabular-nums whitespace-nowrap">
                    {formatNombre(r.montant)}
                  </TableCell>
                  <TableCell>{r.caissier_nom || "-"}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => voirTicket(r)}>
                        <Ticket className="size-3.5" />
                        Ticket
                      </Button>
                      <Button size="sm" onClick={() => editRow(r)}>
                        <Edit3 className="size-3.5" />
                        Modifier
                      </Button>
                      <Button size="sm" variant="destructive" onClick={() => setDeleteId(r.id)}>
                        <Trash2 className="size-3.5" />
                        Suppr
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} limit={LIMIT} total={total} onChange={setPage} />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Supprimer cet enregistrement ?"
        description="Cette réservation sera définitivement retirée de la base de données."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />

      {recu && <Recu recu={recu} onClose={fermerRecu} />}
      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
