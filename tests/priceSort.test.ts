import { describe, expect, it } from 'vitest';

import { comparePriceItems } from '../src/data/seedPriceItems';

describe('comparePriceItems', () => {
  it('keeps labour ahead of electrical for on-site quoting', () => {
    const items = [
      { category: 'Electrical', name: 'Pot light install' },
      { category: 'Labour', name: 'Helper labour' },
      { category: 'General', name: 'Service call / diagnostic' },
    ].sort(comparePriceItems);

    expect(items.map((item) => item.name)).toEqual([
      'Helper labour',
      'Service call / diagnostic',
      'Pot light install',
    ]);
  });
});
