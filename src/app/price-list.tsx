import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';

import { Card, Field, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import { PRICE_CATEGORIES } from '@/data/seedPriceItems';
import { deletePriceItem, listPriceItems, upsertPriceItem } from '@/db/repository';
import { formatCad, parseMoneyInput } from '@/domain/money';
import type { PriceItem } from '@/domain/types';
import { notice } from '@/services/notice';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

export default function PriceListScreen() {
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision, refresh } = useAppState();
  const [items, setItems] = useState<PriceItem[]>([]);
  const [editingId, setEditingId] = useState<string | undefined>();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('each');
  const [rate, setRate] = useState('');
  const [category, setCategory] = useState<string>(PRICE_CATEGORIES[0]);

  useEffect(() => {
    listPriceItems(db).then(setItems);
  }, [db, revision]);

  function startEdit(item: PriceItem) {
    setEditingId(item.id);
    setName(item.name);
    setUnit(item.unit);
    setRate((item.defaultRateCents / 100).toFixed(2));
    setCategory(item.category);
  }

  function resetForm() {
    setEditingId(undefined);
    setName('');
    setUnit('each');
    setRate('');
    setCategory(PRICE_CATEGORIES[0]);
  }

  async function save() {
    const defaultRateCents = parseMoneyInput(rate);
    if (!name.trim() || defaultRateCents === null) {
      notice('Name and rate required');
      return;
    }
    await upsertPriceItem(db, {
      id: editingId,
      name: name.trim(),
      unit: unit.trim() || 'each',
      defaultRateCents,
      category,
    });
    resetForm();
    refresh();
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
        <Subtitle>Reusable rates for on-site quotes. Starter items are already loaded.</Subtitle>
        <Field label="Item name" value={name} onChangeText={setName} />
        <Field label="Unit" value={unit} onChangeText={setUnit} />
        <Field label="Default rate (C$)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
        <Field label="Category" value={category} onChangeText={setCategory} />
        <PrimaryButton label={editingId ? 'Update item' : 'Add item'} onPress={save} />
        {editingId ? <SecondaryButton label="Cancel edit" onPress={resetForm} /> : null}
        {items.map((item) => (
          <Card key={item.id}>
            <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>{item.name}</Text>
            <Text style={{ color: theme.textSecondary }}>
              {item.category} · {formatCad(item.defaultRateCents)} / {item.unit}
            </Text>
            <SecondaryButton label="Edit" onPress={() => startEdit(item)} />
            <SecondaryButton
              label="Delete"
              onPress={async () => {
                await deletePriceItem(db, item.id);
                refresh();
              }}
            />
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
