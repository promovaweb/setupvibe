/**
 * Color theme picker for Settings -> Appearance (`/settings/appearance`,
 * spec 0055, FR-007).
 *
 * Presents the twenty-one official color themes as an accessible `radiogroup`
 * with keyboard navigation (arrow keys, Home, End, Space, Enter). Each option
 * previews its own four-swatch strip purely through CSS tokens under
 * `data-palette="<id>"` — zero literal colors and zero inline style colors
 * (Hallmark Floor 1). Choosing a theme applies `data-palette` immediately and
 * persists `palette` via `PATCH /api/v1/settings`, reverting with an alert if
 * the service fails.
 */
import { Check } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useApp } from "../../app/state.tsx";
import { ApiError, api } from "../../lib/api.ts";
import { cn } from "../../lib/cn.ts";
import { useI18n } from "../../lib/i18n.tsx";
import { DEFAULT_PALETTE, isPaletteId, PALETTE_IDS, type PaletteId } from "../../lib/theme.ts";
import type { SettingsView } from "../../lib/types.ts";

export interface PalettePickerProps {
  /** Current settings loaded from `GET /api/v1/settings`. */
  settings: SettingsView;
  /** Updates the parent settings state after a successful `PATCH`. */
  onChange(next: SettingsView): void;
}

/** Accessible radio group of the twenty-one machine color themes. */
export function PalettePicker({ settings, onChange }: PalettePickerProps) {
  const { t } = useI18n();
  const { palette, setPalette } = useApp();
  const [saving, setSaving] = useState<PaletteId | null>(null);
  const [done, setDone] = useState("");
  const [failure, setFailure] = useState("");
  const requestId = useRef(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  // Align the live document palette with the canonical value read from `/api/v1/settings`.
  useEffect(() => {
    if (isPaletteId(settings.palette) && settings.palette !== palette && saving === null) {
      setPalette(settings.palette);
    }
  }, [settings.palette, palette, saving, setPalette]);

  const active: PaletteId = palette;

  const choose = async (next: PaletteId) => {
    if (next === active) return;
    const previous = active;
    const seq = (requestId.current += 1);
    setFailure("");
    setDone("");
    setSaving(next);
    setPalette(next);
    try {
      const saved = await api.patchSettings({ palette: next });
      if (requestId.current !== seq) return;
      onChange(saved);
      setDone(t("palette.saved", { name: t(`palette.${next}.name`) }));
    } catch (caught) {
      if (requestId.current !== seq) return;
      setPalette(previous);
      if (!(caught instanceof ApiError && caught.status === 401)) {
        setFailure(t("palette.saveError"));
      }
    } finally {
      if (requestId.current === seq) setSaving(null);
    }
  };

  const onKeyDown = (index: number) => (event: KeyboardEvent<HTMLButtonElement>) => {
    let target = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      target = (index + 1) % PALETTE_IDS.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      target = (index - 1 + PALETTE_IDS.length) % PALETTE_IDS.length;
    } else if (event.key === "Home") {
      target = 0;
    } else if (event.key === "End") {
      target = PALETTE_IDS.length - 1;
    }
    if (target < 0) return;
    event.preventDefault();
    const nextId = PALETTE_IDS[target]!;
    buttons.current[target]?.focus();
    void choose(nextId);
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="radiogroup"
        aria-label={t("palette.groupLabel")}
        aria-busy={saving !== null || undefined}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
      >
        {PALETTE_IDS.map((id, index) => {
          const selected = active === id;
          const isDefault = id === DEFAULT_PALETTE;
          return (
            <button
              key={id}
              ref={(node) => {
                buttons.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              data-palette-option={id}
              onClick={() => void choose(id)}
              onKeyDown={onKeyDown(index)}
              className={cn(
                "group flex min-h-11 min-w-0 flex-col gap-2.5 rounded-md border p-3 text-left transition-[color,background-color,border-color,transform] duration-(--dur-micro) ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:translate-y-px active:scale-[0.99]",
                selected
                  ? "border-accent bg-well text-ink"
                  : "border-rule-strong bg-paper text-ink hover:border-ink-2 hover:bg-well",
              )}
            >
              <span
                data-palette={id}
                aria-hidden="true"
                className="grid h-7 w-full grid-cols-4 overflow-hidden rounded-sm border border-rule-strong"
              >
                <span className="bg-paper" />
                <span className="bg-raised" />
                <span className="bg-accent-fill" />
                <span className="bg-ok" />
              </span>
              <span className="flex min-w-0 flex-wrap items-center justify-between gap-1.5">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-ink">{t(`palette.${id}.name`)}</span>
                  {isDefault ? (
                    <span className="shrink-0 rounded-sm border border-rule bg-raised px-1.5 py-0.5 text-xs font-medium text-ink-2">
                      {t("palette.default")}
                    </span>
                  ) : null}
                </span>
                {selected ? (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent">
                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                    <span>{t("palette.active")}</span>
                  </span>
                ) : null}
              </span>
              <span className="text-xs leading-snug text-ink-2">{t(`palette.${id}.desc`)}</span>
            </button>
          );
        })}
      </div>
      <p className="measure text-xs text-ink-2">{t("palette.note")}</p>
      {done ? (
        <p role="status" className="text-sm text-ok">
          {done}
        </p>
      ) : failure ? (
        <p role="alert" className="text-sm text-error">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
