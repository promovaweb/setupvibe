/**
 * A QR code drawn in the browser as one SVG path (spec 0034, FR-007). The
 * address never leaves the page: no image service is asked for it.
 */
import qrcode from "qrcode-generator";
import { useMemo } from "react";

export function QrCode({ value, label, className }: { value: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const code = qrcode(0, "M");
    code.addData(value);
    code.make();
    const count = code.getModuleCount();
    let d = "";
    for (let row = 0; row < count; row += 1) for (let column = 0; column < count; column += 1) if (code.isDark(row, column)) d += `M${column} ${row}h1v1h-1z`;
    return { size: count, path: d };
  }, [value]);
  // Dark modules on a light quiet zone in both themes, so a camera reads it.
  return (
    <svg role="img" aria-label={label} viewBox={`-2 -2 ${size + 4} ${size + 4}`} shapeRendering="crispEdges" className={className}>
      <rect x="-2" y="-2" width={size + 4} height={size + 4} className="fill-accent-ink" />
      <path d={path} className="fill-scrim" />
    </svg>
  );
}
