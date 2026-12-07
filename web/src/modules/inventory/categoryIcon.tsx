/**
 * Icon of each category of the inventories (spec 0042, AC-010), from
 * lucide-react, for the heading of the item screen. A category this map does
 * not know gets the package icon.
 */
import { Bot, Braces, Container, Cpu, MonitorSmartphone, Network, Package, ShieldCheck, SquareTerminal, Terminal, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  system: Cpu,
  languages: Braces,
  terminal: SquareTerminal,
  shell: Terminal,
  devops: Container,
  network: Network,
  ai: Bot,
  security: ShieldCheck,
  remote: MonitorSmartphone,
};

export const categoryIcon = (id: string | undefined): LucideIcon => (id && ICONS[id]) || Package;
