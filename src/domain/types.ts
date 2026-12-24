export const HST_RATE = 0.13;
export const HST_PERCENT = 13;
export const CURRENCY_CODE = 'CAD';
export const CURRENCY_PREFIX = 'C$';

export type SyncStatusLabel = 'Offline' | 'Pending Sync' | 'Synced';

export type ChangeOrderStatus = 'draft' | 'signed';

export type PhotoOwnerType = 'job' | 'change_order';

export type OutboxOperation = 'upsert' | 'delete' | 'upload';

export type OutboxStatus = 'pending' | 'in_progress' | 'failed' | 'done';

export type EntityType =
  | 'job'
  | 'job_photo'
  | 'price_item'
  | 'quote'
  | 'quote_line_item'
  | 'change_order'
  | 'change_order_photo'
  | 'settings';

export interface Job {
  id: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  siteAddress: string;
  notes: string;
  hstEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface JobPhoto {
  id: string;
  jobId: string;
  localUri: string;
  remotePath: string | null;
  caption: string;
  createdAt: string;
}

export interface PriceItem {
  id: string;
  name: string;
  unit: string;
  defaultRateCents: number;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export type QuoteStatus = 'draft' | 'signed';

export interface Quote {
  id: string;
  jobId: string;
  hstEnabled: boolean;
  notes: string;
  status: QuoteStatus;
  locked: boolean;
  customerName: string | null;
  signatureSvg: string | null;
  signedAtUtc: string | null;
  signedAtLocal: string | null;
  contentHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteLineItem {
  id: string;
  quoteId: string;
  priceItemId: string | null;
  name: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  sortOrder: number;
}

export interface ChangeOrder {
  id: string;
  jobId: string;
  title: string;
  description: string;
  priceDeltaCents: number;
  status: ChangeOrderStatus;
  locked: boolean;
  customerName: string | null;
  signatureSvg: string | null;
  signedAtUtc: string | null;
  signedAtLocal: string | null;
  contentHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChangeOrderPhoto {
  id: string;
  changeOrderId: string;
  localUri: string;
  remotePath: string | null;
  createdAt: string;
}

export interface AppSettings {
  companyName: string;
  contractorName: string;
  contractorPhone: string;
  defaultHstEnabled: boolean;
}

export interface OutboxItem {
  id: string;
  entityType: EntityType;
  entityId: string;
  operation: OutboxOperation;
  payload: string;
  status: OutboxStatus;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteTotals {
  subtotalCents: number;
  hstCents: number;
  totalCents: number;
}

export interface RunningTotals {
  quote: QuoteTotals;
  signedChangeSubtotalCents: number;
  signedChangeHstCents: number;
  signedChangeTotalCents: number;
  runningSubtotalCents: number;
  runningHstCents: number;
  runningTotalCents: number;
}

export interface QuoteDraftLine {
  name: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  category: string;
}

export interface QuoteDraft {
  source: 'remote' | 'local-fallback';
  transcript: string;
  notes: string;
  lines: QuoteDraftLine[];
}

export interface SignatureCapture {
  customerName: string;
  signatureSvg: string;
  signedAtUtc: string;
  signedAtLocal: string;
}
