import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Boxes,
  Filter,
  Info,
  Layers,
  Minus,
  Package,
  Scale,
  TrendingDown,
  TrendingUp,
  User,
} from "lucide-react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatNombre, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import { ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

const COLORS = ["#ea580c", "#2563eb", "#16a34a", "#f59e0b", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const COULEUR_MONTANT = "var(--foreground)";
// Variables du Bilan marchandises (admin) : on peut empiler les barres selon l'une d'elles et filtrer sur toutes.
const DIMENSIONS = [
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["designation", "Désignation"],
  ["type", "Type"],
];
// Variables du Bilan marchandises du caissier : même principe, avec le client en plus, et sans aucune valeur monétaire.
const DIMENSIONS_CAISSIER = [
  ["client", "Client"],
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["type", "Type"],
  ["designation", "Désignation"],
];
const FILTRES_VIDES = { client: "", depart: "", arrivee: "", zone: "", type: "", designation: "" };
const MAX_SERIES = 8;
const GRANULARITES = [
  ["jour", "Jour"],
  ["mois", "Mois"],
  ["annee", "Année"],
];
const libellePeriode = (v, gran, long) =>
  gran === "annee"
    ? v
    : gran === "mois"
      ? `${v.slice(5, 7)}/${v.slice(0, 4)}`
      : long
        ? formatDateFR(v)
        : formatDateFR(v).slice(0, 5);

// Écart en % par rapport à la période précédente.
function Ecart({ actuel, precedent, comparaison }) {
  if (precedent === undefined || precedent === null) return null;
  if (!precedent) {
    return (
      <div className="mt-1 text-xs text-muted-foreground">
        {actuel ? `Aucune expédition sur ${comparaison}` : ""}
      </div>
    );
  }
  const pct = ((actuel - precedent) / precedent) * 100;
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  const colorClass =
    pct > 0
      ? "text-emerald-600 dark:text-emerald-400"
      : pct < 0
        ? "text-destructive"
        : "text-muted-foreground";
  return (
    <div
      className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${colorClass}`}
      title={`${formatNombre(precedent)} sur ${comparaison}`}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="tabular-nums">
        {pct > 0 ? "+" : pct < 0 ? "−" : ""}
        {Math.abs(pct).toFixed(1).replace(".", ",")} %
      </span>
      <span className="text-muted-foreground font-normal">par rapport à {comparaison}</span>
    </div>
  );
}

// Info-bulle du graphique : pour la période survolée, le poids (et le montant en version complète),
// puis le détail par zone, par type (et par désignation en version complète).
function InfoBulle({ active, payload, dateLong, complet }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const liste = (obj, n = 5) => Object.entries(obj).sort((a, b) => b[1].poids - a[1].poids).slice(0, n);
  const bloc = (titre, obj) => (
    <div className="mt-1.5">
      <div className="font-semibold text-foreground">{titre}</div>
      {liste(obj).map(([nom, v]) => (
        <div key={nom} className="text-muted-foreground font-mono tabular-nums">
          {nom} : {formatNombre(v.poids)} kg{complet && <> · {formatNombre(v.montant)} Ar</>}
        </div>
      ))}
    </div>
  );
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-md max-w-xs text-foreground">
      <div className="font-semibold mb-1">{dateLong(d.name)}</div>
      <div className="font-mono tabular-nums">
        Poids : <b>{formatNombre(d.poids)} kg</b>
        {complet && (
          <>
            {" "}
            · Montant : <b>{formatNombre(d.montant)} Ar</b>
          </>
        )}
      </div>
      {complet && bloc("Gare de départ", d.depart)}
      {complet && bloc("Gare d'arrivée", d.arrivee)}
      {bloc("Zone", d.zones || d.zone)}
      {bloc("Type", d.types || d.type)}
      {complet && bloc("Désignation", d.designation)}
    </div>
  );
}

// Info-bulle de l'histogramme du caissier : le poids de la période, puis sa répartition par client, gares, zone, type et désignation.
function InfoBulleCaissier({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-md max-w-xs text-foreground">
      <div className="font-semibold mb-1">{dateLong(d.name)}</div>
      <div className="font-mono tabular-nums">
        Poids : <b>{formatNombre(d.poids)} kg</b>
      </div>
      {DIMENSIONS_CAISSIER.map(([dim, label]) => (
        <div key={dim} className="mt-1.5">
          <div className="font-semibold">{label}</div>
          {Object.entries(d[dim])
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([nom, v]) => (
              <div key={nom} className="text-muted-foreground font-mono tabular-nums">
                {nom} : {formatNombre(v)} kg
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

export default function Bilan({ titre = "Bilan des expéditions", parAgent = false, complet = false }) {
  const [periode, setPeriode] = useState(() => calculerPeriode("tout"));
  const [agent, setAgent] = useState("");
  const [fZone, setFZone] = useState("");
  const [fType, setFType] = useState("");
  const [fDesignation, setFDesignation] = useState("");
  const [fDepart, setFDepart] = useState("");
  const [fArrivee, setFArrivee] = useState("");
  const [gran, setGran] = useState("mois");
  const [groupe, setGroupe] = useState("type");
  const [agents, setAgents] = useState([]);
  const [fc, setFc] = useState(FILTRES_VIDES);
  const [groupeC, setGroupeC] = useState("type");

  useEffect(() => {
    if (!parAgent) return;
    api
      .get("/users/noms", { params: { role: "marchandise" } })
      .then((r) => setAgents(r.data))
      .catch(() => {});
  }, [parAgent]);

  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode, true);
    if (agent) p.agent = agent;
    if (complet) p.granularite = gran;
    return p;
  }, [periode, agent, complet, gran]);
  const { data, loading, error } = useApi("/marchandises/bilan", params);

  const nombre = (v) => formatNombre(v);
  const lignes = useMemo(() => data?.lignes || [], [data]);
  const options = useMemo(
    () => ({
      zones: [...new Set(lignes.map((l) => l.zone))],
      types: [...new Set(lignes.map((l) => l.type))],
      designations: [...new Set(lignes.map((l) => l.designation))].sort((a, b) => a.localeCompare(b, "fr")),
      departs: [...new Set(lignes.map((l) => l.depart))].sort((a, b) => a.localeCompare(b, "fr")),
      arrivees: [...new Set(lignes.map((l) => l.arrivee))].sort((a, b) => a.localeCompare(b, "fr")),
    }),
    [lignes]
  );

  const filtrees = useMemo(
    () =>
      lignes.filter(
        (l) =>
          (!fZone || l.zone === fZone) &&
          (!fType || l.type === fType) &&
          (!complet ||
            ((!fDesignation || l.designation === fDesignation) &&
              (!fDepart || l.depart === fDepart) &&
              (!fArrivee || l.arrivee === fArrivee)))
      ),
    [lignes, fZone, fType, fDesignation, fDepart, fArrivee, complet]
  );
  const filtre = Boolean(fZone || fType || (complet && (fDesignation || fDepart || fArrivee)));

  const { totaux } = useMemo(() => {
    const tot = { expeditions: 0, colis: 0, poids: 0, montant: 0 };
    for (const l of filtrees) {
      tot.expeditions += l.expeditions;
      tot.colis += l.colis;
      tot.poids += l.poids;
      tot.montant += l.montant;
    }
    return { totaux: tot };
  }, [filtrees]);

  // Histogramme du caissier : filtres sur les six variables, poids empilé selon la variable choisie.
  const filtreesC = useMemo(
    () => (complet ? [] : lignes.filter((l) => Object.keys(fc).every((k) => !fc[k] || l[k] === fc[k]))),
    [lignes, fc, complet]
  );
  const optionsC = useMemo(() => {
    const out = {};
    for (const [dim] of DIMENSIONS_CAISSIER) {
      out[dim] = [...new Set(lignes.map((l) => l[dim]))].sort((a, b) => String(a).localeCompare(String(b), "fr"));
    }
    return out;
  }, [lignes]);
  const uniC = useMemo(() => {
    const parValeur = {};
    for (const l of filtreesC) parValeur[l[groupeC]] = (parValeur[l[groupeC]] || 0) + l.poids;
    const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
    const tete = classees.slice(0, MAX_SERIES);
    const cles = classees.length > MAX_SERIES ? [...tete, "Autres"] : tete;
    const parPeriode = new Map();
    const tot = { expeditions: 0, colis: 0, poids: 0 };
    for (const l of filtreesC) {
      if (!parPeriode.has(l.periode)) {
        const g = { name: l.periode, poids: 0 };
        for (const [dim] of DIMENSIONS_CAISSIER) g[dim] = {};
        parPeriode.set(l.periode, g);
      }
      const g = parPeriode.get(l.periode);
      g.poids += l.poids;
      const cle = tete.includes(l[groupeC]) ? l[groupeC] : "Autres";
      g["s_" + cle] = (g["s_" + cle] || 0) + l.poids;
      for (const [dim] of DIMENSIONS_CAISSIER) g[dim][l[dim]] = (g[dim][l[dim]] || 0) + l.poids;
      tot.expeditions += l.expeditions;
      tot.colis += l.colis;
      tot.poids += l.poids;
    }
    return { serie: [...parPeriode.values()], cles, totaux: tot };
  }, [filtreesC, groupeC]);
  const filtreCourant = complet ? filtre : Object.values(fc).some(Boolean);

  // Histogramme unique (admin)
  const uni = useMemo(() => {
    if (!complet) return null;
    const parValeur = {};
    for (const l of filtrees) parValeur[l[groupe]] = (parValeur[l[groupe]] || 0) + l.poids;
    const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
    const tete = classees.slice(0, MAX_SERIES);
    const cles = classees.length > MAX_SERIES ? [...tete, "Autres"] : tete;
    const parPeriode = new Map();
    const ajouter = (obj, cle, l) => {
      obj[cle] = obj[cle] || { poids: 0, montant: 0 };
      obj[cle].poids += l.poids;
      obj[cle].montant += l.montant;
    };
    for (const l of filtrees) {
      if (!parPeriode.has(l.periode)) {
        parPeriode.set(l.periode, {
          name: l.periode,
          poids: 0,
          montant: 0,
          depart: {},
          arrivee: {},
          zone: {},
          designation: {},
          type: {},
        });
      }
      const g = parPeriode.get(l.periode);
      g.poids += l.poids;
      g.montant += l.montant;
      const cle = tete.includes(l[groupe]) ? l[groupe] : "Autres";
      g["s_" + cle] = (g["s_" + cle] || 0) + l.poids;
      for (const [dim] of DIMENSIONS) ajouter(g[dim], l[dim], l);
    }
    return { serie: [...parPeriode.values()], cles };
  }, [filtrees, groupe, complet]);

  const t = data?.totaux;
  const prec = filtreCourant ? null : data?.precedent;
  const dateCourte = (v) => libellePeriode(v, data?.granularite);
  const dateLong = (v) => libellePeriode(v, data?.granularite, true);
  const libelleAxe = { jour: "Jour", mois: "Mois", annee: "Année" }[data?.granularite] || "Date";
  const vide = t && t.expeditions === 0;
  const affiche = filtreCourant ? (complet ? totaux : uniC.totaux) : t;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <TrendingUp className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">{titre}</h1>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <PeriodPicker value={periode} onChange={setPeriode} />
            {parAgent && (
              <div className="space-y-1.5 min-w-[160px]">
                <Label className="flex items-center gap-1.5">
                  <User className="size-3.5 text-muted-foreground" />
                  Agent
                </Label>
                <Select value={agent} onChange={(e) => setAgent(e.target.value)}>
                  <option value="">Tous</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nom}
                    </option>
                  ))}
                </Select>
              </div>
            )}
            <div className="text-xs text-muted-foreground pb-2">
              {periode.erreur || (periode.incomplet ? "Choisissez la période." : loading ? "Chargement..." : periode.label)}
            </div>
          </div>

          {error && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {affiche && (
            <div
              className={`grid grid-cols-1 sm:grid-cols-2 ${complet ? "lg:grid-cols-4" : "lg:grid-cols-3"} divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-muted/30`}
            >
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Package className="size-3.5 text-primary" />
                  Expéditions
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(affiche.expeditions)}</div>
                <Ecart actuel={affiche.expeditions} precedent={prec?.expeditions} comparaison={periode.comparaison} />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Boxes className="size-3.5 text-primary" />
                  Colis
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(affiche.colis)}</div>
                <Ecart actuel={affiche.colis} precedent={prec?.colis} comparaison={periode.comparaison} />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Scale className="size-3.5 text-primary" />
                  Poids total (kg)
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(affiche.poids)}</div>
                <Ecart actuel={affiche.poids} precedent={prec?.poids} comparaison={periode.comparaison} />
              </div>
              {complet && (
                <div className="p-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                    <Banknote className="size-3.5 text-primary" />
                    Montant total (Ar)
                  </div>
                  <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(affiche.montant)}</div>
                  <Ecart actuel={affiche.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {vide && (
        <Alert>
          <Info />
          <AlertDescription>Aucune expédition pour cette période.</AlertDescription>
        </Alert>
      )}

      {data && !vide && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="size-4 text-primary" />
              {complet
                ? `Histogramme dans le temps : poids (kg) par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()} et montant (Ar)`
                : `Histogramme dans le temps : poids (kg) par ${DIMENSIONS_CAISSIER.find(([k]) => k === groupeC)[1].toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!complet && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <Layers className="size-3.5 text-muted-foreground" />
                    Barres empilées par
                  </Label>
                  <Select value={groupeC} onChange={(e) => setGroupeC(e.target.value)}>
                    {DIMENSIONS_CAISSIER.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                {DIMENSIONS_CAISSIER.map(([dim, label]) => (
                  <div className="space-y-1.5" key={dim}>
                    <Label className="flex items-center gap-1.5">
                      <Filter className="size-3 text-muted-foreground" />
                      {label}
                    </Label>
                    <Select value={fc[dim]} onChange={(e) => setFc({ ...fc, [dim]: e.target.value })}>
                      <option value="">Tous</option>
                      {optionsC[dim].map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </Select>
                  </div>
                ))}
              </div>
            )}

            {complet && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                <div className="space-y-1.5">
                  <Label>Zone</Label>
                  <Select value={fZone} onChange={(e) => setFZone(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.zones.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Type</Label>
                  <Select value={fType} onChange={(e) => setFType(e.target.value)}>
                    <option value="">Tous</option>
                    {options.types.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Évolution par</Label>
                  <Select value={gran} onChange={(e) => setGran(e.target.value)}>
                    {GRANULARITES.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Barres empilées par</Label>
                  <Select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                    {DIMENSIONS.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Gare de départ</Label>
                  <Select value={fDepart} onChange={(e) => setFDepart(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.departs.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Gare d'arrivée</Label>
                  <Select value={fArrivee} onChange={(e) => setFArrivee(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.arrivees.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Désignation</Label>
                  <Select value={fDesignation} onChange={(e) => setFDesignation(e.target.value)}>
                    <option value="">Toutes</option>
                    {options.designations.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              {complet
                ? "Chaque barre est une période ; ses couleurs montrent la répartition du poids selon la variable choisie. La courbe représente le montant (Ar, axe de droite). Survolez une période pour voir le détail complet."
                : "Chaque barre est une période ; ses couleurs montrent la répartition du poids selon la variable choisie. Survolez une période pour voir le détail par client, gares, zone, type et désignation."}
            </p>

            {complet ? (
              <div className="h-[480px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={uni.serie}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={dateCourte}
                      label={{ value: libelleAxe, position: "insideBottom", offset: -2, fontSize: 11 }}
                      height={50}
                    />
                    <YAxis
                      yAxisId="poids"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={nombre}
                      label={{ value: "Poids (kg)", angle: -90, position: "insideLeft", fontSize: 11 }}
                    />
                    <YAxis
                      yAxisId="montant"
                      orientation="right"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={nombre}
                      label={{ value: "Montant (Ar)", angle: 90, position: "insideRight", fontSize: 11 }}
                    />
                    <Tooltip content={<InfoBulle dateLong={dateLong} complet />} />
                    <Legend verticalAlign="top" />
                    {uni.cles.map((c, i) => (
                      <Bar
                        key={c}
                        yAxisId="poids"
                        stackId="poids"
                        dataKey={"s_" + c}
                        name={`${c} (kg)`}
                        fill={c === "Autres" ? "#9ca3af" : COLORS[i % COLORS.length]}
                      />
                    ))}
                    <Line
                      yAxisId="montant"
                      type="monotone"
                      dataKey="montant"
                      name="Montant (Ar)"
                      stroke={COULEUR_MONTANT}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[460px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={uniC.serie}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={dateCourte}
                      label={{ value: libelleAxe, position: "insideBottom", offset: -2, fontSize: 11 }}
                      height={50}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickFormatter={nombre}
                      label={{ value: "Poids (kg)", angle: -90, position: "insideLeft", fontSize: 11 }}
                    />
                    <Tooltip content={<InfoBulleCaissier dateLong={dateLong} />} />
                    <Legend verticalAlign="top" />
                    {uniC.cles.map((c, i) => (
                      <Bar
                        key={c}
                        stackId="poids"
                        dataKey={"s_" + c}
                        name={`${c} (kg)`}
                        fill={c === "Autres" ? "#9ca3af" : COLORS[i % COLORS.length]}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {(complet ? filtrees : filtreesC).length === 0 && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertDescription>Aucune donnée pour ces filtres.</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
