import { Check, Monitor, Moon, Palette, Sun } from "lucide-react";
import { useTheme } from "../ThemeContext";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const MODES = [
  { id: "light", label: "Clair", Icon: Sun },
  { id: "dark", label: "Sombre", Icon: Moon },
  { id: "auto", label: "Système", Icon: Monitor },
];

export default function ThemeSwitch({ compact = false }) {
  const { mode, setMode, colorId, setColorId, activeColor, colors } = useTheme();
  const ModeIcon = mode === "dark" ? Moon : mode === "auto" ? Monitor : Sun;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={compact ? "icon-sm" : "sm"}
          aria-label="Personnaliser le thème et la couleur"
          title="Thème et couleur dynamique"
          className="gap-2"
        >
          <span
            className="size-3 rounded-full shrink-0 border border-black/10 dark:border-white/20"
            style={{ backgroundColor: activeColor.swatch }}
          />
          <ModeIcon className="size-3.5" />
          {!compact && <span className="text-xs font-medium">Thème</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3.5 space-y-3" align="end">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Sun className="size-3.5 text-muted-foreground" />
            Apparence
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {MODES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  mode === id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Palette className="size-3.5 text-muted-foreground" />
            Couleur du thème
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {colors.map((c) => {
              const selected = c.id === colorId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setColorId(c.id)}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors text-left cursor-pointer",
                    selected
                      ? "border-primary bg-primary-soft text-foreground"
                      : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  <span
                    className="size-3.5 rounded-full shrink-0 flex items-center justify-center text-white"
                    style={{ backgroundColor: c.swatch }}
                  >
                    {selected && <Check className="size-2.5 stroke-[3]" />}
                  </span>
                  <span className="truncate">{c.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}