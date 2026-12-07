import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Edit3,
  Power,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  X,
} from "lucide-react";
import api, { messageErreur } from "../../api";
import { useApi, useStatus } from "../../hooks";
import { useAuth } from "../../AuthContext";
import StatusMessage from "../../components/StatusMessage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const VIDE = { username: "", nom: "", role: "caissier", password: "" };
const TOUT = {};
const ROLES = [
  { key: "caissier", label: "Caissier" },
  { key: "marchandise", label: "Administrateur des marchandises" },
  { key: "admin", label: "Admin" },
];
const libelleRole = (role) => ROLES.find((r) => r.key === role)?.label || role;

export default function Utilisateurs() {
  const { user: moi } = useAuth();
  const liste = useApi("/users", TOUT);
  const users = liste.data || [];
  const [form, setForm] = useState(VIDE);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const { status, succes, erreur, fermer } = useStatus();

  const vider = () => {
    setForm(VIDE);
    setEditing(null);
  };

  const action = async (fn, message) => {
    try {
      await fn();
      succes(message);
      liste.reload();
      return true;
    } catch (err) {
      erreur(messageErreur(err, "L'opération a échoué."));
      return false;
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const ok = await action(
      () => (editing ? api.put("/users/" + editing, form) : api.post("/users", form)),
      editing ? "Compte modifié" : "Compte créé"
    );
    if (ok) vider();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await action(() => api.delete("/users/" + deleteTarget.id), "Compte supprimé");
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <Users className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">Utilisateurs</h1>
      </div>

      {liste.error && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>{liste.error}</AlertDescription>
        </Alert>
      )}

      <Card className={editing ? "border-primary ring-2 ring-primary/20" : undefined}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {editing ? <Edit3 className="size-4 text-primary" /> : <UserPlus className="size-4 text-primary" />}
            {editing ? "Modifier le compte" : "Nouveau compte"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <Label>Identifiant</Label>
                <Input
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nom affiché</Label>
                <Input
                  value={form.nom}
                  onChange={(e) => setForm({ ...form, nom: e.target.value })}
                  placeholder="Nom et prénom"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Rôle</Label>
                <Select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  {ROLES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{editing ? "Nouveau mot de passe (vide = inchangé)" : "Mot de passe"}</Label>
                <Input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  minLength={4}
                  autoComplete="new-password"
                  required={!editing}
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" type="submit">
                {editing ? <Check className="size-3.5" /> : <UserPlus className="size-3.5" />}
                {editing ? "Enregistrer" : "Créer le compte"}
              </Button>
              {editing && (
                <Button size="sm" variant="outline" type="button" onClick={vider}>
                  <X className="size-3.5" />
                  Annuler
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4 text-primary" />
            Comptes
            <span className="font-mono text-sm font-normal text-muted-foreground tabular-nums">({users.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Identifiant</TableHead>
                <TableHead>Nom affiché</TableHead>
                <TableHead>Rôle</TableHead>
                <TableHead className="text-right">Ventes / expéditions</TableHead>
                <TableHead>État</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => (
                <TableRow key={u.id} className={editing === u.id ? "bg-primary-soft/60" : undefined}>
                  <TableCell className="font-mono font-medium">
                    <span>{u.username}</span>
                    {u.id === moi?.id && (
                      <span className="ml-2 inline-flex items-center gap-1 text-xs font-sans text-primary">
                        <ShieldCheck className="size-3.5" />
                        Vous
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{u.nom || "-"}</TableCell>
                  <TableCell>{libelleRole(u.role)}</TableCell>
                  <TableCell className="text-right font-mono tabular-nums">{u.nb_ventes}</TableCell>
                  <TableCell>
                    {u.actif ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <UserCheck className="size-3.5" />
                        Actif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                        <UserX className="size-3.5" />
                        Désactivé
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditing(u.id);
                          setForm({ username: u.username, nom: u.nom || "", role: u.role, password: "" });
                        }}
                      >
                        <Edit3 className="size-3.5" />
                        Modifier
                      </Button>
                      {u.id !== moi?.id && (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              action(
                                () => api.put("/users/" + u.id, { actif: !u.actif }),
                                u.actif ? "Compte désactivé" : "Compte réactivé"
                              )
                            }
                          >
                            <Power className="size-3.5" />
                            {u.actif ? "Désactiver" : "Réactiver"}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => setDeleteTarget(u)}>
                            <Trash2 className="size-3.5" />
                            Suppr
                          </Button>
                        </>
                      )}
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
        title={`Supprimer le compte « ${deleteTarget?.username || ""} » ?`}
        description="Cette action supprimera définitivement l'accès pour cet utilisateur."
        confirmLabel="Supprimer"
        onConfirm={confirmDelete}
      />

      <StatusMessage status={status} onClose={fermer} />
    </div>
  );
}
