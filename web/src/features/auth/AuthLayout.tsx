/**
 * Split page of the two screens outside the shell, the first run and the
 * login (spec 0037, FR-001; compact in spec 0040, FR-001 and FR-002).
 *
 * From 60rem: the brand panel on 2 of 5 fractions, at the height of the
 * window, and the form column of up to 25rem, centred on both axes, in a
 * shadcn/ui `Card` after the ReUI composition `c-card-12` (title,
 * description, content). Nothing grows with a wider screen: the gutters do.
 * Below 60rem the panel becomes a short band on top and the form follows
 * without the card, whose border and padding would cost height on a phone.
 * A window lower than 44rem (a 1366 x 768 notebook under the browser bars)
 * tightens the gutters and the card padding by a few pixels.
 * Over plain HTTP from outside this machine and the Tailscale range, the
 * warning that the connection is not encrypted is an `Alert` above the card.
 *
 * Behind the form lies a fine grid that fades out from the column (spec
 * 0041, FR-001): a layer for the eye only, under everything, that takes no
 * click. `data-auth-screen` marks the root of both screens; `data-motion-root`
 * marks where the state animations of spec 0041 (FR-004) play: CSS pops and
 * shakes, and the step rail through `motion/react-mini` (Web Animations).
 * The root also carries `data-motion` and `data-loops` from `useLoops`
 * (FR-005): the loops of the panel pause with the button of the panel, with
 * a hidden tab and under reduced motion. The form column is the last step of
 * the orchestrated entry (`enter-rise`, `--enter` 4).
 */
import type { CSSProperties, ReactNode } from "react";
import { ShieldAlert } from "lucide-react";
import { BrandPanel, type PanelVariant } from "../../components/auth/BrandPanel.tsx";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card.tsx";
import { useI18n } from "../../lib/i18n.tsx";
import { insecureOrigin } from "../../lib/validate.ts";
import { useLoops } from "./useLoops.ts";

export function AuthLayout({ title, lead, variant, children }: { title: string; lead: string; variant: PanelVariant; children: ReactNode }) {
  const { t } = useI18n();
  const insecure = insecureOrigin(location.protocol, location.hostname);
  const loops = useLoops();
  return (
    <div data-auth-screen="" data-motion-root="" data-motion={loops.motion} data-loops={loops.loops} className="grid min-h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)] bg-paper lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-1">
      <BrandPanel variant={variant} paused={loops.paused} onTogglePause={loops.toggle} />
      <main className="relative isolate flex w-full items-start justify-center px-4 pt-5 pb-6 sm:px-6 lg:items-center lg:py-6 lg:[@media(max-height:44rem)]:py-3">
        <div aria-hidden="true" data-auth-texture="" className="auth-grid pointer-events-none absolute inset-0 -z-10" />
        <div data-auth-column="" style={{ "--enter": 4 } as CSSProperties} className="enter-rise flex w-full max-w-[25rem] flex-col gap-3">
          {insecure ? (
            <Alert role="note" variant="warning">
              <ShieldAlert aria-hidden="true" />
              <AlertDescription>{t("app.insecure")}</AlertDescription>
            </Alert>
          ) : null}
          <Card className="gap-5 border-0 bg-transparent p-0 lg:border lg:bg-paper-2 lg:p-6 lg:[@media(max-height:44rem)]:gap-4 lg:[@media(max-height:44rem)]:p-5">
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription data-auth-lead="">{lead}</CardDescription>
            </CardHeader>
            <CardContent>{children}</CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
