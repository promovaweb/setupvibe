/**
 * Terminal block of the brand panel (spec 0041, FR-003): the command of the
 * screen, typed one character at a time, and a block cursor that blinks at
 * the end.
 *
 * On the first run it is `setupvibe service status`, answered by the line of
 * the account with the format of the setup code (`XXXXX-XXXXX`, never the
 * real code); on the login it is `setupvibe service reset-pin` under the
 * comment that says what it is for. Every character is in the page from the
 * start, so a screen reader and a still screen read the whole command: the
 * typing is only a reveal by opacity, each character at its turn (`--c`
 * times 42 ms, after `--term-start`), and the answer comes a beat after the
 * last one. Under reduced motion nothing is hidden and the cursor stands
 * still (rules in styles/app.css). The texts are fixed: nothing of the
 * service is read. A line longer than the block wraps instead of scrolling
 * sideways (a narrow panel at 64rem).
 */
import type { CSSProperties } from "react";
import { useI18n } from "../../lib/i18n.tsx";
import type { PanelVariant } from "./BrandPanel.tsx";

const COMMANDS: Record<PanelVariant, string> = {
  setup: "setupvibe service status",
  login: "setupvibe service reset-pin",
};

export function Terminal({ variant, className = "", style }: { variant: PanelVariant; className?: string; style?: CSSProperties }) {
  const { t } = useI18n();
  const command = COMMANDS[variant];
  const typed = Array.from(command, (char, index) => (
    <span key={index} data-typed="" className="term-char" style={{ "--c": index } as CSSProperties}>
      {char}
    </span>
  ));
  // The answer and the cursor wait for the last character and a short pause.
  const after = { "--c": command.length + 6 } as CSSProperties;
  const cursor = <span data-term-cursor="" aria-hidden="true" className="term-cursor" style={{ "--c": command.length + (variant === "setup" ? 12 : 4) } as CSSProperties} />;

  return (
    <pre data-terminal="" aria-label={t("auth.terminal")} style={style} className={`overflow-hidden rounded-sm border border-veil-rule bg-veil-deep px-3 py-2.5 font-mono text-sm tracking-tight leading-relaxed whitespace-pre-wrap text-veil-ink ${className}`}>
      {variant === "setup" ? (
        <>
          <span className="text-veil-mark">$</span> {typed}
          {"\n"}
          <span className="term-char" style={after}>
            <span className="text-veil-ink-2">{t("auth.terminalAccount")}</span>
            {"   "}
            {t("auth.terminalPending")} <span className="text-veil-mark">XXXXX-XXXXX</span>
          </span>
          {"\n"}
          <span className="term-char text-veil-mark" style={after}>$</span> {cursor}
        </>
      ) : (
        <>
          <span className="text-veil-ink-2"># {t("auth.terminalComment")}</span>
          {"\n"}
          <span className="text-veil-mark">$</span> {typed}
          {cursor}
        </>
      )}
    </pre>
  );
}
