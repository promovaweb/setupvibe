/** Storybook stories for RegionState (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "../ui/button.tsx";
import { Skeleton } from "../ui/misc.tsx";
import { EmptyNote, RegionState } from "./RegionState.tsx";

const SKELETON = (
  <div className="flex flex-col gap-2">
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-10 w-3/4" />
  </div>
);

const meta: Meta<typeof RegionState> = {
  title: "State/RegionState",
  component: RegionState,
};

export default meta;
type Story = StoryObj<typeof RegionState>;

export const Default: Story = {
  args: {
    loading: false,
    failed: false,
    ready: true,
    empty: false,
    skeleton: SKELETON,
    error: "Falha ao carregar os dados.",
    onRetry: () => undefined,
    children: (
      <div className="rounded-lg border border-rule bg-raised p-4 text-sm text-ink">
        12 ferramentas sincronizadas com o serviço local.
      </div>
    ),
  },
};

export const Loading: Story = {
  args: {
    loading: true,
    failed: false,
    ready: false,
    skeleton: SKELETON,
    error: "Falha ao carregar os dados.",
    onRetry: () => undefined,
    children: null,
  },
};

export const Empty: Story = {
  args: {
    loading: false,
    failed: false,
    ready: true,
    empty: true,
    skeleton: SKELETON,
    error: "Falha ao carregar os dados.",
    onRetry: () => undefined,
    whenEmpty: (
      <EmptyNote
        title="Nenhum contêiner ativo"
        body="Inicie um serviço Docker para acompanhá-lo nesta tela."
        action={<Button variant="outline">Atualizar lista</Button>}
      />
    ),
    children: null,
  },
};

export const Error: Story = {
  args: {
    loading: false,
    failed: true,
    ready: false,
    skeleton: SKELETON,
    error: "Não foi possível ler o inventário do serviço.",
    errorHint: "Verifique se o serviço SetupVibe está em execução.",
    onRetry: () => undefined,
    children: null,
  },
};
