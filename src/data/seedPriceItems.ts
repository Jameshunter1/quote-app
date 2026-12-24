export interface SeedPriceItem {
  name: string;
  unit: string;
  defaultRateCents: number;
  category: string;
}

export const SEED_PRICE_ITEMS: SeedPriceItem[] = [
  { name: 'Journeyperson labour', unit: 'hr', defaultRateCents: 9500, category: 'Labour' },
  { name: 'Helper labour', unit: 'hr', defaultRateCents: 5500, category: 'Labour' },
  { name: 'Service call / diagnostic', unit: 'each', defaultRateCents: 14900, category: 'General' },
  { name: 'Drywall patch and finish', unit: 'sq ft', defaultRateCents: 650, category: 'Renovation' },
  { name: 'Interior paint, walls', unit: 'sq ft', defaultRateCents: 275, category: 'Renovation' },
  { name: 'Duplex receptacle install', unit: 'each', defaultRateCents: 18500, category: 'Electrical' },
  { name: 'Pot light install', unit: 'each', defaultRateCents: 16500, category: 'Electrical' },
  { name: 'Toilet supply and install', unit: 'each', defaultRateCents: 48500, category: 'Plumbing' },
  { name: 'Drain snake / clear blockage', unit: 'each', defaultRateCents: 22500, category: 'Plumbing' },
  { name: 'Furnace diagnostic visit', unit: 'each', defaultRateCents: 13900, category: 'HVAC' },
  { name: 'Architectural shingle replacement', unit: 'square', defaultRateCents: 47500, category: 'Roofing' },
  { name: 'Roof flashing repair', unit: 'lf', defaultRateCents: 3200, category: 'Roofing' },
  { name: 'Interlock supply and install', unit: 'sq ft', defaultRateCents: 2200, category: 'Landscaping' },
  { name: 'Sod supply and install', unit: 'sq ft', defaultRateCents: 285, category: 'Landscaping' },
];

export const PRICE_CATEGORIES = [
  'Labour',
  'General',
  'Renovation',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Roofing',
  'Landscaping',
] as const;

export function comparePriceItems(
  a: { category: string; name: string },
  b: { category: string; name: string },
): number {
  const rank = (category: string) => {
    const index = (PRICE_CATEGORIES as readonly string[]).indexOf(category);
    return index === -1 ? PRICE_CATEGORIES.length : index;
  };
  return rank(a.category) - rank(b.category) || a.name.localeCompare(b.name);
}
