import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Boxes,
  Check,
  CheckCircle2,
  Edit3,
  Grid3X3,
  Map,
  Plus,
  Power,
  Receipt,
  Save,
  SlidersHorizontal,
  TrainFront,
  Trash2,
  X,
} from "lucide-react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const GARE_VIDE = { nom: "", code: "", zone_id: "" };
const ZONE_VIDE = { numero: "", nom: "" };
const TOUT = {};
const PRODUIT_DEFAUT = { nom: "", actif: true };

// Référentiel simple (types de marchandise)
function Referentiel({ titre, chemin, ajout, libelle, placeholder, aide, action, enregistre }) {
  const liste = useApi(chemin, TOUT);
  const lignes = liste.data || [];
  const [form, setForm] = useState(PRODUIT_DEFAUT);
  const [edit, setEdit] = useState(null);
  const [deleteLine, setDeleteLine] = useState(null);
  const vider = () => {
    setForm(PRODUIT_DEFAUT);
    setEdit(null);
  };
  const recharger = () => {
    liste.reload();
    enregistre?.();
  };

  const submit = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (edit ? api.put(`${chemin}/${edit}`, form) : api.post(chemin, form)),
      edit ? `${libelle} modifié(e)` : `${libelle} ajouté(e)`
    );
    if (ok) {
      vider();
      recharger();
    }
  };
  const basculer = async (l) => {
    if (await action(() => api.put(`${chemin}/${l.id}`, { actif: !l.actif }), l.actif ? "Désactivé(e)" : "Réactivé(e)")) {
      recharger();
    }
  };
  const confirmDelete = async () => {
    if (!deleteLine) return;
    const l = deleteLine;
    setDeleteLine(null);
    if (await action(() => api.delete(`${chemin}/${l.id}`), "Suppression réussie")) {
      if (edit === l.id) vider();
      recharger();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Boxes className="size-4 text-primary" />
          {titre}
        </CardTitle>
        {aide && <CardDescription>{aide}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        {liste.error && (
          <Alert variant="warning">
            <AlertTriangle />
            <AlertDescription>{liste.error}</AlertDescription>
          </Alert>
        )}
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Nom</Label>
              <Input
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
                placeholder={placeholder}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Statut</Label>
              <Select
                value={form.actif ? "1" : "0"}
                onChange={(e) => setForm({ ...form, actif: e.target.value === "1" })}
              >
                <option value="1">Actif</option>
                <option value="0">Inactif</option>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" type="submit">
              {edit ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
              {edit ? "Enregistrer" : ajout}
            </Button>
            {edit && (
              <Button size="sm" variant="outline" type="button" onClick={vider}>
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
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lignes.length === 0 && (
              <TableRow>
                <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                  {liste.loading ? "Chargement..." : "Aucune valeur."}
                </TableCell>
              </TableRow>
            )}
            {lignes.map((l) => (
              <TableRow key={l.id} className={edit === l.id ? "bg-primary-soft/60" : undefined}>
                <TableCell className={l.actif ? "font-medium" : "opacity-55 font-medium"}>{l.nom}</TableCell>
                <TableCell>
                  {l.actif ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" />
                      Actif
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Ban className="size-3.5" />
                      Inactif
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <Button
                      size="sm"
                      onClick={() => {
                        setEdit(l.id);
                        setForm({ nom: l.nom, actif: l.actif });
                      }}
                    >
                      <Edit3 className="size-3.5" />
                      Modifier
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => basculer(l)}>
                      <Power className="size-3.5" />
                      {l.actif ? "Désactiver" : "Réactiver"}
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => setDeleteLine(l)}>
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

      <ConfirmDialog
        open={Boolean(deleteLine)}
        onOpenChange={(open) => !open && setDeleteLine(null)}
        title={`Supprimer « ${deleteLine?.nom || ""} » ?`}
        description="Si ce type est déjà utilisé dans des expéditions, préférez le désactiver."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />
    </Card>
  );
}

export default function ParametreMarchandise() {
  const garesApi = useApi("/gares", TOUT);
  const gares = garesApi.data || [];
  const zonesApi = useApi("/zones", TOUT);
  const zones = zonesApi.data || [];
  const zonesActives = zones.filter((z) => z.actif);
  const [zForm, setZForm] = useState(ZONE_VIDE);
  const [zEdit, setZEdit] = useState(null);
  const [gForm, setGForm] = useState(GARE_VIDE);
  const [gEdit, setGEdit] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const tarifs = useApi("/parametre-marchandise/tarifs", TOUT);
  const typesApi = useApi("/types-marchandise", TOUT);
  const piqureApi = useApi("/parametre-marchandise/piqure", TOUT);
  const { status, succes, erreur, fermer } = useStatus();
  const [saisies, setSaisies] = useState({});
  const [piqureSaisie, setPiqureSaisie] = useState(null);
  const piqure = piqureSaisie ?? (piqureApi.data ? String(piqureApi.data.montant) : "");

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const viderZone = () => {
    setZForm(ZONE_VIDE);
    setZEdit(null);
  };
  const enregistrerZone = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (zEdit ? api.put(`/zones/${zEdit}`, zForm) : api.post("/zones", zForm)),
      zEdit ? "Zone modifiée" : "Zone ajoutée"
    );
    if (ok) {
      viderZone();
      zonesApi.reload();
      tarifs.reload();
    }
  };
  const basculerZone = async (z) => {
    if (
      await action(
        () => api.put(`/zones/${z.id}`, { actif: !z.actif }),
        z.actif ? "Zone désactivée" : "Zone réactivée"
      )
    ) {
      zonesApi.reload();
      garesApi.reload();
    }
  };

  const viderGare = () => {
    setGForm(GARE_VIDE);
    setGEdit(null);
  };
  const enregistrerGare = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (gEdit ? api.put(`/gares/${gEdit}`, gForm) : api.post("/gares", gForm)),
      gEdit ? "Gare modifiée" : "Gare ajoutée"
    );
    if (ok) {
      viderGare();
      garesApi.reload();
    }
  };
  const basculerGare = async (g) => {
    if (
      await action(
        () => api.put(`/gares/${g.id}`, { actif: !g.actif }),
        g.actif ? "Gare désactivée" : "Gare réactivée"
      )
    ) {
      garesApi.reload();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, item } = deleteTarget;
    setDeleteTarget(null);
    if (type === "zone") {
      if (await action(() => api.delete(`/zones/${item.id}`), "Zone supprimée")) {
        if (zEdit === item.id) viderZone();
        zonesApi.reload();
        tarifs.reload();
      }
    } else if (type === "gare") {
      if (await action(() => api.delete(`/gares/${item.id}`), "Gare supprimée")) {
        if (gEdit === item.id) viderGare();
        garesApi.reload();
      }
    }
  };

  const clearSaisie = (cle) =>
    setSaisies((prev) => {
      const next = { ...prev };
      delete next[cle];
      return next;
    });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <SlidersHorizontal className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">Paramètres Marchandises</h1>
      </div>

      {garesApi.error && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>{garesApi.error}</AlertDescription>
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
            {zonesApi.error && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertDescription>{zonesApi.error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={enregistrerZone} className="space-y-3">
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
                  <Input
                    value={zForm.nom}
                    onChange={(e) => setZForm({ ...zForm, nom: e.target.value })}
                    placeholder="Ex. Zone 4"
                  />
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
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {zones.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-6">
                      {zonesApi.loading ? "Chargement..." : "Aucune zone."}
                    </TableCell>
                  </TableRow>
                )}
                {zones.map((z) => (
                  <TableRow key={z.id} className={zEdit === z.id ? "bg-primary-soft/60" : undefined}>
                    <TableCell className={z.actif ? "font-mono font-medium" : "opacity-55 font-mono"}>
                      {z.numero}
                    </TableCell>
                    <TableCell className={z.actif ? undefined : "opacity-55"}>{z.nom}</TableCell>
                    <TableCell>
                      {z.actif ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          Actif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Ban className="size-3.5" />
                          Inactif
                        </span>
                      )}
                    </TableCell>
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
                        <Button size="sm" variant="outline" onClick={() => basculerZone(z)}>
                          <Power className="size-3.5" />
                          {z.actif ? "Désactiver" : "Réactiver"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeleteTarget({ type: "zone", item: z, label: `la zone ${z.numero}` })}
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
            <form onSubmit={enregistrerGare} className="space-y-3">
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
                  <Select value={gForm.zone_id} onChange={(e) => setGForm({ ...gForm, zone_id: e.target.value })} required>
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
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {gares.map((g) => (
                  <TableRow key={g.id} className={gEdit === g.id ? "bg-primary-soft/60" : undefined}>
                    <TableCell className={g.actif ? "font-medium" : "opacity-55 font-medium"}>{g.nom}</TableCell>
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
                    <TableCell>
                      {g.actif ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="size-3.5" />
                          Actif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          <Ban className="size-3.5" />
                          Inactif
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
                        <Button size="sm" variant="outline" onClick={() => basculerGare(g)}>
                          <Power className="size-3.5" />
                          {g.actif ? "Désactiver" : "Réactiver"}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeleteTarget({ type: "gare", item: g, label: `la gare « ${g.nom} »` })}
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Referentiel
          titre="Type de marchandise"
          chemin="/types-marchandise"
          ajout="Ajouter Type de marchandise"
          libelle="Type"
          placeholder="Ex. PPN"
          action={action}
          enregistre={tarifs.reload}
          aide="Proposés dans le formulaire d'ajout. Un type utilisé dans des expéditions se désactive au lieu de se supprimer."
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="size-4 text-primary" />
              Piqûre
            </CardTitle>
            <CardDescription>
              Valeur fixe (en Ar) ajoutée à chaque facture : NET À PAYER = TOTAL HT + piqûre. 0 = aucune piqûre.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await action(() => api.put("/parametre-marchandise/piqure", { montant: piqure }), "Piqûre enregistrée")) {
                  setPiqureSaisie(null);
                  piqureApi.reload();
                }
              }}
            >
              <div className="space-y-1.5 max-w-xs">
                <Label>Piqûre (Ar)</Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  className="font-mono tabular-nums"
                  value={piqure}
                  onChange={(e) => setPiqureSaisie(e.target.value)}
                  required
                />
              </div>
              <Button size="sm" type="submit">
                <Save className="size-3.5" />
                Enregistrer
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Grid3X3 className="size-4 text-primary" />
            Tarifs par kg (Ar)
          </CardTitle>
          <CardDescription>
            Prix du kilo selon le type et la zone du trajet. Modifiez une case puis quittez-la pour l'enregistrer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {tarifs.error && (
            <Alert variant="warning" className="mb-4">
              <AlertTriangle />
              <AlertDescription>{tarifs.error}</AlertDescription>
            </Alert>
          )}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                {zonesActives.map((z) => (
                  <TableHead key={z.id}>Zone {z.numero}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {(typesApi.data || []).map((t) => (
                <TableRow key={t.id}>
                  <TableCell className={t.actif ? "font-medium" : "opacity-55 font-medium"}>{t.nom}</TableCell>
                  {zonesActives.map((zone) => {
                    const z = zone.numero;
                    const cle = t.nom + "|" + z;
                    const actuel = (tarifs.data || []).find((x) => x.type === t.nom && x.zone === z)?.tarif_kg ?? "";
                    return (
                      <TableCell key={zone.id}>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          className="h-8 w-24 text-xs px-2.5 font-mono tabular-nums"
                          value={saisies[cle] ?? actuel}
                          onChange={(e) => setSaisies({ ...saisies, [cle]: e.target.value })}
                          onBlur={async () => {
                            if (saisies[cle] === undefined || saisies[cle] === "" || Number(saisies[cle]) === actuel) {
                              clearSaisie(cle);
                              return;
                            }
                            const ok = await action(
                              () =>
                                api.put("/parametre-marchandise/tarifs", {
                                  type: t.nom,
                                  zone: z,
                                  tarif_kg: saisies[cle],
                                }),
                              "Tarif enregistré"
                            );
                            clearSaisie(cle);
                            if (ok) tarifs.reload();
                          }}
                        />
                      </TableCell>
                    );
                  })}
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
        description="Si cet élément est déjà utilisé, préférez le désactiver plutôt que de le supprimer."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
