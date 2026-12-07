import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Printer, X } from "lucide-react";
import { formatDateFR, formatNombre } from "../utils/dates";
import { Button } from "@/components/ui/button";

// Logo de la gare : déposer le fichier dans frontend/public/logo-fce.png.
const LOGO = "/logo-fce.png";

function Logo() {
  const [absent, setAbsent] = useState(false);
  if (absent) return <div className="recu-logo-secours">FCE</div>;
  return <img className="recu-logo" src={LOGO} alt="Logo Gare FCE Fianarantsoa" onError={() => setAbsent(true)} />;
}

function Ligne({ label, children }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="recu-ligne">
      <span className="recu-label">{label}</span>
      <span className="recu-valeur">{children}</span>
    </div>
  );
}

// Reçu (ticket) affiché automatiquement après l'enregistrement d'un billet.
export default function Recu({ recu, onClose }) {
  const boutonRef = useRef(null);
  const fermer = useRef(onClose);
  useEffect(() => { fermer.current = onClose; });

  useEffect(() => {
    document.body.classList.add("recu-ouvert");
    boutonRef.current?.focus();
    const touche = (e) => { if (e.key === "Escape") fermer.current(); };
    window.addEventListener("keydown", touche);
    return () => {
      document.body.classList.remove("recu-ouvert");
      window.removeEventListener("keydown", touche);
    };
  }, []);

  const numero = String(recu.id ?? "").padStart(6, "0");
  const prixUnitaireAffiche = recu.prixUnitaire > 0 && recu.prixUnitaire * recu.nombre === recu.montant;

  return createPortal(
    <div className="recu-overlay" onClick={onClose}>
      <div className="recu-dialog" role="dialog" aria-modal="true" aria-label="Reçu" onClick={(e) => e.stopPropagation()}>
        <div className="recu-print">
          <div className="recu-entete">
            <Logo />
            <div className="recu-gare">Gare FCE Fianarantsoa</div>
            <div className="recu-titre">Reçu · Ticket de transport</div>
            {recu.id != null && <div className="recu-numero">N° {numero}</div>}
          </div>

          <div className="recu-trajet">
            <div>
              <div className="recu-label">Départ</div>
              <div className="recu-gare-nom">{recu.gareDepart || "-"}</div>
            </div>
            <div className="recu-fleche" aria-hidden="true">→</div>
            <div>
              <div className="recu-label">Arrivée</div>
              <div className="recu-gare-nom">{recu.gareArrivee || "-"}</div>
            </div>
          </div>

          <div className="recu-corps">
            <Ligne label="Type de billet">{recu.billet}</Ligne>
            <Ligne label="Catégorie">{recu.categorie}</Ligne>
            <Ligne label="Zone">{recu.zone ? "Zone " + recu.zone : ""}</Ligne>
            <Ligne label="Date">{formatDateFR(recu.date)}</Ligne>
            <Ligne label="Heure">{recu.heure}</Ligne>
            <div className="recu-ligne">
              <span className="recu-label">Nom du client</span>
              <span className="recu-valeur">{recu.nom_passager || "-"}</span>
            </div>
            <Ligne label="Téléphone">{recu.telephone}</Ligne>
            <Ligne label="Nombre de passagers">{recu.nombre}</Ligne>
            {prixUnitaireAffiche && <Ligne label="Tarif unitaire">{formatNombre(recu.prixUnitaire)} Ar</Ligne>}
          </div>

          <div className="recu-total">
            <span>Montant</span>
            <strong>{formatNombre(recu.montant)} Ar</strong>
          </div>

          <div className="recu-pied">
            {recu.caissier && <div>Caissier : {recu.caissier}</div>}
            <div>Merci et bon voyage</div>
          </div>
        </div>

        <div className="recu-actions no-print">
          <Button type="button" variant="outline" className="bg-card" onClick={onClose}>
            <X className="size-4" />
            Fermer
          </Button>
          <Button type="button" ref={boutonRef} onClick={() => window.print()}>
            <Printer className="size-4" />
            Imprimer le reçu
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
