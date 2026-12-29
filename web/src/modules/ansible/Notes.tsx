/** What the service warns about, in one note (spec 0113). */
import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "../../components/ui/alert.tsx";

export function Notes({ label, title, items }: { label: string; title?: string; items: readonly ReactNode[] }) {
  if (!items.length && !title) return null;
  return (
    <Alert variant="warning" role="note" aria-label={label}>
      <TriangleAlert aria-hidden="true" />
      <AlertDescription className="flex flex-col gap-1.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        {items.length > 1 ? (
          <ul className="flex flex-col gap-1.5 pl-4">
            {items.map((item, index) => (
              <li key={index} className="measure list-disc text-ink wrap-anywhere">{item}</li>
            ))}
          </ul>
        ) : (
          items.map((item, index) => <p key={index} className="measure text-ink wrap-anywhere">{item}</p>)
        )}
      </AlertDescription>
    </Alert>
  );
}
