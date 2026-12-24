import type { SQLiteDatabase } from 'expo-sqlite';

import { SEED_PRICE_ITEMS } from '@/data/seedPriceItems';
import { createId, nowIso } from '@/domain/ids';
import { QUOTE_SIGNATURE_MIGRATION_SQL, SCHEMA_SQL, SCHEMA_VERSION } from './schema';

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (version === null) {
    throw new Error('Could not read the database schema version');
  }
  if (version.user_version > SCHEMA_VERSION) {
    throw new Error('Database schema is newer than this app supports');
  }
  if (version.user_version < SCHEMA_VERSION) {
    await db.withTransactionAsync(async () => {
      if (version.user_version < 1) {
        await db.execAsync(SCHEMA_SQL);
      } else if (version.user_version < 2) {
        await db.execAsync(QUOTE_SIGNATURE_MIGRATION_SQL);
      }
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    });
  }

  await seedIfNeeded(db);
}

async function seedIfNeeded(db: SQLiteDatabase): Promise<void> {
  const count = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM price_items');
  if ((count?.count ?? 0) > 0) {
    return;
  }
  const now = nowIso();
  for (const item of SEED_PRICE_ITEMS) {
    await db.runAsync(
      `INSERT INTO price_items (id, name, unit, default_rate_cents, category, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      createId(),
      item.name,
      item.unit,
      item.defaultRateCents,
      item.category,
      now,
      now,
    );
  }

  const defaults: Record<string, string> = {
    companyName: 'SiteProof Contracting',
    contractorName: '',
    contractorPhone: '',
    defaultHstEnabled: '1',
  };
  for (const [key, value] of Object.entries(defaults)) {
    await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', key, value);
  }
}
