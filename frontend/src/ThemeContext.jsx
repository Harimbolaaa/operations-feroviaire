import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext(null);

export const THEME_COLORS = [
  {
    id: "rail",
    label: "Bleu Ferroviaire",
    swatch: "#1d4ed8",
    light: {
      primary: "#1d4ed8",
      primaryForeground: "#ffffff",
      primarySoft: "#eff6ff",
      ring: "#2563eb",
    },
    dark: {
      primary: "#3b82f6",
      primaryForeground: "#ffffff",
      primarySoft: "#172554",
      ring: "#60a5fa",
    },
  },
  {
    id: "emerald",
    label: "Émeraude",
    swatch: "#059669",
    light: {
      primary: "#059669",
      primaryForeground: "#ffffff",
      primarySoft: "#ecfdf5",
      ring: "#10b981",
    },
    dark: {
      primary: "#10b981",
      primaryForeground: "#052e16",
      primarySoft: "#064e3b",
      ring: "#34d399",
    },
  },
  {
    id: "amber",
    label: "Ambre FCE",
    swatch: "#d97706",
    light: {
      primary: "#d97706",
      primaryForeground: "#ffffff",
      primarySoft: "#fffbeb",
      ring: "#f59e0b",
    },
    dark: {
      primary: "#f59e0b",
      primaryForeground: "#1c1917",
      primarySoft: "#451a03",
      ring: "#fbbf24",
    },
  },
  {
    id: "indigo",
    label: "Indigo",
    swatch: "#4338ca",
    light: {
      primary: "#4338ca",
      primaryForeground: "#ffffff",
      primarySoft: "#eef2ff",
      ring: "#4f46e5",
    },
    dark: {
      primary: "#6366f1",
      primaryForeground: "#ffffff",
      primarySoft: "#1e1b4b",
      ring: "#818cf8",
    },
  },
  {
    id: "teal",
    label: "Sarcelle",
    swatch: "#0d9488",
    light: {
      primary: "#0d9488",
      primaryForeground: "#ffffff",
      primarySoft: "#f0fdfa",
      ring: "#14b8a6",
    },
    dark: {
      primary: "#14b8a6",
      primaryForeground: "#042f2e",
      primarySoft: "#134e4a",
      ring: "#2dd4bf",
    },
  },
  {
    id: "slate",
    label: "Ardoise",
    swatch: "#0f172a",
    light: {
      primary: "#0f172a",
      primaryForeground: "#ffffff",
      primarySoft: "#f1f5f9",
      ring: "#334155",
    },
    dark: {
      primary: "#e2e8f0",
      primaryForeground: "#0f172a",
      primarySoft: "#1e293b",
      ring: "#94a3b8",
    },
  },
];

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem("themeMode") || "light"); // light | dark | auto
  const [colorId, setColorId] = useState(() => localStorage.getItem("themeColor") || "rail");
  const [resolved, setResolved] = useState("light");

  const activeColor = THEME_COLORS.find((c) => c.id === colorId) || THEME_COLORS[0];

  useEffect(() => {
    localStorage.setItem("themeMode", mode);
    localStorage.setItem("themeColor", colorId);

    const apply = () => {
      let r = mode;
      if (mode === "auto") {
        r = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      setResolved(r);
      const root = document.documentElement;
      root.setAttribute("data-theme", r);
      root.classList.toggle("dark", r === "dark");

      const palette = r === "dark" ? activeColor.dark : activeColor.light;
      root.style.setProperty("--primary", palette.primary);
      root.style.setProperty("--primary-foreground", palette.primaryForeground);
      root.style.setProperty("--primary-soft", palette.primarySoft);
      root.style.setProperty("--ring", palette.ring);
      root.style.setProperty("--sidebar-primary", palette.primary);
      root.style.setProperty("--sidebar-primary-foreground", palette.primaryForeground);
    };

    apply();
    if (mode === "auto") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", apply);
      return () => mq.removeEventListener("change", apply);
    }
  }, [mode, colorId, activeColor]);

  return (
    <ThemeContext.Provider
      value={{
        mode,
        setMode,
        resolved,
        colorId,
        setColorId,
        activeColor,
        colors: THEME_COLORS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}