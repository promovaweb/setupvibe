/** Storybook stories for Field (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Field, Input } from "./field.tsx";

const meta: Meta<typeof Field> = {
  title: "UI/Field",
  component: Field,
};

export default meta;
type Story = StoryObj<typeof Field>;

export const Default: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-4">
      <Field label="Nome do usuário" help="Use apenas letras minúsculas e hífen.">
        {(props) => <Input {...props} defaultValue="deploy" />}
      </Field>
      <Field label="Código de configuração" error="Código inválido. Verifique no terminal.">
        {(props) => <Input {...props} defaultValue="K7Q2M-00000" />}
      </Field>
    </div>
  ),
};
