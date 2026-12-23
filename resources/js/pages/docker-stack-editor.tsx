/**
 * Mockup Inertia page for the Docker stack editor screen (spec 0088 + 0089, T028).
 */
import { StackEditorPage } from "../../../web/src/modules/docker/StackEditorPage.tsx";
import { MockupScreen } from "../lib/mockup-shell.tsx";

interface MockupDockerStackEditorProps {
  editor?: {
    mode: "new" | "edit";
    name: string;
    yaml: string;
    sourcePath?: string;
    baseSha256?: string;
    error?: { message: string; issues?: Array<{ line?: number; message: string }> };
  };
}

export default function MockupDockerStackEditorPage({ editor }: MockupDockerStackEditorProps) {
  return (
    <MockupScreen>
      <StackEditorPage
        mode={editor?.mode ?? "edit"}
        stackName={editor?.name ?? "n8n-v3"}
        staticYaml={editor?.yaml ?? ""}
        staticSourcePath={editor?.sourcePath}
        staticBaseSha256={editor?.baseSha256}
        staticError={editor?.error}
      />
    </MockupScreen>
  );
}
