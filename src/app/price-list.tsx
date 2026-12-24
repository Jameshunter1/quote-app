import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Card, Field, PrimaryButton, Screen, SecondaryButton, Subtitle, Title } from '@/components/ui';
import { PRICE_CATEGORIES } from '@/data/seedPriceItems';
import { deletePriceItem, listPriceItems, upsertPriceItem } from '@/db/repository';
import { formatCad, parseMoneyInput } from '@/domain/money';
import type { PriceItem } from '@/domain/types';
import { confirmAction, notice } from '@/services/notice';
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
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    listPriceItems(db).then(setItems);
  }, [db, revision]);

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = items.filter((item) =>
      needle ? item.name.toLowerCase().includes(needle) || item.category.toLowerCase().includes(needle) : true,
    );
    const categories = [...new Set([...PRICE_CATEGORIES, ...filtered.map((item) => item.category)])];
    return categories
      .map((group) => ({ group, items: filtered.filter((item) => item.category === group) }))
      .filter((entry) => entry.items.length > 0);
  }, [items, query]);

  function startEdit(item: PriceItem) {
    setEditingId(item.id);
    setName(item.name);
    setUnit(item.unit);
    setRate((item.defaultRateCents / 100).toFixed(2));
    setCategory(item.category);
    setShowForm(true);
  }

  function resetForm() {
    setEditingId(undefined);
    setName('');
    setUnit('each');
    setRate('');
    setCategory(PRICE_CATEGORIES[0]);
    setShowForm(false);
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
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0 }}>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Title>Price list</Title>
          <Subtitle>Saved rates for on-site quotes. Starter trade items are already loaded.</Subtitle>
          <PrimaryButton
            label={showForm ? 'Hide item form' : 'Add a price item'}
            onPress={() => {
              if (showForm && !editingId) {
                resetForm();
                return;
              }
              setShowForm(true);
            }}
          />
          {showForm ? (
            <Card>
              <Field label="Item name" value={name} onChangeText={setName} />
              <Field label="Unit" value={unit} onChangeText={setUnit} />
              <Field label="Default rate (C$)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
              <Text style={{ color: theme.text, fontWeight: '700' }}>Category</Text>
              <View style={styles.chips}>
                {PRICE_CATEGORIES.map((item) => {
                  const active = category === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => setCategory(item)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? theme.accent : theme.backgroundElement,
                          borderColor: active ? theme.accent : theme.border,
                        },
                      ]}>
                      <Text style={{ color: active ? theme.accentText : theme.text, fontWeight: '800' }}>{item}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <PrimaryButton label={editingId ? 'Update item' : 'Save item'} onPress={save} />
              {editingId ? <SecondaryButton label="Cancel edit" onPress={resetForm} /> : null}
            </Card>
          ) : null}
          <Field label="Search prices" value={query} onChangeText={setQuery} placeholder="Item or trade" />
          {grouped.map((entry) => (
            <View key={entry.group} style={{ gap: 8 }}>
              <Text style={[styles.group, { color: theme.ink }]}>{entry.group}</Text>
              {entry.items.map((item) => (
                <Card key={item.id}>
                  <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>{item.name}</Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {formatCad(item.defaultRateCents)} / {item.unit}
                  </Text>
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton label="Edit" onPress={() => startEdit(item)} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <SecondaryButton
                        label="Delete"
                        onPress={async () => {
                          const confirmed = await confirmAction(
                            'Delete this price item?',
                            `${item.name} will be removed from the price list.`,
                          );
                          if (!confirmed) return;
                          await deletePriceItem(db, item.id);
                          refresh();
                        }}
                      />
                    </View>
                  </View>
                </Card>
              ))}
            </View>
          ))}
        </ScrollView>
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  group: { fontSize: 14, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 6 },
  row: { flexDirection: 'row', gap: 8 },
});
