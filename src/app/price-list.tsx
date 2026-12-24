import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomNav } from '@/components/BottomNav';
import { Icon } from '@/components/Icon';
import { SyncBadge } from '@/components/SyncBadge';
import {
  Card,
  Chip,
  EmptyState,
  Field,
  FormKeyboard,
  HeroCard,
  Money,
  PrimaryButton,
  Screen,
  SearchField,
  SecondaryButton,
  SectionLabel,
  Tappable,
} from '@/components/ui';
import { BottomTabInset, Spacing } from '@/constants/theme';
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
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    listPriceItems(db)
      .then((next) => {
        setItems(next);
        setLoadError('');
      })
      .catch(() => {
        setLoadError('Could not load the price list on this device. Try again.');
      });
  }, [db, revision]);

  const grouped = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = items.filter((item) => {
      const matchesCategory = categoryFilter === 'All' || item.category === categoryFilter;
      const matchesQuery =
        !needle || item.name.toLowerCase().includes(needle) || item.category.toLowerCase().includes(needle);
      return matchesCategory && matchesQuery;
    });
    const categories = [...new Set([...PRICE_CATEGORIES, ...filtered.map((item) => item.category)])];
    return categories
      .map((group) => ({ group, items: filtered.filter((item) => item.category === group) }))
      .filter((entry) => entry.items.length > 0);
  }, [items, query, categoryFilter]);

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
    try {
      await upsertPriceItem(db, {
        id: editingId,
        name: name.trim(),
        unit: unit.trim() || 'each',
        defaultRateCents,
        category,
      });
    } catch (err) {
      notice('Could not save price', err instanceof Error ? err.message : 'Try again.');
      return;
    }
    resetForm();
    refresh();
    notice(editingId ? 'Price updated' : 'Price saved');
  }

  async function duplicate(item: PriceItem) {
    try {
      await upsertPriceItem(db, {
        name: `${item.name} copy`,
        unit: item.unit,
        defaultRateCents: item.defaultRateCents,
        category: item.category,
      });
    } catch (err) {
      notice('Could not duplicate price', err instanceof Error ? err.message : 'Try again.');
      return;
    }
    refresh();
    notice('Price duplicated', `${item.name} copy is ready to edit.`);
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen edges={['top', 'left', 'right']} style={{ paddingBottom: 0, paddingTop: 8 }}>
        <FormKeyboard>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: 12, paddingBottom: BottomTabInset }}
          keyboardShouldPersistTaps="handled">
          <HeroCard style={styles.hero}>
            <View style={styles.header}>
              <Text style={[styles.heroTitle, { color: theme.heroText }]}>Price list</Text>
              <SyncBadge compact />
            </View>
            <Text style={{ color: theme.heroMuted, fontSize: 15, lineHeight: 22 }}>
              Saved rates for on-site quotes. Starter trade items are already loaded.
            </Text>
          </HeroCard>
          <PrimaryButton
            label={showForm ? 'Hide item form' : 'Add a price item'}
            icon={showForm ? 'chevron-up' : 'add'}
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
              <Field label="Item name" value={name} onChangeText={setName} placeholder="Pot light install" />
              <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="each" />
              <Field
                label="Default rate (C$)"
                value={rate}
                onChangeText={setRate}
                keyboardType="decimal-pad"
                placeholder="165.00"
              />
              <Text style={{ color: theme.text, fontWeight: '700' }}>Category</Text>
              <View style={styles.chips}>
                {PRICE_CATEGORIES.map((item) => (
                  <Chip key={item} label={item} active={category === item} onPress={() => setCategory(item)} />
                ))}
              </View>
              <PrimaryButton label={editingId ? 'Update item' : 'Save item'} icon="checkmark" onPress={save} />
              {editingId ? <SecondaryButton label="Cancel edit" icon="close" onPress={resetForm} /> : null}
            </Card>
          ) : null}
          <SearchField value={query} onChangeText={setQuery} placeholder="Search item or trade" />
          <View style={styles.chips}>
            <Chip label="All" active={categoryFilter === 'All'} onPress={() => setCategoryFilter('All')} />
            {PRICE_CATEGORIES.map((item) => (
              <Chip key={item} label={item} active={categoryFilter === item} onPress={() => setCategoryFilter(item)} />
            ))}
          </View>
          {loadError ? (
            <>
              <EmptyState icon="alert-circle-outline" title="Prices could not load" body={loadError} />
              <PrimaryButton
                label="Try again"
                icon="refresh-outline"
                onPress={() => {
                  listPriceItems(db)
                    .then((next) => {
                      setItems(next);
                      setLoadError('');
                    })
                    .catch(() => {
                      setLoadError('Could not load the price list on this device. Try again.');
                    });
                }}
              />
            </>
          ) : grouped.length === 0 ? (
            <EmptyState icon="pricetag-outline" title="No matching prices" body="Try another item name, trade, or category." />
          ) : null}
          {grouped.map((entry) => (
            <View key={entry.group} style={{ gap: 8 }}>
              <SectionLabel>{entry.group}</SectionLabel>
              {entry.items.map((item) => (
                <Tappable key={item.id} onPress={() => startEdit(item)} style={{ width: '100%' }}>
                  <Card>
                    <View style={styles.itemTop}>
                      <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17, flex: 1 }}>{item.name}</Text>
                      <Money style={{ color: theme.ink, fontWeight: '800', fontSize: 18 }}>
                        {formatCad(item.defaultRateCents)}
                      </Money>
                    </View>
                    <View style={styles.itemMeta}>
                      <Text style={{ color: theme.textSecondary, flex: 1 }}>per {item.unit}</Text>
                      <View style={styles.row}>
                        <Tappable
                          accessibilityRole="button"
                          accessibilityLabel={`Duplicate ${item.name}`}
                          onPress={() => duplicate(item)}
                          style={[styles.iconButton, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                          <Icon name="copy-outline" size={16} color={theme.text} />
                        </Tappable>
                        <Tappable
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${item.name}`}
                          onPress={() => startEdit(item)}
                          style={[styles.iconButton, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                          <Icon name="create-outline" size={16} color={theme.text} />
                        </Tappable>
                        <Tappable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${item.name}`}
                          onPress={async () => {
                            const confirmed = await confirmAction(
                              'Delete this price item?',
                              `${item.name} will be removed from the price list.`,
                            );
                            if (!confirmed) return;
                            try {
                              await deletePriceItem(db, item.id);
                            } catch (err) {
                              notice('Could not delete price', err instanceof Error ? err.message : 'Try again.');
                              return;
                            }
                            refresh();
                            notice('Price deleted');
                          }}
                          style={[styles.iconButton, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                          <Icon name="trash-outline" size={16} color={theme.accentDeep} />
                        </Tappable>
                      </View>
                    </View>
                  </Card>
                </Tappable>
              ))}
            </View>
          ))}
        </ScrollView>
        </FormKeyboard>
      </Screen>
      <BottomNav />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: Spacing.lg, gap: Spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroTitle: { fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  iconButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
