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
 * panel that grows and shrinks with the window.
 */
import mark from "../../../../brand/logo/icon-dark.svg";
import { useI18n } from "../../lib/i18n.tsx";
import { ModuleMap } from "./ModuleMap.tsx";
import { pagePhoto, type PanelPhoto } from "../../features/auth/photos/index.ts";

export type PanelVariant = "login" | "setup";

export function BrandPanel({ variant, photo = pagePhoto }: { variant: PanelVariant; photo?: PanelPhoto }) {
  const { t } = useI18n();
  return (
    <aside data-auth-panel="" className="auth-panel relative isolate flex flex-col justify-between gap-6 overflow-hidden px-4 py-3 text-veil-ink sm:px-6 lg:sticky lg:top-0 lg:h-dvh lg:px-10 lg:py-8">
      <img src={photo.src} alt="" decoding="async" style={{ objectPosition: photo.position }} className="auth-photo absolute inset-0 -z-20 h-full w-full object-cover" />
      <div aria-hidden="true" className="auth-veil absolute inset-0 -z-10" />
      <div aria-hidden="true" data-panel-texture="" className="auth-scan pointer-events-none absolute inset-0 -z-10" />

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 lg:max-w-[26rem]">
        <p className="flex items-center gap-2.5 font-display text-lg font-extrabold lg:text-xl">
          <img src={mark} alt="" width={32} height={32} className="size-7 lg:size-8" />
          <span>SetupVibe</span>
        </p>
        <PhotoCredit photo={photo} className="lg:hidden" />
        <SignalLine className="hidden lg:block" />
      </div>

      <p data-brand-lead="" className="hidden max-w-[26rem] font-display text-xl leading-snug font-bold text-balance lg:block">
        {t("auth.brandLead")}
      </p>

      <ModuleMap className="hidden max-w-[26rem] lg:block" />

      <div className="hidden max-w-[26rem] flex-col lg:flex">
        <pre aria-label={t("auth.terminal")} className="overflow-x-auto rounded-sm border border-veil-rule bg-veil-deep px-3 py-2.5 font-mono text-sm leading-relaxed text-veil-ink">
          {variant === "setup" ? (
            <>
              <span className="text-veil-mark">$</span> setupvibe service status{"\n"}
              <span className="text-veil-ink-2">{t("auth.terminalAccount")}</span>
              {"   "}
              {t("auth.terminalPending")} <span className="text-veil-mark">XXXXX-XXXXX</span>
            </>
          ) : (
            <>
              <span className="text-veil-ink-2"># {t("auth.terminalComment")}</span>
              {"\n"}
              <span className="text-veil-mark">$</span> setupvibe service reset-pin
            </>
          )}
        </pre>
      </div>

      <PhotoCredit photo={photo} className="hidden lg:block" />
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
