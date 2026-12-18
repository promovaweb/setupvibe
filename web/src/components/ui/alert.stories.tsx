/** Storybook stories for Alert (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Info, TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "./alert.tsx";

const meta: Meta<typeof Alert> = {
  title: "UI/Alert",
  component: Alert,
};

export default meta;
type Story = StoryObj<typeof Alert>;

export const Default: Story = {
  render: () => (
    <div className="flex max-w-lg flex-col gap-3">
      <Alert>
        <Info aria-hidden="true" />
        <AlertDescription>
          As alterações de configuração entram em vigor na próxima execução do serviço.
        </AlertDescription>
      </Alert>
      <Alert variant="warning">
        <TriangleAlert aria-hidden="true" />
        <AlertDescription>
          O acesso Docker está desabilitado nesta instância.
        </AlertDescription>
      </Alert>
    </div>
  ),
};
