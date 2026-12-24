import { describe, expect, it } from 'vitest';

import { formatLocalTimestamp } from '../src/domain/ids';

describe('formatLocalTimestamp', () => {
  it('uses a readable Toronto timestamp without seconds', () => {
    const stamp = formatLocalTimestamp(new Date('2026-12-24T06:08:04.000Z'));
    expect(stamp).toMatch(/Dec 24, 2026/);
    expect(stamp).toMatch(/1:08/);
    expect(stamp).not.toMatch(/:04/);
    expect(stamp).toMatch(/a\.m\./i);
    expect(stamp).toMatch(/E[SD]T/);
  });
});
