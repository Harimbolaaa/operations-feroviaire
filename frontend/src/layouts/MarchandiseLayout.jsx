import { History, PackagePlus, TrendingUp } from "lucide-react";
import AppSidebarLayout from "../components/AppSidebarLayout";

const NAV_ITEMS = [
  { to: "/marchandise", label: "Ajout", icon: PackagePlus, end: true },
  { to: "/marchandise/historique", label: "Historique", icon: History },
  { to: "/marchandise/bilan", label: "Bilan", icon: TrendingUp },
];

export default function MarchandiseLayout() {
  return <AppSidebarLayout roleLabel="Agent marchandises" navItems={NAV_ITEMS} />;
}