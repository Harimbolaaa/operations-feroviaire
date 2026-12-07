import { Calendar, CalendarDays, Filter, RotateCcw } from "lucide-react";
import { MOIS } from "../utils/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";

const ANNEE_COURANTE = new Date().getFullYear();
const ANNEES = [];
for (let y = ANNEE_COURANTE + 1; y >= 2020; y--) ANNEES.push(y);

// Filtres des listes d'expéditions : date précise, mois et année (utilisables séparément).
export default function FiltresDate({ filters, onChange }) {
  const actifs = filters.date || filters.mois || filters.annee;
  return (
    <Card className="mb-4">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Filter className="size-4 text-primary" />
            Filtres
          </CardTitle>
          {actifs && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => onChange({ date: "", mois: "", annee: "" })}
            >
              <RotateCcw className="size-3.5" />
              Effacer les filtres
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label>
              <Calendar className="size-3.5" />
              Date
            </Label>
            <Input
              type="date"
              value={filters.date}
              onChange={(e) => onChange({ date: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>
              <CalendarDays className="size-3.5" />
              Mois
            </Label>
            <Select value={filters.mois} onChange={(e) => onChange({ mois: e.target.value })}>
              <option value="">Tous</option>
              {MOIS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>
              <CalendarDays className="size-3.5" />
              Année
            </Label>
            <Select value={filters.annee} onChange={(e) => onChange({ annee: e.target.value })}>
              <option value="">Toutes</option>
              {ANNEES.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
