/**
 * Map of the modules on the brand panel of /login and /setup (spec 0041,
 * FR-002): the service at the centre and the eight modules of the product
 * around it, each with the icon and the name it has in the sidebar (`tab.*`
 * messages, icons of `app/modules.ts`). A thin link joins each module to the
 * service, and a pulse of the brand cyan travels each link in its turn, so
 * one round of the eight takes four seconds; when a pulse arrives, its
 * module's ring lights for a moment, and the service sends a slow ring out
 * of its own every round.
 *
 * It is a picture of the product, not of this machine: the modules are
 * those of SetupVibe, not of the edition (the screen does not know it before
 * the sign-in), it carries no number and makes no request. A screen reader
 * meets one image named by the list of modules. The map is the only part of
 * the panel that gives height back: it is a size container, the drawing is
 * the largest square that fits (up to 26rem, the column) and the names hide when the
 * square gets too small to hold them. Pulses, rings and the arrival flash
 * move by transform and opacity, pause with the other loops of the panel and
 * stop under reduced motion (rules in styles/app.css).
 */
import type { CSSProperties } from "react";
import { Box, Container, Cpu, Network, Package, ScrollText, Server, Stethoscope, Users, type LucideIcon } from "lucide-react";
import { useI18n } from "../../lib/i18n.tsx";

/** The modules of the map, clockwise from the top, with the icon of the sidebar. */
export const MAP_MODULES: ReadonlyArray<{ id: string; icon: LucideIcon }> = [
  { id: "machine", icon: Cpu },
  { id: "inventory", icon: Package },
  { id: "user", icon: Users },
  { id: "docker", icon: Container },
  { id: "tailscale", icon: Network },
  { id: "qemu", icon: Box },
  { id: "logs", icon: ScrollText },
  { id: "doctor", icon: Stethoscope },
];

/** Side of the drawing, in SVG units. */
const SIZE = 400;
const CENTRE = SIZE / 2;
/** Distance from the centre to a module, and the radii the link runs between. */
const ORBIT = 150;
const HUB_RADIUS = 30;
const NODE_RADIUS = 18;

export function ModuleMap({ className = "", style }: { className?: string; style?: CSSProperties }) {
  const { t } = useI18n();
  const names = MAP_MODULES.map((module) => t(`tab.${module.id}`));
  const nodes = MAP_MODULES.map((module, index) => {
    const angle = -90 + index * (360 / MAP_MODULES.length);
    const radians = (angle * Math.PI) / 180;
    return { ...module, name: names[index]!, angle, x: CENTRE + ORBIT * Math.cos(radians), y: CENTRE + ORBIT * Math.sin(radians) };
  });

  return (
    <figure data-module-map="" role="img" aria-label={t("auth.map", { modules: names.join(", ") })} style={style} className={`module-map relative m-0 min-h-0 w-full flex-1 ${className}`}>
      <div className="module-map-square absolute inset-0 m-auto">
        <svg aria-hidden="true" viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full overflow-visible">
          <circle cx={CENTRE} cy={CENTRE} r={ORBIT} className="map-orbit" />
          {nodes.map((node, index) => (
            <g key={node.id} transform={`rotate(${node.angle} ${CENTRE} ${CENTRE})`}>
              <line x1={CENTRE + HUB_RADIUS} y1={CENTRE} x2={CENTRE + ORBIT - NODE_RADIUS} y2={CENTRE} className="map-link" />
              <g data-map-pulse="" className="map-pulse" style={{ "--i": index } as CSSProperties}>
                <line x1={CENTRE + HUB_RADIUS - 14} y1={CENTRE} x2={CENTRE + HUB_RADIUS} y2={CENTRE} className="map-trail" />
                <circle cx={CENTRE + HUB_RADIUS} cy={CENTRE} r={2.6} className="map-dot" />
              </g>
            </g>
          ))}
        </svg>

        <div data-map-hub="" className="map-hub absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="map-hub-mark relative flex size-14 items-center justify-center rounded-md border border-veil-rule bg-veil-deep text-veil-signal">
            <Server size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="map-label absolute top-full left-1/2 mt-1.5 -translate-x-1/2 rounded-sm bg-veil-deep px-1.5 py-0.5 font-mono text-xs whitespace-nowrap text-veil-ink">setupvibe service</span>
        </div>

        {nodes.map((node, index) => {
          const Icon = node.icon;
          const below = node.y >= CENTRE;
          return (
            <div
              key={node.id}
              data-map-node={node.id}
              className="map-node absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${(node.x / SIZE) * 100}%`, top: `${(node.y / SIZE) * 100}%`, "--i": index } as CSSProperties}
            >
              <span className="map-node-mark relative flex size-9 items-center justify-center rounded-md border border-veil-rule bg-veil-deep text-veil-ink-2">
                <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className={`map-label absolute left-1/2 -translate-x-1/2 text-xs whitespace-nowrap text-veil-ink-2 ${below ? "top-full mt-1.5" : "bottom-full mb-1.5"}`}>{node.name}</span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
