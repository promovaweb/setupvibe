/** Storybook stories for PageHeader (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Package, RefreshCw } from "lucide-react";
import { StatusBadge } from "../state/StatusBadge.tsx";
import { Button } from "../ui/button.tsx";
import { ActionText, PageHeader } from "./PageHeader.tsx";

const meta: Meta<typeof PageHeader> = {
  title: "Shell/PageHeader",
  component: PageHeader,
};

export default meta;
type Story = StoryObj<typeof PageHeader>;

export const Default: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Inventário"
        description="Instale e atualize ferramentas com `setupvibe server install`."
        icon={Package}
        meta={<StatusBadge tone="ok">12 instalados</StatusBadge>}
        actions={
          <>
            <Button variant="outline">
              <RefreshCw size={15} aria-hidden="true" />
              <ActionText>Verificar</ActionText>
            </Button>
            <Button variant="primary">Instalar selecionados</Button>
          </>
        }
      />
    </div>
  ),
};
