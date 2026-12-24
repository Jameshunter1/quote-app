import type { SQLiteDatabase } from 'expo-sqlite';
import * as Network from 'expo-network';

import { listOutbox, markPhotoRemotePath, replaceOutbox } from '@/db/repository';
import { nowIso } from '@/domain/ids';
import { processOutboxQueue, type SyncEnvironment } from '@/domain/syncQueue';
import type { OutboxItem } from '@/domain/types';
import { isSupabaseConfigured } from './config';
import { readFileBase64 } from './photos';
import { getSignedInUserId, getSupabaseClient } from './supabase';

function decodeBase64(base64: string): Uint8Array {
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function uploadLocalFile(bucket: string, path: string, uri: string, contentType: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }
  const base64 = await readFileBase64(uri);
  if (!base64) {
    throw new Error('Could not read local file for upload');
  }
  const { error } = await supabase.storage.from(bucket).upload(path, decodeBase64(base64), {
    contentType,
    upsert: true,
  });
  if (error) {
    throw error;
  }
}

async function pushItem(db: SQLiteDatabase, item: OutboxItem, userId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error('Supabase is not configured');
  }
  const payload = JSON.parse(item.payload) as Record<string, unknown>;

  if (item.operation === 'upload' && item.entityType === 'job_photo') {
    const localUri = String(payload.localUri ?? '');
    const jobId = String(payload.jobId ?? '');
    const path = `${userId}/${jobId}/${item.entityId}.jpg`;
    await uploadLocalFile('job-photos', path, localUri, 'image/jpeg');
    const { error } = await supabase.from('job_photos').upsert({
      id: item.entityId,
      user_id: userId,
      job_id: jobId,
      remote_path: path,
      caption: payload.caption ?? '',
      created_at: payload.createdAt,
    });
    if (error) throw error;
    await markPhotoRemotePath(db, 'job_photos', item.entityId, path);
    return;
  }

  if (item.operation === 'upload' && item.entityType === 'change_order_photo') {
    const localUri = String(payload.localUri ?? '');
    const changeOrderId = String(payload.changeOrderId ?? '');
    const path = `${userId}/${changeOrderId}/${item.entityId}.jpg`;
    await uploadLocalFile('job-photos', path, localUri, 'image/jpeg');
    const { error } = await supabase.from('change_order_photos').upsert({
      id: item.entityId,
      user_id: userId,
      change_order_id: changeOrderId,
      remote_path: path,
      created_at: payload.createdAt,
    });
    if (error) throw error;
    await markPhotoRemotePath(db, 'change_order_photos', item.entityId, path);
    return;
  }

  if (item.entityType === 'job' && item.operation === 'upsert') {
    const { error } = await supabase.from('jobs').upsert({
      id: payload.id,
      user_id: userId,
      client_name: payload.clientName,
      client_phone: payload.clientPhone,
      client_email: payload.clientEmail,
      site_address: payload.siteAddress,
      notes: payload.notes,
      hst_enabled: payload.hstEnabled,
      created_at: payload.createdAt,
      updated_at: payload.updatedAt,
    });
    if (error) throw error;
    return;
  }

  if (item.entityType === 'price_item') {
    if (item.operation === 'delete') {
      const { error } = await supabase.from('price_items').delete().eq('id', item.entityId);
      if (error) throw error;
      return;
    }
    const { error } = await supabase.from('price_items').upsert({
      id: payload.id,
      user_id: userId,
      name: payload.name,
      unit: payload.unit,
      default_rate_cents: payload.defaultRateCents,
      category: payload.category,
      created_at: payload.createdAt,
      updated_at: payload.updatedAt,
    });
    if (error) throw error;
    return;
  }

  if (item.entityType === 'quote') {
    const quote = payload.quote as Record<string, unknown>;
    const lines = (payload.lines as Record<string, unknown>[]) ?? [];
    const { error } = await supabase.from('quotes').upsert({
      id: quote.id,
      user_id: userId,
      job_id: quote.jobId,
      hst_enabled: quote.hstEnabled,
      notes: quote.notes,
      status: quote.status,
      locked: quote.locked,
      customer_name: quote.customerName,
      signature_svg: quote.signatureSvg,
      signed_at_utc: quote.signedAtUtc,
      signed_at_local: quote.signedAtLocal,
      content_hash: quote.contentHash,
      created_at: quote.createdAt,
      updated_at: quote.updatedAt,
    });
    if (error) throw error;
    await supabase.from('quote_line_items').delete().eq('quote_id', quote.id);
    if (lines.length > 0) {
      const { error: lineError } = await supabase.from('quote_line_items').insert(
        lines.map((line) => ({
          id: line.id,
          user_id: userId,
          quote_id: line.quoteId,
          price_item_id: line.priceItemId,
          name: line.name,
          unit: line.unit,
          quantity: line.quantity,
          unit_price_cents: line.unitPriceCents,
          sort_order: line.sortOrder,
        })),
      );
      if (lineError) throw lineError;
    }
    return;
  }

  if (item.entityType === 'change_order') {
    const { error } = await supabase.from('change_orders').upsert({
      id: payload.id,
      user_id: userId,
      job_id: payload.jobId,
      title: payload.title,
      description: payload.description,
      price_delta_cents: payload.priceDeltaCents,
      status: payload.status,
      locked: payload.locked,
      customer_name: payload.customerName,
      signature_svg: payload.signatureSvg,
      signed_at_utc: payload.signedAtUtc,
      signed_at_local: payload.signedAtLocal,
      content_hash: payload.contentHash,
      created_at: payload.createdAt,
      updated_at: payload.updatedAt,
    });
    if (error) throw error;
    return;
  }

  if (item.entityType === 'settings') {
    const { error } = await supabase.from('contractor_settings').upsert({
      user_id: userId,
      company_name: payload.companyName,
      contractor_name: payload.contractorName,
      contractor_phone: payload.contractorPhone,
      default_hst_enabled: payload.defaultHstEnabled,
      updated_at: nowIso(),
    });
    if (error) throw error;
  }
}

export async function readSyncEnvironment(): Promise<SyncEnvironment> {
  const network = await Network.getNetworkStateAsync();
  const isOnline = Boolean(network.isConnected && network.isInternetReachable !== false);
  const signedIn = Boolean(await getSignedInUserId());
  return {
    isOnline,
    supabaseConfigured: isSupabaseConfigured(),
    signedIn,
  };
}

export async function syncPendingChanges(db: SQLiteDatabase): Promise<void> {
  const env = await readSyncEnvironment();
  const items = await listOutbox(db);
  const userId = await getSignedInUserId();
  const result = await processOutboxQueue(
    items,
    env,
    {
      push: async (item) => {
        if (!userId) {
          throw new Error('Sign in to sync');
        }
        await pushItem(db, item, userId);
      },
    },
    nowIso,
  );
  await replaceOutbox(db, result.items);
}
