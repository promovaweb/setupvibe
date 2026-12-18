/** Storybook stories for OsIcon (spec 0082, T007). */
import type { Meta, StoryObj } from "@storybook/react";
import { OsIcon } from "./OsIcon.tsx";

const meta: Meta<typeof OsIcon> = {
  title: "Brand/OsIcon",
  component: OsIcon,
};

export default meta;
type Story = StoryObj<typeof OsIcon>;

export const Default: Story = {
  args: {
    edition: "linux",
    os: "Ubuntu 24.04 LTS",
    size: 20,
  },
};

export const AllEditions: Story = {
  render: () => {
    const items = [
      { edition: "linux", os: "Debian 13", label: "Debian" },
      { edition: "linux", os: "Ubuntu 24.04", label: "Ubuntu" },
      { edition: "linux", os: "Linux Mint 22", label: "Mint" },
      { edition: "linux", os: "Zorin OS 18", label: "Zorin" },
      { edition: "omarchy", os: "Arch Linux", label: "Omarchy" },
      { edition: "macos", os: "macOS", label: "macOS" },
      { edition: "windows", os: "Windows 11", label: "Windows" },
      { edition: "remote", os: "Debian", label: "Remote" },
      { edition: "server", os: "Linux", label: "Linux" },
    ];
    return (
      <div className="flex flex-wrap gap-4">
        {items.map((entry) => (
          <div
            key={entry.label}
            className="flex items-center gap-2 rounded-md border border-rule bg-raised px-3 py-2 text-sm text-ink"
          >
            <OsIcon edition={entry.edition} os={entry.os} size={18} />
            <span>{entry.label}</span>
          </div>
        ))}
      </div>
    );
  },
};
