/**
 * Card displaying a CLI command with Copy action for operations that stay in
 * the terminal (entry key creation and self-machine logout, spec 0117, T040).
 */
import { useId } from "react";
import { Terminal } from "lucide-react";
import { CopyCommand } from "../ui/copy.tsx";
import { Panel, PanelHeader } from "../ui/misc.tsx";

export interface CliCommandCardProps {
  title: string;
  description?: string;
  command: string;
}

export function CliCommandCard({ title, description, command }: CliCommandCardProps) {
  const id = useId();
  return (
    <Panel aria-labelledby={id}>
      <PanelHeader id={id} title={title} icon={Terminal} />
      <div className="flex flex-col gap-3 p-4">
        {description ? <p className="measure text-sm text-ink-2">{description}</p> : null}
        <CopyCommand command={command} />
      </div>
    </Panel>
  );
}
