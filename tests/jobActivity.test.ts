import { describe, expect, it } from 'vitest';

import {
  formatRelativeTime,
  jobActivityLine,
  jobListStatus,
  jobScopeSummary,
  jobStatusPillLabel,
  quoteNeedsFollowUp,
  syncBadgeLabel,
} from '../src/domain/jobActivity';

const NOW = new Date('2026-12-24T15:00:00.000Z');

describe('job activity copy', () => {
  it('formats relative times for job cards and the sync pill', () => {
    expect(formatRelativeTime('2026-12-24T14:58:00.000Z', NOW)).toBe('2 min ago');
    expect(formatRelativeTime('2026-12-21T15:00:00.000Z', NOW)).toBe('3 days ago');
    expect(syncBadgeLabel({ status: 'Synced', localMode: false, settledAt: '2026-12-24T14:58:00.000Z', now: NOW })).toBe(
      'Synced 2 min ago',
    );
    expect(syncBadgeLabel({ status: 'Synced', localMode: true, settledAt: '2026-12-24T14:58:00.000Z', now: NOW })).toBe(
      'Saved 2 min ago',
    );
  });

  it('summarizes job scope from notes or quote lines', () => {
    expect(jobScopeSummary('Kitchen pot lights', ['Helper labour'])).toBe('Kitchen pot lights');
    expect(jobScopeSummary('', ['Pot light install', 'Drywall patch'])).toBe('Pot light install + 1 more');
    expect(jobScopeSummary('', [])).toBe('No scope yet');
  });

  it('surfaces stale quotes and waiting signatures', () => {
    expect(
      jobActivityLine({
        hasQuote: true,
        quoteUpdatedAt: '2026-12-21T15:00:00.000Z',
        createdAt: '2026-12-20T15:00:00.000Z',
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe('Quoted 3 days ago · no reply');
    expect(
      jobActivityLine({
        hasQuote: true,
        quoteUpdatedAt: '2026-12-24T14:00:00.000Z',
        createdAt: '2026-12-24T13:00:00.000Z',
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe('Waiting 1 hr ago · get it signed');
    expect(
      quoteNeedsFollowUp({
        hasQuote: true,
        quoteUpdatedAt: '2026-12-21T15:00:00.000Z',
        hasSignedChange: false,
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe(true);
    expect(
      quoteNeedsFollowUp({
        hasQuote: true,
        quoteUpdatedAt: '2026-12-24T12:00:00.000Z',
        hasSignedChange: false,
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe(false);
    expect(
      quoteNeedsFollowUp({
        hasQuote: true,
        quoteUpdatedAt: '2026-12-24T12:00:00.000Z',
        quoteSigned: true,
        hasSignedChange: false,
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe(false);
  });

  it('labels a signed quote separately from signed change orders', () => {
    expect(jobListStatus({ hasQuote: true, quoteSigned: true, signedChangeCount: 0 })).toBe('Signed');
    expect(
      jobStatusPillLabel({
        awaitingSignature: false,
        status: 'Signed',
        quoteSigned: true,
        signedChangeCount: 0,
      }),
    ).toBe('Quote signed');
    expect(
      jobStatusPillLabel({
        awaitingSignature: false,
        status: 'Signed',
        quoteSigned: true,
        signedChangeCount: 1,
      }),
    ).toBe('Changes signed');
    expect(jobListStatus({ hasQuote: true, quoteSigned: false, signedChangeCount: 0 })).toBe('Quoted');
    expect(
      jobActivityLine({
        hasQuote: true,
        quoteSigned: true,
        quoteSignedAt: '2026-12-24T14:58:00.000Z',
        createdAt: '2026-12-24T13:00:00.000Z',
        awaitingSignature: false,
        now: NOW,
      }),
    ).toBe('Signed 2 min ago · locked');
  });
});
