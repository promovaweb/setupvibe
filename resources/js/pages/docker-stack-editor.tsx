/**
 * Mockup Inertia page for the Docker stack editor screen (spec 0088, T022).
 */
import { StackEditorPage } from "../../../web/src/modules/docker/StackEditorPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerStackEditorProps {
  editor?: {
    mode: "new" | "edit";
    name: string;
    yaml: string;
    warnings?: string[];
    error?: { message: string; issues?: Array<{ line?: number; message: string }> };
  };
}

export default function MockupDockerStackEditorPage({ editor }: MockupDockerStackEditorProps) {
  return (
    <MockupScreen>
      <StackEditorPage
        mode={editor?.mode ?? "edit"}
        stackName={editor?.name ?? "portainer"}
        staticYaml={editor?.yaml ?? ""}
        staticWarnings={editor?.warnings}
        staticError={editor?.error}
      />
    </MockupScreen>
  );
}
