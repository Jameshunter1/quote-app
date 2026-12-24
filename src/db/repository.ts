import type { SQLiteDatabase } from 'expo-sqlite';

import { comparePriceItems } from '@/data/seedPriceItems';
import {
  applyChangeOrderPatch,
  assertChangeOrderMutable,
  canonicalChangeOrderPayload,
  signChangeOrder,
} from '@/domain/changeOrder';
import { sha256Hex } from '@/domain/hash';
import { createId, formatLocalTimestamp, nowIso } from '@/domain/ids';
import { runningTotals } from '@/domain/quoteMath';
import { assertQuoteMutable, canCreateChangeOrder, canonicalQuotePayload, isQuoteLocked, signQuote } from '@/domain/quoteSign';
import { createOutboxItem } from '@/domain/syncQueue';
import type {
  AppSettings,
  ChangeOrder,
  ChangeOrderPhoto,
  EntityType,
  Job,
  JobPhoto,
  OutboxItem,
  OutboxOperation,
  PriceItem,
  Quote,
  QuoteLineItem,
  SignatureCapture,
} from '@/domain/types';
import {
  DEFAULT_SETTINGS,
  mapChangeOrder,
  mapChangeOrderPhoto,
  mapJob,
  mapJobPhoto,
  mapOutbox,
  mapPriceItem,
  mapQuote,
  mapQuoteLine,
  type ChangeOrderPhotoRow,
  type ChangeOrderRow,
  type JobPhotoRow,
  type JobRow,
  type OutboxRow,
  type PriceItemRow,
  type QuoteLineRow,
  type QuoteRow,
} from './mappers';

async function enqueue(
  db: SQLiteDatabase,
  entityType: EntityType,
  entityId: string,
  operation: OutboxOperation,
  payload: unknown,
): Promise<void> {
  const item = createOutboxItem({
    id: createId(),
    entityType,
    entityId,
    operation,
    payload,
    now: nowIso(),
  });
  await db.runAsync(
    `INSERT INTO sync_outbox
      (id, entity_type, entity_id, operation, payload, status, attempts, last_error, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      item.id,
      item.entityType,
      item.entityId,
      item.operation,
      item.payload,
      item.status,
      item.attempts,
      item.lastError,
      item.createdAt,
      item.updatedAt,
    ],
  );
}

export async function listJobs(db: SQLiteDatabase): Promise<Job[]> {
  const rows = await db.getAllAsync<JobRow>('SELECT * FROM jobs ORDER BY updated_at DESC');
  return rows.map(mapJob);
}

export async function getJobRunningTotalCents(db: SQLiteDatabase, job: Job): Promise<number> {
  const quote = await getQuoteForJob(db, job.id);
  const lines = quote ? await listQuoteLines(db, quote.id) : [];
  const orders = await listChangeOrders(db, job.id);
  return runningTotals(lines, quote?.hstEnabled ?? job.hstEnabled, orders).runningTotalCents;
}

export async function getJob(db: SQLiteDatabase, id: string): Promise<Job | null> {
  const row = await db.getFirstAsync<JobRow>('SELECT * FROM jobs WHERE id = ?', id);
  return row ? mapJob(row) : null;
}

export async function createJob(
  db: SQLiteDatabase,
  input: Omit<Job, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Job> {
  const now = nowIso();
  const job: Job = { ...input, id: createId(), createdAt: now, updatedAt: now };
  await db.runAsync(
    `INSERT INTO jobs
      (id, client_name, client_phone, client_email, site_address, notes, hst_enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      job.id,
      job.clientName,
      job.clientPhone,
      job.clientEmail,
      job.siteAddress,
      job.notes,
      job.hstEnabled ? 1 : 0,
      job.createdAt,
      job.updatedAt,
    ],
  );
  await enqueue(db, 'job', job.id, 'upsert', job);
  return job;
}

export async function updateJob(
  db: SQLiteDatabase,
  id: string,
  patch: Partial<Omit<Job, 'id' | 'createdAt'>>,
): Promise<Job> {
  const current = await getJob(db, id);
  if (!current) {
    throw new Error('This job is no longer on this device.');
  }
  const next: Job = { ...current, ...patch, updatedAt: nowIso() };
  await db.runAsync(
    `UPDATE jobs SET client_name = ?, client_phone = ?, client_email = ?, site_address = ?, notes = ?, hst_enabled = ?, updated_at = ?
     WHERE id = ?`,
    [
      next.clientName,
      next.clientPhone,
      next.clientEmail,
      next.siteAddress,
      next.notes,
      next.hstEnabled ? 1 : 0,
      next.updatedAt,
      id,
    ],
  );
  await enqueue(db, 'job', id, 'upsert', next);
  return next;
}

export async function listJobPhotos(db: SQLiteDatabase, jobId: string): Promise<JobPhoto[]> {
  const rows = await db.getAllAsync<JobPhotoRow>(
    'SELECT * FROM job_photos WHERE job_id = ? ORDER BY created_at ASC',
    jobId,
  );
  return rows.map(mapJobPhoto);
}

export async function addJobPhoto(
  db: SQLiteDatabase,
  jobId: string,
  localUri: string,
  caption = '',
): Promise<JobPhoto> {
  const photo: JobPhoto = {
    id: createId(),
    jobId,
    localUri,
    remotePath: null,
    caption,
    createdAt: nowIso(),
  };
  await db.runAsync(
    `INSERT INTO job_photos (id, job_id, local_uri, remote_path, caption, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [photo.id, photo.jobId, photo.localUri, photo.remotePath, photo.caption, photo.createdAt],
  );
  await enqueue(db, 'job_photo', photo.id, 'upload', photo);
  return photo;
}

export async function listPriceItems(db: SQLiteDatabase): Promise<PriceItem[]> {
  const rows = await db.getAllAsync<PriceItemRow>(
    'SELECT * FROM price_items ORDER BY category ASC, name ASC',
  );
  return rows.map(mapPriceItem).sort(comparePriceItems);
}

export async function upsertPriceItem(
  db: SQLiteDatabase,
  input: Omit<PriceItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<PriceItem> {
  const now = nowIso();
  if (input.id) {
    const existing = await db.getFirstAsync<PriceItemRow>('SELECT * FROM price_items WHERE id = ?', input.id);
    if (!existing) {
      throw new Error('Price item not found');
    }
    const next: PriceItem = {
      id: input.id,
      name: input.name,
      unit: input.unit,
      defaultRateCents: input.defaultRateCents,
      category: input.category,
      createdAt: existing.created_at,
      updatedAt: now,
    };
    await db.runAsync(
      `UPDATE price_items SET name = ?, unit = ?, default_rate_cents = ?, category = ?, updated_at = ? WHERE id = ?`,
      [next.name, next.unit, next.defaultRateCents, next.category, next.updatedAt, next.id],
    );
    await enqueue(db, 'price_item', next.id, 'upsert', next);
    return next;
  }

  const item: PriceItem = {
    id: createId(),
    name: input.name,
    unit: input.unit,
    defaultRateCents: input.defaultRateCents,
    category: input.category,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO price_items (id, name, unit, default_rate_cents, category, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [item.id, item.name, item.unit, item.defaultRateCents, item.category, item.createdAt, item.updatedAt],
  );
  await enqueue(db, 'price_item', item.id, 'upsert', item);
  return item;
}

export async function deletePriceItem(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM price_items WHERE id = ?', id);
  await enqueue(db, 'price_item', id, 'delete', { id });
}

export async function getQuoteForJob(db: SQLiteDatabase, jobId: string): Promise<Quote | null> {
  const row = await db.getFirstAsync<QuoteRow>('SELECT * FROM quotes WHERE job_id = ?', jobId);
  return row ? mapQuote(row) : null;
}

export async function listQuoteLines(db: SQLiteDatabase, quoteId: string): Promise<QuoteLineItem[]> {
  const rows = await db.getAllAsync<QuoteLineRow>(
    'SELECT * FROM quote_line_items WHERE quote_id = ? ORDER BY sort_order ASC',
    quoteId,
  );
  return rows.map(mapQuoteLine);
}

let quoteSaveChain: Promise<unknown> = Promise.resolve();

export async function saveQuote(
  db: SQLiteDatabase,
  jobId: string,
  hstEnabled: boolean,
  notes: string,
  lines: (Omit<QuoteLineItem, 'id' | 'quoteId'> & { id?: string })[],
): Promise<{ quote: Quote; lines: QuoteLineItem[] }> {
  const run = quoteSaveChain.then(() => writeQuote(db, jobId, hstEnabled, notes, lines));
  quoteSaveChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function writeQuote(
  db: SQLiteDatabase,
  jobId: string,
  hstEnabled: boolean,
  notes: string,
  lines: (Omit<QuoteLineItem, 'id' | 'quoteId'> & { id?: string })[],
): Promise<{ quote: Quote; lines: QuoteLineItem[] }> {
  const now = nowIso();
  const job = await getJob(db, jobId);
  if (!job) {
    throw new Error('This job is no longer on this device.');
  }
  const existing = await getQuoteForJob(db, jobId);
  assertQuoteMutable(existing);
  const quote: Quote = existing
    ? { ...existing, hstEnabled, notes, updatedAt: now }
    : {
        id: createId(),
        jobId,
        hstEnabled,
        notes,
        status: 'draft',
        locked: false,
        customerName: null,
        signatureSvg: null,
        signedAtUtc: null,
        signedAtLocal: null,
        contentHash: null,
        createdAt: now,
        updatedAt: now,
      };

  await db.withTransactionAsync(async () => {
    if (existing) {
      await db.runAsync('UPDATE quotes SET hst_enabled = ?, notes = ?, updated_at = ? WHERE id = ?', [
        hstEnabled ? 1 : 0,
        notes,
        now,
        quote.id,
      ]);
      await db.runAsync('DELETE FROM quote_line_items WHERE quote_id = ?', quote.id);
    } else {
      await db.runAsync(
        `INSERT INTO quotes (id, job_id, hst_enabled, notes, status, locked, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [quote.id, quote.jobId, quote.hstEnabled ? 1 : 0, quote.notes, quote.status, 0, quote.createdAt, quote.updatedAt],
      );
    }

    for (const [index, line] of lines.entries()) {
      const saved: QuoteLineItem = {
        id: line.id ?? createId(),
        quoteId: quote.id,
        priceItemId: line.priceItemId,
        name: line.name,
        unit: line.unit,
        quantity: line.quantity,
        unitPriceCents: line.unitPriceCents,
        sortOrder: index,
      };
      await db.runAsync(
        `INSERT INTO quote_line_items
          (id, quote_id, price_item_id, name, unit, quantity, unit_price_cents, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          saved.id,
          saved.quoteId,
          saved.priceItemId,
          saved.name,
          saved.unit,
          saved.quantity,
          saved.unitPriceCents,
          saved.sortOrder,
        ],
      );
    }
  });

  const savedLines = await listQuoteLines(db, quote.id);
  await enqueue(db, 'quote', quote.id, 'upsert', { quote, lines: savedLines });
  await updateJob(db, jobId, { hstEnabled });
  return { quote, lines: savedLines };
}

export async function listChangeOrders(db: SQLiteDatabase, jobId: string): Promise<ChangeOrder[]> {
  const rows = await db.getAllAsync<ChangeOrderRow>(
    'SELECT * FROM change_orders WHERE job_id = ? ORDER BY created_at ASC',
    jobId,
  );
  return rows.map(mapChangeOrder);
}

export interface SignedProofRecord extends ChangeOrder {
  clientName: string;
  siteAddress: string;
  clientPhone: string;
  hstEnabled: boolean;
}

export async function listSignedProofRecords(db: SQLiteDatabase): Promise<SignedProofRecord[]> {
  const rows = await db.getAllAsync<
    ChangeOrderRow & { client_name: string; site_address: string; client_phone: string; hst_enabled: number }
  >(
    `SELECT change_orders.*, jobs.client_name, jobs.site_address, jobs.client_phone,
            COALESCE(quotes.hst_enabled, jobs.hst_enabled) AS hst_enabled
     FROM change_orders
     JOIN jobs ON jobs.id = change_orders.job_id
     LEFT JOIN quotes ON quotes.job_id = jobs.id
     WHERE change_orders.status = 'signed'
     ORDER BY COALESCE(change_orders.signed_at_utc, change_orders.updated_at) DESC`,
  );
  return rows.map((row) => ({
    ...mapChangeOrder(row),
    clientName: row.client_name,
    siteAddress: row.site_address,
    clientPhone: row.client_phone,
    hstEnabled: row.hst_enabled === 1,
  }));
}

export async function getChangeOrder(db: SQLiteDatabase, id: string): Promise<ChangeOrder | null> {
  const row = await db.getFirstAsync<ChangeOrderRow>('SELECT * FROM change_orders WHERE id = ?', id);
  return row ? mapChangeOrder(row) : null;
}

export async function listChangeOrderPhotos(
  db: SQLiteDatabase,
  changeOrderId: string,
): Promise<ChangeOrderPhoto[]> {
  const rows = await db.getAllAsync<ChangeOrderPhotoRow>(
    'SELECT * FROM change_order_photos WHERE change_order_id = ? ORDER BY created_at ASC',
    changeOrderId,
  );
  return rows.map(mapChangeOrderPhoto);
}

export async function createChangeOrder(
  db: SQLiteDatabase,
  input: { jobId: string; title: string; description: string; priceDeltaCents: number },
): Promise<ChangeOrder> {
  const job = await getJob(db, input.jobId);
  if (!job) {
    throw new Error('This job is no longer on this device.');
  }
  const quote = await getQuoteForJob(db, input.jobId);
  if (!canCreateChangeOrder(quote)) {
    throw new Error('Sign the quote before logging a change.');
  }
  const now = nowIso();
  const order: ChangeOrder = {
    id: createId(),
    jobId: input.jobId,
    title: input.title,
    description: input.description,
    priceDeltaCents: input.priceDeltaCents,
    status: 'draft',
    locked: false,
    customerName: null,
    signatureSvg: null,
    signedAtUtc: null,
    signedAtLocal: null,
    contentHash: null,
    createdAt: now,
    updatedAt: now,
  };
  await db.runAsync(
    `INSERT INTO change_orders
      (id, job_id, title, description, price_delta_cents, status, locked, customer_name, signature_svg,
       signed_at_utc, signed_at_local, content_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      order.id,
      order.jobId,
      order.title,
      order.description,
      order.priceDeltaCents,
      order.status,
      0,
      null,
      null,
      null,
      null,
      null,
      order.createdAt,
      order.updatedAt,
    ],
  );
  await enqueue(db, 'change_order', order.id, 'upsert', order);
  return order;
}

export async function updateChangeOrder(
  db: SQLiteDatabase,
  id: string,
  patch: Partial<Pick<ChangeOrder, 'title' | 'description' | 'priceDeltaCents'>>,
): Promise<ChangeOrder> {
  const current = await getChangeOrder(db, id);
  if (!current) {
    throw new Error('This change order is no longer on this device.');
  }
  const next = applyChangeOrderPatch(current, patch, nowIso());
  await db.runAsync(
    `UPDATE change_orders SET title = ?, description = ?, price_delta_cents = ?, updated_at = ? WHERE id = ?`,
    [next.title, next.description, next.priceDeltaCents, next.updatedAt, id],
  );
  await enqueue(db, 'change_order', id, 'upsert', next);
  return next;
}

export async function addChangeOrderPhoto(
  db: SQLiteDatabase,
  changeOrderId: string,
  localUri: string,
): Promise<ChangeOrderPhoto> {
  const order = await getChangeOrder(db, changeOrderId);
  if (!order) {
    throw new Error('This change order is no longer on this device.');
  }
  assertChangeOrderMutable(order);
  const photo: ChangeOrderPhoto = {
    id: createId(),
    changeOrderId,
    localUri,
    remotePath: null,
    createdAt: nowIso(),
  };
  await db.runAsync(
    `INSERT INTO change_order_photos (id, change_order_id, local_uri, remote_path, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    [photo.id, photo.changeOrderId, photo.localUri, photo.remotePath, photo.createdAt],
  );
  await enqueue(db, 'change_order_photo', photo.id, 'upload', photo);
  return photo;
}

export async function signAndLockChangeOrder(
  db: SQLiteDatabase,
  id: string,
  signature: SignatureCapture,
): Promise<ChangeOrder> {
  const current = await getChangeOrder(db, id);
  if (!current) {
    throw new Error('This change order is no longer on this device.');
  }
  const quote = await getQuoteForJob(db, current.jobId);
  if (!isQuoteLocked(quote)) {
    throw new Error('Sign the quote before locking a change order.');
  }
  const photos = await listChangeOrderPhotos(db, id);
  const signedPreview = signChangeOrder(current, photos, signature, 'pending');
  const hash = await sha256Hex(canonicalChangeOrderPayload(signedPreview, photos));
  const locked = { ...signedPreview, contentHash: hash };
  await db.runAsync(
    `UPDATE change_orders
     SET status = ?, locked = ?, customer_name = ?, signature_svg = ?, signed_at_utc = ?, signed_at_local = ?,
         content_hash = ?, updated_at = ?
     WHERE id = ?`,
    [
      locked.status,
      1,
      locked.customerName,
      locked.signatureSvg,
      locked.signedAtUtc,
      locked.signedAtLocal,
      locked.contentHash,
      locked.updatedAt,
      id,
    ],
  );
  await enqueue(db, 'change_order', id, 'upsert', locked);
  return locked;
}

export async function signAndLockQuote(
  db: SQLiteDatabase,
  jobId: string,
  signature: SignatureCapture,
): Promise<Quote> {
  const current = await getQuoteForJob(db, jobId);
  if (!current) {
    throw new Error('Save the quote before asking for a signature.');
  }
  const lines = await listQuoteLines(db, current.id);
  if (lines.length === 0) {
    throw new Error('Add at least one quote line before asking for a signature.');
  }
  const signedPreview = signQuote(current, signature, 'pending');
  const hash = await sha256Hex(canonicalQuotePayload(signedPreview, lines));
  const locked = { ...signedPreview, contentHash: hash };
  await db.runAsync(
    `UPDATE quotes
     SET status = ?, locked = ?, customer_name = ?, signature_svg = ?, signed_at_utc = ?, signed_at_local = ?,
         content_hash = ?, updated_at = ?
     WHERE id = ?`,
    [
      locked.status,
      1,
      locked.customerName,
      locked.signatureSvg,
      locked.signedAtUtc,
      locked.signedAtLocal,
      locked.contentHash,
      locked.updatedAt,
      locked.id,
    ],
  );
  await enqueue(db, 'quote', locked.id, 'upsert', { quote: locked, lines });
  return locked;
}

export interface SignedQuoteProofRecord extends Quote {
  clientName: string;
  siteAddress: string;
  clientPhone: string;
}

export async function listSignedQuoteProofRecords(db: SQLiteDatabase): Promise<SignedQuoteProofRecord[]> {
  const rows = await db.getAllAsync<
    QuoteRow & { client_name: string; site_address: string; client_phone: string }
  >(
    `SELECT quotes.*, jobs.client_name, jobs.site_address, jobs.client_phone
     FROM quotes
     JOIN jobs ON jobs.id = quotes.job_id
     WHERE quotes.status = 'signed'
     ORDER BY COALESCE(quotes.signed_at_utc, quotes.updated_at) DESC`,
  );
  return rows.map((row) => ({
    ...mapQuote(row),
    clientName: row.client_name,
    siteAddress: row.site_address,
    clientPhone: row.client_phone,
  }));
}

export function buildSignatureCapture(customerName: string, signatureSvg: string): SignatureCapture {
  const now = new Date();
  return {
    customerName,
    signatureSvg,
    signedAtUtc: now.toISOString(),
    signedAtLocal: formatLocalTimestamp(now),
  };
}

export async function getSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const map = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return {
    companyName: map.companyName ?? DEFAULT_SETTINGS.companyName,
    contractorName: map.contractorName ?? DEFAULT_SETTINGS.contractorName,
    contractorPhone: map.contractorPhone ?? DEFAULT_SETTINGS.contractorPhone,
    defaultHstEnabled: (map.defaultHstEnabled ?? '1') === '1',
  };
}

export async function saveSettings(db: SQLiteDatabase, settings: AppSettings): Promise<void> {
  const entries: [string, string][] = [
    ['companyName', settings.companyName],
    ['contractorName', settings.contractorName],
    ['contractorPhone', settings.contractorPhone],
    ['defaultHstEnabled', settings.defaultHstEnabled ? '1' : '0'],
  ];
  for (const [key, value] of entries) {
    await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  }
  await enqueue(db, 'settings', 'local', 'upsert', settings);
}

export async function listOutbox(db: SQLiteDatabase): Promise<OutboxItem[]> {
  const rows = await db.getAllAsync<OutboxRow>('SELECT * FROM sync_outbox ORDER BY created_at ASC');
  return rows.map(mapOutbox);
}

export async function replaceOutbox(db: SQLiteDatabase, items: OutboxItem[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      await db.runAsync(
        `UPDATE sync_outbox SET status = ?, attempts = ?, last_error = ?, updated_at = ? WHERE id = ?`,
        [item.status, item.attempts, item.lastError, item.updatedAt, item.id],
      );
    }
  });
}

export async function markPhotoRemotePath(
  db: SQLiteDatabase,
  table: 'job_photos' | 'change_order_photos',
  id: string,
  remotePath: string,
): Promise<void> {
  await db.runAsync(`UPDATE ${table} SET remote_path = ? WHERE id = ?`, [remotePath, id]);
}
