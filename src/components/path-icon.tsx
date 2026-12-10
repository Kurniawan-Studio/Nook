import { Atom, Braces, ChartNoAxesCombined, Layers3, type LucideProps } from "lucide-react";

const icons = {
  chart: ChartNoAxesCombined,
  atom: Atom,
  layers: Layers3,
  code: Braces,
};

export function PathIcon({ name, ...props }: { name: keyof typeof icons } & LucideProps) {
  const Icon = icons[name];
  return <Icon {...props} />;
}
