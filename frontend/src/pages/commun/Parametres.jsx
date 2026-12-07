import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Check,
  Edit3,
  Map,
  Plus,
  Power,
  Settings,
  Tag,
  TrainFront,
  Trash2,
  X,
} from "lucide-react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { formatNombre } from "../../utils/dates";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const ZONE_VIDE = { numero: "", nom: "" };
const GARE_VIDE = { nom: "", code: "", zone_id: "" };
const TARIF_VIDE = { categorie: "", description: "", montant: 0, zone_id: "" };
const TOUT = {};

const MESSAGES = {
  "/zones": { ajout: "Zone ajoutée", modif: "Zone modifiée", suppr: "Zone supprimée" },
  "/gares": {
    ajout: "Gare ajoutée",
    modif: "Gare modifiée",
    suppr: "Gare supprimée",
    off: "Gare désactivée",
    on: "Gare réactivée",
  },
  "/tarifs": {
    ajout: "Tarif ajouté",
    modif: "Tarif modifié",
    suppr: "Tarif supprimé",
    off: "Tarif désactivé",
    on: "Tarif réactivé",
  },
};

export default function Parametres() {
  const garesApi = useApi("/gares", TOUT);
  const zonesApi = useApi("/zones", TOUT);
  const tarifsApi = useApi("/tarifs", TOUT);
  const gares = garesApi.data || [];
  const zones = zonesApi.data || [];
  const tarifs = tarifsApi.data || [];
  const erreurChargement = garesApi.error || zonesApi.error || tarifsApi.error;

  const [zForm, setZForm] = useState(ZONE_VIDE);
  const [gForm, setGForm] = useState(GARE_VIDE);
  const [tForm, setTForm] = useState(TARIF_VIDE);
  const [zEdit, setZEdit] = useState(null);
  const [gEdit, setGEdit] = useState(null);
  const [tEdit, setTEdit] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { status, succes, erreur, fermer } = useStatus();

  const load = () => {
    garesApi.reload();
    zonesApi.reload();
    tarifsApi.reload();
  };

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      load();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const enregistrer = (chemin, id, form, vider) => async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (id ? api.put(`${chemin}/${id}`, form) : api.post(chemin, form)),
      id ? MESSAGES[chemin].modif : MESSAGES[chemin].ajout
    );
    if (ok) vider();
  };

  const viderZone = () => {
    setZForm(ZONE_VIDE);
    setZEdit(null);
  };
  const viderGare = () => {
    setGForm(GARE_VIDE);
    setGEdit(null);
  };
  const viderTarif = () => {
    setTForm(TARIF_VIDE);
    setTEdit(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { chemin, id } = deleteTarget;
    const ok = await action(() => api.delete(`${chemin}/${id}`), MESSAGES[chemin].suppr);
    setDeleteTarget(null);
    if (!ok) return;
    if (chemin === "/zones" && zEdit === id) viderZone();
    if (chemin === "/gares" && gEdit === id) viderGare();
    if (chemin === "/tarifs" && tEdit === id) viderTarif();
  };

  const basculer = (chemin, ligne) =>
    action(
      () => api.put(`${chemin}/${ligne.id}`, { actif: !ligne.actif }),
      ligne.actif ? MESSAGES[chemin].off : MESSAGES[chemin].on
    );

  const categories = [...new Set(tarifs.map((t) => t.categorie))];
  const tarifsTries = [...tarifs].sort(
    (a, b) => categories.indexOf(a.categorie) - categories.indexOf(b.categorie) || (a.zone_numero || 0) - (b.zone_numero || 0)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <Settings className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">Paramètres Voyageurs</h1>
      </div>

      {erreurChargement && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>{erreurChargement}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Map className="size-4 text-primary" />
              Zones
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={enregistrer("/zones", zEdit, zForm, viderZone)} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Numéro</Label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={zForm.numero}
                    onChange={(e) => setZForm({ ...zForm, numero: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Nom</Label>
                  <Input value={zForm.nom} onChange={(e) => setZForm({ ...zForm, nom: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" type="submit">
                  {zEdit ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                  {zEdit ? "Enregistrer" : "Ajouter zone"}
                </Button>
                {zEdit && (
                  <Button size="sm" variant="outline" type="button" onClick={viderZone}>
                    <X className="size-3.5" />
                    Annuler
                  </Button>
                )}
              </div>
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Numéro</TableHead>
                  <TableHead>Nom</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zones.map((z) => (
                  <TableRow key={z.id} className={zEdit === z.id ? "bg-primary-soft/60" : undefined}>
                    <TableCell className={z.actif ? "font-mono font-medium" : "opacity-55 font-mono"}>
                      <span>{z.numero}</span>
                      {!z.actif && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Ban className="size-3" />
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell className={z.actif ? undefined : "opacity-55"}>{z.nom}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => {
                            setZEdit(z.id);
                            setZForm({ numero: z.numero, nom: z.nom || "" });
                          }}
                        >
                          <Edit3 className="size-3.5" />
                          Modifier
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setDeleteTarget({ chemin: "/zones", id: z.id, label: `la zone ${z.numero}` })
                          }
                        >
                          <Trash2 className="size-3.5" />
                          Suppr
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrainFront className="size-4 text-primary" />
              Gares
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={enregistrer("/gares", gEdit, gForm, viderGare)} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Nom</Label>
                <Input value={gForm.nom} onChange={(e) => setGForm({ ...gForm, nom: e.target.value })} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input
                    className="font-mono"
                    value={gForm.code}
                    onChange={(e) => setGForm({ ...gForm, code: e.target.value.toUpperCase() })}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Zone</Label>
                  <Select
                    value={gForm.zone_id}
                    onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })}
                    required
                  >
                    <option value="">--</option>
                    {zones
                      .filter((z) => z.actif || z.id === gForm.zone_id)
                      .map((z) => (
                        <option key={z.id} value={z.id}>
                          Zone {z.numero}
                        </option>
                      ))}
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" type="submit">
                  {gEdit ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                  {gEdit ? "Enregistrer" : "Ajouter gare"}
                </Button>
                {gEdit && (
                  <Button size="sm" variant="outline" type="button" onClick={viderGare}>
                    <X className="size-3.5" />
                    Annuler
                  </Button>
                )}
              </div>
            </form>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gares.map((g) => (
                  <TableRow key={g.id} className={gEdit === g.id ? "bg-primary-soft/60" : undefined}>
                    <TableCell className={g.actif ? "font-medium" : "opacity-55 font-medium"}>
                      <span>{g.nom}</span>
                      {!g.actif && (
                        <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground font-normal">
                          <Ban className="size-3" />
                          Inactive
                        </span>
                      )}
                    </TableCell>
                    <TableCell className={g.actif ? "font-mono text-xs" : "opacity-55 font-mono text-xs"}>
                      {g.code}
                    </TableCell>
                    <TableCell>
                      {g.zone_numero ? (
                        `Zone ${g.zone_numero}`
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                          <AlertTriangle className="size-3.5" />
                          Zone manquante
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => {
                            setGEdit(g.id);
                            setGForm({ nom: g.nom, code: g.code, zone_id: g.zone_id || "" });
                          }}
                        >
                          <Edit3 className="size-3.5" />
                          Modifier
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => basculer("/gares", g)}>
                          <Power className="size-3.5" />
                          {g.actif ? "Désactiver" : "Réactiver"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() =>
                            setDeleteTarget({ chemin: "/gares", id: g.id, label: `la gare « ${g.nom} »` })
                          }
                        >
                          <Trash2 className="size-3.5" />
                          Suppr
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="size-4 text-primary" />
            Tarifs par catégorie
          </CardTitle>
          <CardDescription>
            Prix unitaire d'une catégorie pour une zone de trajet. Un tarif « Global » s'applique aux zones qui n'ont
            pas de prix propre. À la saisie, le montant est calculé automatiquement : prix × nombre de passagers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={enregistrer("/tarifs", tEdit, tForm, viderTarif)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Catégorie</Label>
                <Input
                  list="categories-existantes"
                  value={tForm.categorie}
                  onChange={(e) => setTForm({ ...tForm, categorie: e.target.value })}
                  required
                />
                <datalist id="categories-existantes">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input
                  value={tForm.description}
                  onChange={(e) => setTForm({ ...tForm, description: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Montant (prix unitaire)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  className="font-mono tabular-nums"
                  value={tForm.montant}
                  onChange={(e) => setTForm({ ...tForm, montant: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Zone (optionnel)</Label>
                <Select value={tForm.zone_id} onChange={(e) => setTForm({ ...tForm, zone_id: e.target.value })}>
                  <option value="">Global</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      Zone {z.numero}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" type="submit">
                {tEdit ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                {tEdit ? "Enregistrer" : "Ajouter tarif"}
              </Button>
              {tEdit && (
                <Button size="sm" variant="outline" type="button" onClick={viderTarif}>
                  <X className="size-3.5" />
                  Annuler
                </Button>
              )}
            </div>
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Catégorie</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Montant</TableHead>
                <TableHead>Zone</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tarifsTries.map((t) => (
                <TableRow key={t.id} className={tEdit === t.id ? "bg-primary-soft/60" : undefined}>
                  <TableCell className={t.actif ? "font-medium" : "opacity-55 font-medium"}>
                    <span>{t.categorie}</span>
                    {!t.actif && (
                      <span className="ml-2 inline-flex items-center gap-1 text-xs text-muted-foreground font-normal">
                        <Ban className="size-3" />
                        Inactif
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={t.actif ? undefined : "opacity-55"}>{t.description}</TableCell>
                  <TableCell
                    className={
                      t.actif ? "text-right font-mono tabular-nums" : "opacity-55 text-right font-mono tabular-nums"
                    }
                  >
                    {Number(t.montant) > 0 ? (
                      formatNombre(t.montant)
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-sans font-medium text-destructive">
                        <AlertTriangle className="size-3.5" />
                        Prix non défini
                      </span>
                    )}
                  </TableCell>
                  <TableCell className={t.actif ? undefined : "opacity-55"}>
                    {t.zone_numero ? `Zone ${t.zone_numero}` : "Global"}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => {
                          setTEdit(t.id);
                          setTForm({
                            categorie: t.categorie,
                            description: t.description || "",
                            montant: Number(t.montant),
                            zone_id: t.zone_id || "",
                          });
                        }}
                      >
                        <Edit3 className="size-3.5" />
                        Modifier
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => basculer("/tarifs", t)}>
                        <Power className="size-3.5" />
                        {t.actif ? "Désactiver" : "Réactiver"}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          setDeleteTarget({ chemin: "/tarifs", id: t.id, label: `le tarif « ${t.categorie} »` })
                        }
                      >
                        <Trash2 className="size-3.5" />
                        Suppr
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
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={`Supprimer ${deleteTarget?.label || "cet élément"} ?`}
        description="Si cet élément est déjà utilisé dans des réservations, il doit être désactivé plutôt que supprimé."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
