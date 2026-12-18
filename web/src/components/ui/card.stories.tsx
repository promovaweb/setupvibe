/** Storybook stories for Card (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card.tsx";

const meta: Meta<typeof Card> = {
  title: "UI/Card",
  component: Card,
};

export default meta;
type Story = StoryObj<typeof Card>;

export const Default: Story = {
  render: () => (
    <Card className="max-w-md">
      <CardHeader>
        <CardTitle>Entrar no SetupVibe</CardTitle>
        <CardDescription>Use o PIN de 6 dígitos configurado nesta máquina.</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-ink-2">Sessão protegida por cookie HttpOnly.</p>
      </CardContent>
    </Card>
  ),
};
