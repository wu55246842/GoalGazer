import { Crosshair, Dices, Puzzle, Shield, Store, Trophy } from "lucide-react";
import type { CategorySlug } from "@/lib/catalog";

export const categoryIcons = {
  "tower-defense": Shield,
  shooter: Crosshair,
  "turn-based": Puzzle,
  sports: Trophy,
  management: Store,
  tabletop: Dices,
} satisfies Record<CategorySlug, typeof Shield>;
