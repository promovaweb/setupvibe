/**
 * Brand panel of the split sign-in and first-run screens (spec 0037,
 * FR-002 and FR-007; trimmed in spec 0040, FR-004).
 *
 * Over a photograph drawn at each page load (`features/auth/photos`), a
 * veil in the brand's darkest neutral keeps every text at AA. The panel
 * holds four things and nothing else: the mark with the name, one short
 * sentence, a terminal block and the credit of the photograph. The terminal
 * of the first run is the line of `setupvibe service status` that carries
 * the setup code, written as `XXXXX-XXXXX`; on the login it is
 * `setupvibe service reset-pin` under a comment that says what it is for.
 * The panel shows only the brand and fixed texts: never the real code, the
 * machine, the edition, the version or anything else of the service, and it
 * makes no request. Below 60rem it becomes a short band above the form with
 * the mark, the name and the credit; the login then shows the reset-pin hint
 * under the form.
 *
 * Over the photograph and its veil lie the grid, the scan lines and the slow
 * band of light of the control room (spec 0041, FR-001), for the eye only.
 * From 60rem the panel is the control room of the product (FR-002): beside
 * the name a signal line runs, and between the sentence and the terminal the
 * map of the modules takes the height that is left, the only part of the
 * panel that grows and shrinks with the window. The terminal types the
 * command of the screen and ends on a blinking cursor (FR-003, Terminal.tsx).
 * The blocks rise in order, brand, sentence, map and terminal (FR-005), and
 * beside the credit a button pauses every loop of the panel. Below 60rem
 * nothing of the panel loops, so the button is not needed there. From 80rem
 * the column of 26rem is centred in the panel, so a wide window leaves no
 * empty band beside the map (finish review).
 */
import type { CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import mark from "../../../../brand/logo/icon-dark.svg";
import { useI18n } from "../../lib/i18n.tsx";
import { ModuleMap } from "./ModuleMap.tsx";
import { Terminal } from "./Terminal.tsx";
import { pagePhoto, type PanelPhoto } from "../../features/auth/photos/index.ts";

export type PanelVariant = "login" | "setup";

interface BrandPanelProps {
  variant: PanelVariant;
  photo?: PanelPhoto;
  /** True while the person keeps the loops of the panel paused (spec 0041, FR-005). */
  paused?: boolean;
  onTogglePause?(): void;
}

/** Step of the orchestrated entry: each block rises in its turn (spec 0041, FR-005). */
const enter = (step: number) => ({ "--enter": step }) as CSSProperties;

export function BrandPanel({ variant, photo = pagePhoto, paused = false, onTogglePause }: BrandPanelProps) {
  const { t } = useI18n();
  return (
    <aside data-auth-panel="" className="auth-panel relative isolate flex flex-col justify-between gap-6 overflow-hidden px-4 py-3 text-veil-ink sm:px-6 lg:sticky lg:top-0 lg:h-dvh lg:px-10 lg:py-8 xl:items-center">
      <img src={photo.src} alt="" decoding="async" style={{ objectPosition: photo.position }} className="auth-photo absolute inset-0 -z-20 h-full w-full object-cover" />
      <div aria-hidden="true" className="auth-veil absolute inset-0 -z-10" />
      <div aria-hidden="true" data-panel-texture="" className="auth-scan pointer-events-none absolute inset-0 -z-10" />

      <div data-enter="brand" style={enter(0)} className="enter-rise flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 lg:max-w-[26rem]">
        <p className="flex items-center gap-2.5 font-display text-lg font-extrabold lg:text-xl">
          <img src={mark} alt="" width={32} height={32} className="size-7 lg:size-8" />
          <span>SetupVibe</span>
        </p>
        <PhotoCredit photo={photo} className="lg:hidden" />
        <SignalLine className="hidden lg:block" />
      </div>

      <p data-brand-lead="" style={enter(1)} className="enter-rise hidden w-full max-w-[26rem] font-display text-xl leading-snug font-bold text-balance lg:block">
        {t("auth.brandLead")}
      </p>

      <ModuleMap style={enter(2)} className="enter-rise hidden max-w-[26rem] lg:block" />

      <div className="hidden w-full max-w-[26rem] flex-col lg:flex">
        <Terminal variant={variant} style={enter(3)} className="enter-rise" />
      </div>

      <div className="hidden w-full max-w-[26rem] items-center justify-between gap-4 lg:flex">
        <PhotoCredit photo={photo} />
        <button
          type="button"
          aria-pressed={paused}
          aria-label={t("auth.pause")}
          title={t("auth.pause")}
          onClick={onTogglePause}
          className="relative flex size-7 shrink-0 items-center justify-center rounded-sm border border-veil-rule text-veil-ink-2 transition-colors duration-(--dur-micro) before:absolute before:-inset-2 hover:text-veil-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-veil-signal aria-pressed:text-veil-signal"
        >
          {paused ? <Play size={14} strokeWidth={2} aria-hidden="true" /> : <Pause size={14} strokeWidth={2} aria-hidden="true" />}
        </button>
      </div>
    </aside>
  );
}

/** "Foto: <autor> no Unsplash", as text: the bundle holds no outside address; the links are in CREDITS.md. */
function PhotoCredit({ photo, className }: { photo: PanelPhoto; className?: string }) {
  const { t } = useI18n();
  return (
    <p data-photo-credit="" className={`max-w-full text-xs whitespace-nowrap text-veil-ink-2 lg:whitespace-normal ${className ?? ""}`}>
      {t("auth.photoBy")} <span className="text-veil-ink">{photo.author}</span> {t("auth.photoOn")} Unsplash
    </p>
  );
}

/**
 * Signal line beside the name (spec 0041, FR-002): an illustrative trace,
 * drawn twice side by side and slid left by half its width in a loop, so it
 * runs without a seam. No axis and no number: it is the pulse of the
 * product, not a reading of this machine. For the eye only; it pauses with
 * the other loops and stops under reduced motion.
 */
function SignalLine({ className = "" }: { className?: string }) {
  const trace = "M0 12 H14 L18 6 L22 18 L26 3 L30 21 L34 12 H52 L55 9 L58 15 L61 12 H80 L84 7 L88 17 L92 12 H120";
  return (
    <svg aria-hidden="true" data-signal-line="" viewBox="0 0 120 24" preserveAspectRatio="none" className={`h-6 w-30 overflow-hidden ${className}`}>
      <g className="signal-line">
        <path d={trace} className="signal-trace" />
        <path d={trace} transform="translate(120 0)" className="signal-trace" />
      </g>
    </svg>
  );
}
