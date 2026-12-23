import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';

import { Card, Field, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import { getJob, getQuoteForJob, listPriceItems, listQuoteLines, saveQuote } from '@/db/repository';
import { formatCad, lineTotalCents, parseMoneyInput, parseQuantityInput } from '@/domain/money';
import { quoteTotals } from '@/domain/quoteMath';
import type { PriceItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useAppState } from '@/store/AppState';

interface DraftLine {
  key: string;
  priceItemId: string | null;
  name: string;
  unit: string;
  quantity: string;
  unitPrice: string;
}

export default function QuoteScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { refresh } = useAppState();
  const [hstEnabled, setHstEnabled] = useState(true);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [priceItems, setPriceItems] = useState<PriceItem[]>([]);
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const job = await getJob(db, id);
      const quote = await getQuoteForJob(db, id);
      setPriceItems(await listPriceItems(db));
      setHstEnabled(quote?.hstEnabled ?? job?.hstEnabled ?? true);
      setNotes(quote?.notes ?? '');
      if (quote) {
        const saved = await listQuoteLines(db, quote.id);
        setLines(
          saved.map((line) => ({
            key: line.id,
            priceItemId: line.priceItemId,
            name: line.name,
            unit: line.unit,
            quantity: String(line.quantity),
            unitPrice: (line.unitPriceCents / 100).toFixed(2),
          })),
        );
      }
    })();
  }, [db, id]);

  const parsed = useMemo(
    () =>
      lines.map((line) => ({
        quantity: parseQuantityInput(line.quantity) ?? 0,
        unitPriceCents: parseMoneyInput(line.unitPrice) ?? 0,
      })),
    [lines],
  );
  const totals = quoteTotals(parsed, hstEnabled);

  function addCustom() {
    setLines((current) => [
      ...current,
      { key: `custom-${Date.now()}`, priceItemId: null, name: '', unit: 'each', quantity: '1', unitPrice: '0.00' },
    ]);
  }

  function addFromPriceItem(item: PriceItem) {
    setLines((current) => [
      ...current,
      {
        key: `${item.id}-${Date.now()}`,
        priceItemId: item.id,
        name: item.name,
        unit: item.unit,
        quantity: '1',
        unitPrice: (item.defaultRateCents / 100).toFixed(2),
      },
    ]);
    setShowPicker(false);
  }

  async function save() {
    if (!id) return;
    const prepared = lines
      .filter((line) => line.name.trim())
      .map((line, index) => ({
        priceItemId: line.priceItemId,
        name: line.name.trim(),
        unit: line.unit.trim() || 'each',
        quantity: parseQuantityInput(line.quantity) ?? 0,
        unitPriceCents: parseMoneyInput(line.unitPrice) ?? 0,
        sortOrder: index,
      }));
    await saveQuote(db, id, hstEnabled, notes, prepared);
    refresh();
    router.back();
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
        <Subtitle>Add saved price items or custom lines. Totals update as you type.</Subtitle>
        {lines.map((line, index) => (
          <Card key={line.key}>
            <Field
              label="Item"
              value={line.name}
              onChangeText={(value) =>
                setLines((current) => current.map((row, i) => (i === index ? { ...row, name: value } : row)))
              }
            />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Qty"
                  value={line.quantity}
                  keyboardType="decimal-pad"
                  onChangeText={(value) =>
                    setLines((current) => current.map((row, i) => (i === index ? { ...row, quantity: value } : row)))
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Unit"
                  value={line.unit}
                  onChangeText={(value) =>
                    setLines((current) => current.map((row, i) => (i === index ? { ...row, unit: value } : row)))
                  }
                />
              </View>
            </View>
            <Field
              label="Unit price (C$)"
              value={line.unitPrice}
              keyboardType="decimal-pad"
              onChangeText={(value) =>
                setLines((current) => current.map((row, i) => (i === index ? { ...row, unitPrice: value } : row)))
              }
            />
            <Text style={{ color: theme.text, fontWeight: '800' }}>
              Line total {formatCad(lineTotalCents(parsed[index]?.quantity ?? 0, parsed[index]?.unitPriceCents ?? 0))}
            </Text>
            <SecondaryButton
              label="Remove line"
              onPress={() => setLines((current) => current.filter((_, i) => i !== index))}
            />
          </Card>
        ))}
        <SecondaryButton label="Add from price list" onPress={() => setShowPicker((value) => !value)} />
        {showPicker
          ? priceItems.map((item) => (
              <Pressable key={item.id} onPress={() => addFromPriceItem(item)}>
                <Card>
                  <Text style={{ color: theme.text, fontWeight: '800' }}>{item.name}</Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {item.category} · {formatCad(item.defaultRateCents)} / {item.unit}
                  </Text>
                </Card>
              </Pressable>
            ))
          : null}
        <SecondaryButton label="Add custom line" onPress={addCustom} />
        <Field label="Quote notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80 }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }}>Apply Ontario HST (13%)</Text>
          <Switch value={hstEnabled} onValueChange={setHstEnabled} />
        </View>
        <Card>
          <Text style={{ color: theme.text }}>Subtotal {formatCad(totals.subtotalCents)}</Text>
          <Text style={{ color: theme.text }}>HST {formatCad(totals.hstCents)}</Text>
          <Text style={{ color: theme.text, fontSize: 24, fontWeight: '800' }}>Total {formatCad(totals.totalCents)}</Text>
        </Card>
        <PrimaryButton label="Save quote" onPress={save} />
      </ScrollView>
    </Screen>
  );
}
