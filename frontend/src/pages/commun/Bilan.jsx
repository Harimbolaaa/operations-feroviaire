import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Banknote,
  BarChart3,
  Info,
  MapPin,
  Minus,
  SlidersHorizontal,
  Ticket,
  TrendingDown,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatNombre, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Variables du Bilan voyageurs (admin) : on peut empiler les barres selon l'une d'elles et filtrer sur toutes.
const DIMENSIONS = [
  ["depart", "Gare de départ"],
  ["arrivee", "Gare d'arrivée"],
  ["zone", "Zone"],
  ["categorie", "Catégorie"],
];
// Mode « Toutes » : une barre empilée par variable, côte à côte pour chaque période, une famille de couleurs par variable.
const FAMILLES = {
  depart: ["#1d4ed8", "#2563eb", "#3b82f6", "#60a5fa", "#93c5fd"],
  arrivee: ["#15803d", "#16a34a", "#22c55e", "#4ade80", "#86efac"],
  zone: ["#c2410c", "#ea580c", "#f97316", "#fb923c", "#fdba74"],
  categorie: ["#6d28d9", "#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"],
};
const MAX_TOUTES = 4;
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
const COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#dc2626", "#8b5cf6", "#06b6d4", "#ec4899", "#84cc16"];
const MESURES = [
  { key: "passagers", label: "Passagers" },
  { key: "montant", label: "Montant (Ar)" },
];

// Écart en % par rapport à la période précédente.
function Ecart({ actuel, precedent, comparaison }) {
  if (precedent === undefined || precedent === null) return null;
  if (!precedent) {
    return (
      <div className="mt-1 text-xs text-muted-foreground">
        {actuel ? `Aucune vente sur ${comparaison}` : ""}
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

function Graphique({ titre, hauteur = 320, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-sm">
          <BarChart3 className="size-4 text-primary" />
          {titre}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div style={{ height: hauteur }}>
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}

// Info-bulle du graphique unifié
function InfoBulle({ active, payload, dateLong }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const bloc = (titre, obj) => (
    <div className="mt-1.5">
      <div className="font-semibold text-foreground">{titre}</div>
      {Object.entries(obj)
        .sort((a, b) => b[1].montant - a[1].montant)
        .slice(0, 5)
        .map(([nom, v]) => (
          <div key={nom} className="text-muted-foreground font-mono tabular-nums">
            {nom} : {formatNombre(v.montant)} Ar · {formatNombre(v.passagers)} pass.
          </div>
        ))}
    </div>
  );
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-xs shadow-md max-w-xs text-foreground">
      <div className="font-semibold mb-1">{dateLong(d.name)}</div>
      <div className="font-mono tabular-nums">
        Montant : <b>{formatNombre(d.montant)} Ar</b> · Passagers : <b>{formatNombre(d.passagers)}</b>
      </div>
      {bloc("Gare de départ", d.depart)}
      {bloc("Gare d'arrivée", d.arrivee)}
      {bloc("Zone", d.zone)}
      {bloc("Catégorie", d.categorie)}
    </div>
  );
}

export default function Bilan({ titre = "Bilan graphique", admin = false }) {
  const [periode, setPeriode] = useState(() => calculerPeriode("tout"));
  const [caissier, setCaissier] = useState("");
  const [mesureChoisie, setMesure] = useState("passagers");
  const mesure = admin ? "montant" : mesureChoisie;
  const [tri, setTri] = useState("nom");
  const [caissiers, setCaissiers] = useState([]);
  const [f, setF] = useState({ depart: "", arrivee: "", zone: "", categorie: "" });
  const [gran, setGran] = useState("mois");
  const [groupe, setGroupe] = useState("toutes");

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode, true);
    if (caissier) p.caissier = caissier;
    if (admin) {
      p.detail = 1;
      p.granularite = gran;
    }
    return p;
  }, [periode, caissier, admin, gran]);
  const { data, loading, error } = useApi("/stats/bilan", params);

  const libelle = MESURES.find((m) => m.key === mesure).label;
  const nombre = (v) => formatNombre(v);

  // Tri des graphiques par gare, catégorie et caissier : par nom ou du plus grand au plus petit.
  const vues = useMemo(() => {
    if (!data) return null;
    const trier = (liste) =>
      [...liste].sort((a, b) => (tri === "valeur" ? b[mesure] - a[mesure] : a.name.localeCompare(b.name, "fr")));
    const noms = [...new Set([...data.parGareDepart, ...data.parGareArrivee].map((d) => d.name))];
    const comparaison = noms.map((name) => ({
      name,
      depart: data.parGareDepart.find((d) => d.name === name)?.[mesure] || 0,
      arrivee: data.parGareArrivee.find((d) => d.name === name)?.[mesure] || 0,
    }));
    return {
      depart: trier(data.parGareDepart),
      arrivee: trier(data.parGareArrivee),
      categorie: trier(data.parCategorie).filter((d) => d[mesure] > 0),
      caissier: trier(data.parCaissier),
      comparaison: comparaison.sort((a, b) =>
        tri === "valeur" ? b.depart + b.arrivee - (a.depart + a.arrivee) : a.name.localeCompare(b.name, "fr")
      ),
    };
  }, [data, mesure, tri]);

  // Graphique unifié (admin)
  const lignes = useMemo(() => data?.lignes || [], [data]);
  const options = useMemo(() => {
    const uniques = (cle) => [...new Set(lignes.map((l) => l[cle]))].sort((a, b) => a.localeCompare(b, "fr"));
    return {
      depart: uniques("depart"),
      arrivee: uniques("arrivee"),
      zone: uniques("zone"),
      categorie: uniques("categorie"),
    };
  }, [lignes]);
  const filtrees = useMemo(
    () => lignes.filter((l) => Object.keys(f).every((k) => !f[k] || l[k] === f[k])),
    [lignes, f]
  );
  const filtre = Object.values(f).some(Boolean);
  const unifie = useMemo(() => {
    const toutes = groupe === "toutes";
    const dims = toutes ? DIMENSIONS : DIMENSIONS.filter(([k]) => k === groupe);
    const max = toutes ? MAX_TOUTES : MAX_SERIES;
    const tetes = {};
    const series = [];
    for (const [dim, label] of dims) {
      const parValeur = {};
      for (const l of filtrees) parValeur[l[dim]] = (parValeur[l[dim]] || 0) + l.montant;
      const classees = Object.keys(parValeur).sort((a, b) => parValeur[b] - parValeur[a]);
      tetes[dim] = classees.slice(0, max);
      tetes[dim].forEach((v, i) =>
        series.push({
          key: `${dim}|${v}`,
          stack: toutes ? dim : "montant",
          name: toutes ? `${label} : ${v}` : v,
          couleur: toutes ? FAMILLES[dim][i % FAMILLES[dim].length] : COLORS[i % COLORS.length],
        })
      );
      if (classees.length > max) {
        series.push({
          key: `${dim}|Autres`,
          stack: toutes ? dim : "montant",
          name: toutes ? `${label} : Autres` : "Autres",
          couleur: "#9ca3af",
        });
      }
    }

    const parPeriode = new Map();
    const tot = { reservations: 0, passagers: 0, montant: 0 };
    const gares = new Set();
    const ajouter = (obj, cle, l) => {
      obj[cle] = obj[cle] || { montant: 0, passagers: 0 };
      obj[cle].montant += l.montant;
      obj[cle].passagers += l.passagers;
    };
    for (const l of filtrees) {
      if (!parPeriode.has(l.periode)) {
        parPeriode.set(l.periode, {
          name: l.periode,
          montant: 0,
          passagers: 0,
          depart: {},
          arrivee: {},
          zone: {},
          categorie: {},
        });
      }
      const g = parPeriode.get(l.periode);
      g.montant += l.montant;
      g.passagers += l.passagers;
      for (const [dim] of dims) {
        const cle = `${dim}|${tetes[dim].includes(l[dim]) ? l[dim] : "Autres"}`;
        g[cle] = (g[cle] || 0) + l.montant;
      }
      for (const [dim] of DIMENSIONS) ajouter(g[dim], l[dim], l);
      tot.reservations += l.reservations;
      tot.passagers += l.passagers;
      tot.montant += l.montant;
      gares.add(l.depart);
    }
    return { serie: [...parPeriode.values()], series, toutes, totaux: { ...tot, gares: gares.size } };
  }, [filtrees, groupe]);

  const t = admin && filtre ? unifie.totaux : data?.totaux;
  const prec = admin && filtre ? null : data?.precedent;
  const vide = t && t.reservations === 0;
  const dateCourte = (v) => libellePeriode(v, data?.granularite);
  const axeGares = {
    dataKey: "name",
    tick: { fontSize: 10, fill: "var(--muted-foreground)" },
    interval: 0,
    angle: -20,
    textAnchor: "end",
    height: 60,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <BarChart3 className="size-6 text-primary shrink-0" />
        <h1 className="text-xl font-bold tracking-tight text-foreground">{titre}</h1>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <PeriodPicker value={periode} onChange={setPeriode} />
            <div className="space-y-1.5 min-w-[160px]">
              <Label className="flex items-center gap-1.5">
                <User className="size-3.5 text-muted-foreground" />
                Caissier
              </Label>
              <Select value={caissier} onChange={(e) => setCaissier(e.target.value)}>
                <option value="">Tous</option>
                {caissiers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </Select>
            </div>
            {!admin && (
              <>
                <div className="space-y-1.5 min-w-[150px]">
                  <Label className="flex items-center gap-1.5">
                    <SlidersHorizontal className="size-3.5 text-muted-foreground" />
                    Mesure affichée
                  </Label>
                  <Select value={mesure} onChange={(e) => setMesure(e.target.value)}>
                    {MESURES.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5 min-w-[180px]">
                  <Label className="flex items-center gap-1.5">
                    <ArrowUpDown className="size-3.5 text-muted-foreground" />
                    Tri des graphiques
                  </Label>
                  <Select value={tri} onChange={(e) => setTri(e.target.value)}>
                    <option value="nom">Par nom</option>
                    <option value="valeur">Du plus grand au plus petit</option>
                  </Select>
                </div>
              </>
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

          {t && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-muted/30">
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Ticket className="size-3.5 text-primary" />
                  Réservations
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(t.reservations)}</div>
                <Ecart actuel={t.reservations} precedent={prec?.reservations} comparaison={periode.comparaison} />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Users className="size-3.5 text-primary" />
                  Total passagers
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(t.passagers)}</div>
                <Ecart actuel={t.passagers} precedent={prec?.passagers} comparaison={periode.comparaison} />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <Banknote className="size-3.5 text-primary" />
                  Montant total (Ar)
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{nombre(t.montant)}</div>
                <Ecart actuel={t.montant} precedent={prec?.montant} comparaison={periode.comparaison} />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                  <MapPin className="size-3.5 text-primary" />
                  Gares de départ
                </div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{t.gares}</div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {vide && (
        <Alert>
          <Info />
          <AlertDescription>Aucune donnée pour cette période.</AlertDescription>
        </Alert>
      )}

      {data && !vide && admin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="size-4 text-primary" />
              Histogramme dans le temps : montant (Ar){" "}
              {groupe === "toutes"
                ? "par gare de départ, gare d'arrivée, zone et catégorie"
                : `par ${DIMENSIONS.find(([k]) => k === groupe)[1].toLowerCase()}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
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
                <Label>Barres</Label>
                <Select value={groupe} onChange={(e) => setGroupe(e.target.value)}>
                  <option value="toutes">Les 4 variables côte à côte</option>
                  {DIMENSIONS.map(([k, label]) => (
                    <option key={k} value={k}>
                      {label} seule
                    </option>
                  ))}
                </Select>
              </div>
              {DIMENSIONS.map(([cle, label]) => (
                <div className="space-y-1.5" key={cle}>
                  <Label>Filtre : {label}</Label>
                  <Select value={f[cle]} onChange={(e) => setF({ ...f, [cle]: e.target.value })}>
                    <option value="">Tous</option>
                    {options[cle].map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              Pour chaque période, les barres donnent le montant (Ar) : en mode « côte à côte », une barre par variable
              (bleu = gare de départ, vert = gare d'arrivée, orange = zone, violet = catégorie), chacune découpée par
              valeur. Survolez une période pour voir le détail.
            </p>

            <div className="h-[480px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={unifie.serie}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={dateCourte}
                    height={50}
                    label={{
                      value: { jour: "Jour", mois: "Mois", annee: "Année" }[data.granularite],
                      position: "insideBottom",
                      offset: -2,
                      fontSize: 11,
                    }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={nombre}
                    label={{ value: "Montant (Ar)", angle: -90, position: "insideLeft", fontSize: 11 }}
                  />
                  <Tooltip content={<InfoBulle dateLong={(v) => libellePeriode(v, data.granularite, true)} />} />
                  <Legend verticalAlign="top" />
                  {unifie.series.map((sr) => (
                    <Bar key={sr.key} stackId={sr.stack} dataKey={(d) => d[sr.key] || 0} name={sr.name} fill={sr.couleur} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {filtrees.length === 0 && (
              <Alert variant="warning">
                <AlertTriangle />
                <AlertDescription>Aucune donnée pour ces filtres.</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {vues && !vide && !admin && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Graphique titre={`${libelle} par gare de départ`}>
              <BarChart data={vues.depart}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis {...axeGares} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`${libelle} par catégorie`}>
              <PieChart>
                <Pie
                  data={vues.categorie}
                  dataKey={mesure}
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={({ value }) => nombre(value)}
                  isAnimationActive={false}
                >
                  {vues.categorie.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={nombre} />
                <Legend />
              </PieChart>
            </Graphique>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Graphique titre={`${libelle} par zone`} hauteur={300}>
              <BarChart data={data.parZone}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`${libelle} par gare d'arrivée`}>
              <BarChart data={vues.arrivee}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis {...axeGares} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </Graphique>
          </div>

          <Graphique titre={`${libelle} par gare : départs et arrivées`} hauteur={380}>
            <BarChart data={vues.comparaison}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis {...axeGares} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} height={70} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
              <Tooltip formatter={nombre} />
              <Legend />
              <Bar dataKey="depart" name="Au départ" fill="#2563eb" radius={[4, 4, 0, 0]} />
              <Bar dataKey="arrivee" name="À l'arrivée" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </Graphique>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Graphique titre={`${libelle} par caissier`} hauteur={300}>
              <BarChart data={vues.caissier}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
                <Tooltip formatter={nombre} />
                <Bar dataKey={mesure} name={libelle} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </Graphique>
            <Graphique titre={`Évolution dans le temps (par ${data.granularite})`} hauteur={300}>
              <LineChart data={data.evolution}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickFormatter={dateCourte} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickFormatter={nombre} />
                <Tooltip formatter={nombre} labelFormatter={(v) => libellePeriode(v, data.granularite, true)} />
                <Line type="monotone" dataKey={mesure} stroke="#2563eb" strokeWidth={2} name={libelle} />
              </LineChart>
            </Graphique>
          </div>
        </div>
      )}
    </div>
  );
}
