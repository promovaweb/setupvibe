/** Storybook stories for CodeEditor (spec 0088, T022). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { CodeEditor } from "./code-editor.tsx";

const SAMPLE_YAML = `services:
  web:
    image: nginx:alpine
    ports:
      - target: 80
        published: 8080
        protocol: tcp
        mode: ingress
    deploy:
      replicas: 2
`;

const meta: Meta<typeof CodeEditor> = {
  title: "Data/CodeEditor",
  component: CodeEditor,
};

export default meta;
type Story = StoryObj<typeof CodeEditor>;

function StatefulEditor({ initial = SAMPLE_YAML, errorLine }: { initial?: string; errorLine?: number }) {
  const [yaml, setYaml] = useState(initial);
  return (
    <CodeEditor
      value={yaml}
      onChange={setYaml}
      ariaLabel="Compose YAML"
      ariaInvalid={Boolean(errorLine)}
      errorLine={errorLine}
    />
  );
}

export const Default: Story = {
  render: () => <StatefulEditor />,
};

export const ReadOnly: Story = {
  render: () => <CodeEditor value={SAMPLE_YAML} readOnly ariaLabel="Compose YAML (read-only)" />,
};

export const WithError: Story = {
  render: () => (
    <StatefulEditor
      initial={`services:\n  web:\n    image: [broken\n`}
      errorLine={3}
    />
  ),
};

export const Empty: Story = {
  render: () => <StatefulEditor initial="" />,
};
