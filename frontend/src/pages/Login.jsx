import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, KeyRound, Lock, LogIn, TrainFront, User } from "lucide-react";
import { useAuth } from "../AuthContext";
import api, { messageErreur } from "../api";
import ThemeSwitch from "../components/ThemeSwitch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Redirection automatique selon le rôle renvoyé par le serveur.
const accueil = (role) => {
  if (role === "admin") return "/admin";
  if (role === "marchandise") return "/marchandise";
  return "/caissier/saisie";
};

// Message laissé par api.js quand la session a expiré.
const lireMessageSession = () => sessionStorage.getItem("loginMessage") || "";

// Un seul formulaire de connexion : identifiant + mot de passe, vérifiés par le serveur.
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(lireMessageSession);
  const [loading, setLoading] = useState(false);
  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    sessionStorage.removeItem("loginMessage");
  }, []);

  // Déjà connecté : inutile de repasser par le formulaire.
  if (user) return <Navigate to={accueil(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const r = await api.post("/auth/login", { username, password });
      login(r.data.token, r.data.user);
      navigate(accueil(r.data.user.role));
    } catch (err) {
      setError(messageErreur(err, "Erreur de connexion"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-md space-y-3">
        <div className="flex justify-end">
          <div className="w-52">
            <ThemeSwitch />
          </div>
        </div>

        <Card className="w-full overflow-hidden border-border shadow-md">
        <div className="h-1.5 w-full bg-primary" />
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
              <TrainFront className="size-6" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold">Gare FCE Fianarantsoa</CardTitle>
              <CardDescription className="mt-0.5">Gestion des opérations ferroviaires</CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="login-username" className="flex items-center gap-1.5">
                <User className="size-3.5 text-muted-foreground" />
                Identifiant
              </Label>
              <Input
                id="login-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Nom d'utilisateur"
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="flex items-center gap-1.5">
                <Lock className="size-3.5 text-muted-foreground" />
                Mot de passe
              </Label>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe"
                autoComplete="current-password"
                required
              />
            </div>

            <Button className="w-full" type="submit" disabled={loading}>
              <LogIn className="size-4" />
              {loading ? "Connexion..." : "Se connecter"}
            </Button>
          </form>

          <div className="mt-5 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 font-medium text-foreground mb-1">
              <KeyRound className="size-3.5 text-primary" />
              Comptes de démonstration
            </div>
            <div className="font-mono text-[11px] leading-relaxed">
              caissier / caissier123 · marchandise / marchandise123 · admin / admin123
            </div>
          </div>
        </CardContent>
        </Card>
      </div>
    </div>
  );
}
