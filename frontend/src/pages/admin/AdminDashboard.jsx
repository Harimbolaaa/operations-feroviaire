import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CalendarRange,
  Download,
  FileSpreadsheet,
  MapPin,
  Printer,
  Ticket,
  User,
  Users,
} from "lucide-react";
import api from "../../api";
import { useApi } from "../../hooks";
import { calculerPeriode, paramsPeriode, formatDateFR } from "../../utils/dates";
import PeriodPicker from "../../components/PeriodPicker";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

const fmt = (n) => Number(n || 0).toLocaleString("fr-FR");
const EMPTY_GROUP = () => ({ nombre: 0, montant: 0 });
// Toutes les périodes sauf "Toutes les dates" : le rapport porte toujours sur une période précise.
const MODES = ["jour", "mois", "semestre", "annee", "plage"];

export default function AdminDashboard() {
  const [periode, setPeriode] = useState(() => calculerPeriode("mois"));
  const [caissier, setCaissier] = useState("");
  const [caissiers, setCaissiers] = useState([]);
  const [busy, setBusy] = useState("");
  const [exportError, setExportError] = useState("");
  const reportRef = useRef(null);

  useEffect(() => {
    api.get("/users/noms").then((r) => setCaissiers(r.data)).catch(() => {});
  }, []);

  // Le serveur renvoie les lignes déjà regroupées (date, trajet, billet, catégorie).
  const params = useMemo(() => {
    if (periode.incomplet) return null;
    const p = paramsPeriode(periode);
    if (caissier) p.caissier = caissier;
    return p;
  }, [periode, caissier]);
  const { data, loading, error: loadError } = useApi("/stats/tableau", params);
  const error = exportError || loadError;

  const categories = useMemo(() => {
    if (!data) return [];
    const liste = [...data.categories];
    data.lignes.forEach((l) => {
      if (!liste.includes(l.categorie)) liste.push(l.categorie);
    });
    return liste;
  }, [data]);

  const tableRows = useMemo(() => {
    if (!data) return [];
    const map = new Map();
    data.lignes.forEach((l) => {
      const key = `${l.date}|${l.depart}|${l.arrivee}|${l.billet}`;
      if (!map.has(key)) {
        map.set(key, {
          date: l.date,
          depart: l.depart,
          arrivee: l.arrivee,
          zone: "-",
          billet: l.billet,
          passagers: 0,
          montant: 0,
          groupes: {},
        });
      }
      const line = map.get(key);
      if (line.zone === "-" && l.zone_numero) line.zone = `Zone ${l.zone_numero}`;
      const g = line.groupes[l.categorie] || (line.groupes[l.categorie] = EMPTY_GROUP());
      g.nombre += l.nombre;
      g.montant += l.montant;
      line.passagers += l.nombre;
      line.montant += l.montant;
    });
    return Array.from(map.values());
  }, [data]);

  const totals = useMemo(() => {
    const t = { nombre: 0, montant: 0, groupes: {} };
    categories.forEach((c) => {
      t.groupes[c] = EMPTY_GROUP();
    });
    tableRows.forEach((line) => {
      Object.entries(line.groupes).forEach(([c, g]) => {
        t.groupes[c].nombre += g.nombre;
        t.groupes[c].montant += g.montant;
        t.nombre += g.nombre;
        t.montant += g.montant;
      });
    });
    return t;
  }, [tableRows, categories]);

  const nomCaissier = caissiers.find((c) => String(c.id) === String(caissier))?.nom;
  const periodLabel = periode.label + (nomCaissier ? ` — Caissier : ${nomCaissier}` : "");
  const fileBase = `Statistiques_${periode.label.replace(/[^0-9A-Za-zÀ-ÿ]+/g, "_")}`;
  const groupe = (line, c) => line.groupes[c] || EMPTY_GROUP();

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const aoa = [
      ["Gare FCE Fianarantsoa — Statistiques des voyageurs"],
      [periodLabel],
      [],
      [
        "Date",
        "Gare de départ",
        "Gare d'arrivée",
        "Zone",
        "Billet",
        "Nombre passagers",
        ...categories.flatMap((c) => [`${c} Nombre`, `${c} Montant`]),
      ],
    ];
    tableRows.forEach((line) => {
      aoa.push([
        formatDateFR(line.date),
        line.depart,
        line.arrivee,
        line.zone,
        line.billet,
        line.passagers,
        ...categories.flatMap((c) => [groupe(line, c).nombre, groupe(line, c).montant]),
      ]);
    });
    aoa.push([
      `TOTAL : ${fmt(totals.montant)}`,
      "",
      "",
      "",
      "",
      totals.nombre,
      ...categories.flatMap((c) => [totals.groupes[c].nombre, totals.groupes[c].montant]),
    ]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [
      { wch: 12 },
      { wch: 18 },
      { wch: 18 },
      { wch: 8 },
      { wch: 10 },
      { wch: 16 },
      ...categories.flatMap((c) => [{ wch: c.length + 8 }, { wch: c.length + 9 }]),
    ];
    XLSX.utils.book_append_sheet(wb, ws, "Statistiques");
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
  };

  const exportPdf = async () => {
    if (!reportRef.current) return;
    setBusy("pdf");
    setExportError("");
    try {
      reportRef.current.classList.add("pdf-export");
      await new Promise((resolve) => setTimeout(resolve, 50));
      const canvas = await html2canvas(reportRef.current, {
        scale: 1.6,
        backgroundColor: "#ffffff",
        logging: false,
      });
      reportRef.current.classList.remove("pdf-export");
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 6;
      const imgW = pageW - margin * 2;
      const imgH = (canvas.height * imgW) / canvas.width;
      let remaining = imgH;
      let offset = 0;
      pdf.addImage(imgData, "PNG", margin, margin, imgW, imgH);
      remaining -= pageH - margin * 2;
      while (remaining > 0) {
        offset += pageH - margin * 2;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", margin, margin - offset, imgW, imgH);
        remaining -= pageH - margin * 2;
      }
      const blob = pdf.output("blob");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${fileBase}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
    } catch (e) {
      reportRef.current?.classList.remove("pdf-export");
      console.error(e);
      setExportError("Erreur lors de la génération du PDF : " + (e?.message || e));
    } finally {
      setBusy("");
    }
  };

  const printReport = () => {
    const previousTitle = document.title;
    document.title = "";
    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };
    window.addEventListener("afterprint", restoreTitle);
    window.print();
    window.setTimeout(restoreTitle, 3000);
  };

  const cell = (group) => ({
    nombre: group.nombre ? group.nombre : "",
    montant: group.montant ? fmt(group.montant) : "",
  });
  const exportImpossible = !data || tableRows.length === 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap no-print">
        <div className="flex items-center gap-2.5">
          <Users className="size-6 text-primary shrink-0" />
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Statistiques Voyageurs — Administration
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" onClick={printReport} disabled={exportImpossible}>
            <Printer className="size-4" />
            Imprimer
          </Button>
          <Button onClick={exportPdf} disabled={busy === "pdf" || exportImpossible}>
            <Download className="size-4" />
            {busy === "pdf" ? "PDF..." : "Télécharger en PDF"}
          </Button>
          <Button variant="success" onClick={exportExcel} disabled={exportImpossible}>
            <FileSpreadsheet className="size-4" />
            Exporter en Excel
          </Button>
        </div>
      </div>

      <Card className="no-print">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange className="size-4 text-primary" />
            Période (obligatoire)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <PeriodPicker value={periode} onChange={setPeriode} modes={MODES} />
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
            <div className="text-xs text-muted-foreground pb-2">
              {periode.erreur ||
                (periode.incomplet
                  ? "Choisissez la période."
                  : loading
                    ? "Chargement..."
                    : `${tableRows.length} ligne(s) — ${periodLabel}`)}
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-lg border border-border bg-muted/30">
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Users className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {totals.nombre.toLocaleString("fr-FR")}
                </div>
                <div className="text-xs text-muted-foreground">Voyageurs</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Banknote className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{fmt(totals.montant)}</div>
                <div className="text-xs text-muted-foreground">Montant total (Ar)</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Ticket className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">
                  {data?.enregistrements ?? 0}
                </div>
                <div className="text-xs text-muted-foreground">Enregistrements</div>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <MapPin className="size-5" />
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-primary tabular-nums">{data?.gares ?? 0}</div>
                <div className="text-xs text-muted-foreground">Gares de départ</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="stats-report" ref={reportRef}>
        <div className="print-report-header">
          <div className="print-report-title">Gare FCE Fianarantsoa</div>
          <div className="print-report-subtitle">Statistiques des voyageurs - {periodLabel}</div>
        </div>

        <div className="report-header">
          <h2>Gare FCE Fianarantsoa</h2>
          <h3>Statistiques des voyageurs — {periodLabel}</h3>
        </div>

        <div className="report-table-block">
          <div className="report-scroll">
            <table className="report-table big-table">
              <thead>
                <tr>
                  <th rowSpan={2}>Date</th>
                  <th rowSpan={2}>Gare de départ</th>
                  <th rowSpan={2}>Gare d'arrivée</th>
                  <th rowSpan={2}>Zone</th>
                  <th rowSpan={2}>Billet</th>
                  <th rowSpan={2}>Nombre passagers</th>
                  {categories.map((c) => (
                    <th key={c} colSpan={2}>
                      {c}
                    </th>
                  ))}
                </tr>
                <tr>
                  {categories.map((c) => [<th key={c + "n"}>Nombre</th>, <th key={c + "m"}>Montant</th>])}
                </tr>
              </thead>
              <tbody>
                {tableRows.length === 0 && (
                  <tr>
                    <td colSpan={6 + categories.length * 2}>
                      {loading ? "Chargement..." : "Aucune donnée pour cette période."}
                    </td>
                  </tr>
                )}
                {tableRows.map((line, i) => (
                  <tr key={i}>
                    <td>{formatDateFR(line.date)}</td>
                    <td>{line.depart}</td>
                    <td>{line.arrivee}</td>
                    <td>{line.zone}</td>
                    <td>{line.billet}</td>
                    <td>{line.passagers}</td>
                    {categories.map((c) => {
                      const g = cell(groupe(line, c));
                      return [<td key={c + "n"}>{g.nombre}</td>, <td key={c + "m"}>{g.montant}</td>];
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={5}>TOTAL : {fmt(totals.montant)}</td>
                  <td>{totals.nombre}</td>
                  {categories.map((c) => [
                    <td key={c + "n"}>{totals.groupes[c].nombre}</td>,
                    <td key={c + "m"}>{fmt(totals.groupes[c].montant)}</td>,
                  ])}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
