/** Storybook stories for TypedNamesField (spec 0119, T044). */
import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { TypedNamesField } from "./TypedNamesField.tsx";

function TypedNamesPreview() {
  const [values, setValues] = useState<Record<string, string>>({ "web-1": "web-1", "db-1": "" });
  return (
    <div className="max-w-md p-4">
      <TypedNamesField
        names={["web-1", "db-1"]}
        values={values}
        onChange={(name, value) => setValues((prev) => ({ ...prev, [name]: value }))}
      />
    </div>
  );
}

const meta: Meta<typeof TypedNamesField> = {
  title: "Machines/TypedNamesField",
  component: TypedNamesField,
};

export default meta;
type Story = StoryObj<typeof TypedNamesField>;

export const Default: Story = {
  render: () => <TypedNamesPreview />,
};
