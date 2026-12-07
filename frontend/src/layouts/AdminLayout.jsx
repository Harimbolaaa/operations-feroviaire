import {
  BarChart3,
  FileSpreadsheet,
  PackageSearch,
  Settings,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from "lucide-react";
import AppSidebarLayout from "../components/AppSidebarLayout";

const NAV_ITEMS = [
  { to: "/admin/bilan", label: "Bilan voyageurs", icon: BarChart3 },
  { to: "/admin", label: "Statistiques Voyageurs", icon: FileSpreadsheet, end: true },
  { to: "/admin/statistiques-marchandises", label: "Statistiques Marchandises", icon: PackageSearch },
  { to: "/admin/marchandises", label: "Bilan Marchandises", icon: TrendingUp },
  { to: "/admin/parametres", label: "Paramètres Voyageurs", icon: Settings },
  { to: "/admin/parametre-marchandise", label: "Paramètres Marchandises", icon: SlidersHorizontal },
  { to: "/admin/utilisateurs", label: "Utilisateurs", icon: Users },
];

export default function AdminLayout() {
  return <AppSidebarLayout roleLabel="Administrateur" navItems={NAV_ITEMS} />;
}
