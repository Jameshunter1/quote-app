export const FOLLOW_UP_AFTER_DAYS = 2;

export type JobListStatus = 'Draft' | 'Quoted' | 'Signed';

export function jobListStatus(input: {
  hasQuote: boolean;
  quoteSigned: boolean;
  signedChangeCount: number;
}): JobListStatus {
  if (input.quoteSigned || input.signedChangeCount > 0) {
    return 'Signed';
  }
  if (input.hasQuote) {
    return 'Quoted';
  }
  return 'Draft';
}

export function jobStatusPillLabel(input: {
  awaitingSignature: boolean;
  status: JobListStatus;
  quoteSigned: boolean;
  signedChangeCount: number;
}): string {
  if (input.awaitingSignature) {
    return 'Needs signature';
  }
  if (input.signedChangeCount > 0) {
    return 'Signed changes';
  }
  if (input.quoteSigned) {
    return 'Quote signed';
  }
  return input.status;
}

export function formatRelativeTime(iso: string, now = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return iso;
  }
  const minutes = Math.max(0, Math.floor((now.getTime() - then) / 60000));
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return `${minutes} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hr ago`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

export function daysSince(iso: string, now = new Date()): number {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return 0;
  }
  return Math.max(0, Math.floor((now.getTime() - then) / 86400000));
}

export function jobScopeSummary(notes: string, lineNames: string[]): string {
  const trimmed = notes.trim();
  if (trimmed) {
    return trimmed;
  }
  const names = lineNames.map((name) => name.trim()).filter(Boolean);
  if (names.length === 0) {
    return 'No scope yet';
  }
  if (names.length === 1) {
    return names[0];
  }
  return `${names[0]} + ${names.length - 1} more`;
}

export function jobActivityLine(input: {
  hasQuote: boolean;
  quoteUpdatedAt?: string | null;
  quoteSigned?: boolean;
  quoteSignedAt?: string | null;
  createdAt: string;
  awaitingSignature: boolean;
  unsignedSince?: string | null;
  signedAt?: string | null;
  now?: Date;
}): string {
  const now = input.now ?? new Date();
  if (input.awaitingSignature) {
    const when = input.unsignedSince ? formatRelativeTime(input.unsignedSince, now) : 'today';
    return `Change waiting ${when} · get it signed`;
  }
  if (input.signedAt) {
    return `Signed ${formatRelativeTime(input.signedAt, now)} · proof locked`;
  }
  if (input.quoteSigned && input.quoteSignedAt) {
    return `Quote signed ${formatRelativeTime(input.quoteSignedAt, now)} · proof locked`;
  }
  if (input.hasQuote && input.quoteUpdatedAt) {
    const age = formatRelativeTime(input.quoteUpdatedAt, now);
    return daysSince(input.quoteUpdatedAt, now) >= FOLLOW_UP_AFTER_DAYS
      ? `Quoted ${age} · no reply`
      : `Quote waiting ${age} · get it signed`;
  }
  return `Draft ${formatRelativeTime(input.createdAt, now)} · build the quote`;
}

export function quoteNeedsFollowUp(input: {
  hasQuote: boolean;
  quoteUpdatedAt?: string | null;
  quoteSigned?: boolean;
  hasSignedChange: boolean;
  awaitingSignature: boolean;
  now?: Date;
}): boolean {
  if (input.awaitingSignature) {
    return true;
  }
  if (input.hasQuote && !input.quoteSigned) {
    return true;
  }
  if (!input.hasQuote || !input.quoteUpdatedAt || input.hasSignedChange) {
    return false;
  }
  return false;
}

export function syncBadgeLabel(input: {
  status: 'Offline' | 'Pending Sync' | 'Synced';
  localMode: boolean;
  settledAt?: string | null;
  now?: Date;
}): string {
  if (input.status === 'Offline') {
    return 'Offline';
  }
  if (input.status === 'Pending Sync') {
    return 'Pending Sync';
  }
  const when = input.settledAt ? formatRelativeTime(input.settledAt, input.now ?? new Date()) : 'just now';
  return input.localMode ? `Saved ${when}` : `Synced ${when}`;
}
