import type {
  AppSettings,
  ChangeOrder,
  ChangeOrderPhoto,
  Job,
  JobPhoto,
  OutboxItem,
  PriceItem,
  Quote,
  QuoteLineItem,
} from '@/domain/types';

type SqlBool = number | boolean;

function asBool(value: SqlBool | null | undefined): boolean {
  return value === true || value === 1;
}

export interface JobRow {
  id: string;
  client_name: string;
  client_phone: string;
  client_email: string;
  site_address: string;
  notes: string;
  hst_enabled: SqlBool;
  created_at: string;
  updated_at: string;
}

export interface JobPhotoRow {
  id: string;
  job_id: string;
  local_uri: string;
  remote_path: string | null;
  caption: string;
  created_at: string;
}

export interface PriceItemRow {
  id: string;
  name: string;
  unit: string;
  default_rate_cents: number;
  category: string;
  created_at: string;
  updated_at: string;
}

export interface QuoteRow {
  id: string;
  job_id: string;
  hst_enabled: SqlBool;
  notes: string;
  status?: 'draft' | 'signed' | null;
  locked?: SqlBool | null;
  customer_name?: string | null;
  signature_svg?: string | null;
  signed_at_utc?: string | null;
  signed_at_local?: string | null;
  content_hash?: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuoteLineRow {
  id: string;
  quote_id: string;
  price_item_id: string | null;
  name: string;
  unit: string;
  quantity: number;
  unit_price_cents: number;
  sort_order: number;
}

export interface ChangeOrderRow {
  id: string;
  job_id: string;
  title: string;
  description: string;
  price_delta_cents: number;
  status: 'draft' | 'signed';
  locked: SqlBool;
  customer_name: string | null;
  signature_svg: string | null;
  signed_at_utc: string | null;
  signed_at_local: string | null;
  content_hash: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChangeOrderPhotoRow {
  id: string;
  change_order_id: string;
  local_uri: string;
  remote_path: string | null;
  created_at: string;
}

export interface OutboxRow {
  id: string;
  entity_type: OutboxItem['entityType'];
  entity_id: string;
  operation: OutboxItem['operation'];
  payload: string;
  status: OutboxItem['status'];
  attempts: number;
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export function mapJob(row: JobRow): Job {
  return {
    id: row.id,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    clientEmail: row.client_email,
    siteAddress: row.site_address,
    notes: row.notes,
    hstEnabled: asBool(row.hst_enabled),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapJobPhoto(row: JobPhotoRow): JobPhoto {
  return {
    id: row.id,
    jobId: row.job_id,
    localUri: row.local_uri,
    remotePath: row.remote_path,
    caption: row.caption,
    createdAt: row.created_at,
  };
}

export function mapPriceItem(row: PriceItemRow): PriceItem {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    defaultRateCents: row.default_rate_cents,
    category: row.category,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapQuote(row: QuoteRow): Quote {
  return {
    id: row.id,
    jobId: row.job_id,
    hstEnabled: asBool(row.hst_enabled),
    notes: row.notes,
    status: row.status === 'signed' ? 'signed' : 'draft',
    locked: asBool(row.locked),
    customerName: row.customer_name ?? null,
    signatureSvg: row.signature_svg ?? null,
    signedAtUtc: row.signed_at_utc ?? null,
    signedAtLocal: row.signed_at_local ?? null,
    contentHash: row.content_hash ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapQuoteLine(row: QuoteLineRow): QuoteLineItem {
  return {
    id: row.id,
    quoteId: row.quote_id,
    priceItemId: row.price_item_id,
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    unitPriceCents: row.unit_price_cents,
    sortOrder: row.sort_order,
  };
}

export function mapChangeOrder(row: ChangeOrderRow): ChangeOrder {
  return {
    id: row.id,
    jobId: row.job_id,
    title: row.title,
    description: row.description,
    priceDeltaCents: row.price_delta_cents,
    status: row.status,
    locked: asBool(row.locked),
    customerName: row.customer_name,
    signatureSvg: row.signature_svg,
    signedAtUtc: row.signed_at_utc,
    signedAtLocal: row.signed_at_local,
    contentHash: row.content_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapChangeOrderPhoto(row: ChangeOrderPhotoRow): ChangeOrderPhoto {
  return {
    id: row.id,
    changeOrderId: row.change_order_id,
    localUri: row.local_uri,
    remotePath: row.remote_path,
    createdAt: row.created_at,
  };
}

export function mapOutbox(row: OutboxRow): OutboxItem {
  return {
    id: row.id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    operation: row.operation,
    payload: row.payload,
    status: row.status,
    attempts: row.attempts,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  companyName: 'SiteProof Contracting',
  contractorName: '',
  contractorPhone: '',
  defaultHstEnabled: true,
};
