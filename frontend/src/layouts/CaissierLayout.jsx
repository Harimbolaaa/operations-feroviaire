import { BarChart3, History, TicketPlus } from "lucide-react";
import AppSidebarLayout from "../components/AppSidebarLayout";

const NAV_ITEMS = [
  { to: "/caissier/saisie", label: "Ajout", icon: TicketPlus },
  { to: "/caissier/historique", label: "Historique", icon: History },
  { to: "/caissier/bilan", label: "Bilan", icon: BarChart3 },
];

export default function CaissierLayout() {
  return <AppSidebarLayout roleLabel="Caissier" navItems={NAV_ITEMS} />;
}