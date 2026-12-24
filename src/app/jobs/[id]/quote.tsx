import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { ExportSheet } from '@/components/ExportSheet';
import { Card, Field, PrimaryButton, Screen, SecondaryButton, Subtitle, Tappable, ToggleRow } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import {
  getJob,
  getQuoteForJob,
  getSettings,
  listChangeOrders,
  listJobPhotos,
  listPriceItems,
  listQuoteLines,
  saveQuote,
} from '@/db/repository';
import { formatCad, lineTotalCents, parseMoneyInput, parseQuantityInput } from '@/domain/money';
import { quoteTotals } from '@/domain/quoteMath';
import type { AppSettings, ChangeOrder, Job, JobPhoto, PriceItem, Quote } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { quoteExportActions } from '@/services/exportActions';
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
  const [job, setJob] = useState<Job | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [photos, setPhotos] = useState<JobPhoto[]>([]);
  const [orders, setOrders] = useState<ChangeOrder[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [hstEnabled, setHstEnabled] = useState(true);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [priceItems, setPriceItems] = useState<PriceItem[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!id) return;
    (async () => {
      const nextJob = await getJob(db, id);
      const nextQuote = await getQuoteForJob(db, id);
      setJob(nextJob);
      setQuote(nextQuote);
      setPhotos(await listJobPhotos(db, id));
      setOrders(await listChangeOrders(db, id));
      setSettings(await getSettings(db));
      setPriceItems(await listPriceItems(db));
      setHstEnabled(nextQuote?.hstEnabled ?? nextJob?.hstEnabled ?? true);
      setNotes(nextQuote?.notes ?? '');
      if (nextQuote) {
        const saved = await listQuoteLines(db, nextQuote.id);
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
  const visibleItems = priceItems.filter((item) => {
    const needle = pickerQuery.trim().toLowerCase();
    if (!needle) return true;
    return item.name.toLowerCase().includes(needle) || item.category.toLowerCase().includes(needle);
  });

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function bumpQuantity(index: number, delta: number) {
    const current = parseQuantityInput(lines[index]?.quantity ?? '0') ?? 0;
    updateLine(index, { quantity: String(Math.max(0, Number((current + delta).toFixed(2)))) });
  }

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
    setPickerQuery('');
  }

  async function persistQuote() {
    if (!id) return null;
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
    const saved = await saveQuote(db, id, hstEnabled, notes, prepared);
    setQuote(saved.quote);
    refresh();
    return saved;
  }

  async function save() {
    const saved = await persistQuote();
    if (saved) {
      setStatus('Quote saved on this phone.');
    }
  }

  async function openExport() {
    const saved = await persistQuote();
    if (!saved || !job || !settings) {
      setStatus('Save at least one named line before exporting.');
      return;
    }
    setShowExport(true);
  }

  const exportInput =
    job && quote && settings
      ? {
          job,
          quote: { ...quote, hstEnabled, notes },
          lines: lines
            .filter((line) => line.name.trim())
            .map((line, index) => ({
              id: line.key,
              quoteId: quote.id,
              priceItemId: line.priceItemId,
              name: line.name.trim(),
              unit: line.unit.trim() || 'each',
              quantity: parseQuantityInput(line.quantity) ?? 0,
              unitPriceCents: parseMoneyInput(line.unitPrice) ?? 0,
              sortOrder: index,
            })),
          photos,
          settings,
          changeOrders: orders,
        }
      : null;

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <View style={{ flex: 1, minHeight: 0, gap: Spacing.md, overflow: 'hidden' }}>
        <ScrollView
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: Spacing.lg }}
          keyboardShouldPersistTaps="handled">
          <Subtitle>Add saved rates or a custom line. Totals update as you type, including optional 13% HST.</Subtitle>
          <PrimaryButton label="Add from price list" onPress={() => setShowPicker(true)} />
          <SecondaryButton label="Add custom line" onPress={addCustom} />
          {lines.length === 0 ? (
            <Card>
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 18 }}>No lines yet</Text>
              <Subtitle>Start with a saved price item, or add a custom line for this job.</Subtitle>
            </Card>
          ) : null}
          {lines.map((line, index) => (
            <Card key={line.key}>
              <Field label="Item" value={line.name} onChangeText={(value) => updateLine(index, { name: value })} />
              <View style={styles.qtyRow}>
                <Tappable
                  accessibilityRole="button"
                  onPress={() => bumpQuantity(index, -1)}
                  style={[styles.stepper, { borderColor: theme.border, backgroundColor: theme.surfaceMuted }]}>
                  <Text style={[styles.stepperLabel, { color: theme.text }]}>−</Text>
                </Tappable>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Qty"
                    value={line.quantity}
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateLine(index, { quantity: value })}
                  />
                </View>
                <Tappable
                  accessibilityRole="button"
                  onPress={() => bumpQuantity(index, 1)}
                  style={[styles.stepper, { borderColor: theme.border, backgroundColor: theme.surfaceMuted }]}>
                  <Text style={[styles.stepperLabel, { color: theme.text }]}>+</Text>
                </Tappable>
              </View>
              <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Field label="Unit" value={line.unit} onChangeText={(value) => updateLine(index, { unit: value })} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Unit price (C$)"
                    value={line.unitPrice}
                    keyboardType="decimal-pad"
                    onChangeText={(value) => updateLine(index, { unitPrice: value })}
                  />
                </View>
              </View>
              <Text style={{ color: theme.quote, fontWeight: '800', fontSize: 16 }}>
                Line total {formatCad(lineTotalCents(parsed[index]?.quantity ?? 0, parsed[index]?.unitPriceCents ?? 0))}
              </Text>
              <SecondaryButton
                label="Remove line"
                onPress={() => setLines((current) => current.filter((_, i) => i !== index))}
              />
            </Card>
          ))}
          <Field label="Quote notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80 }} />
          <ToggleRow
            label="Apply Ontario HST (13%)"
            hint="HST is calculated on the quote subtotal."
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
        </ScrollView>
        <View style={[styles.footer, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>
            Subtotal {formatCad(totals.subtotalCents)} · HST {formatCad(totals.hstCents)}
          </Text>
          <Text style={{ color: theme.ink, fontSize: 26, fontWeight: '800' }}>{formatCad(totals.totalCents)}</Text>
          {status ? <Text style={{ color: theme.ink, fontWeight: '800' }}>{status}</Text> : null}
          <PrimaryButton label="Save quote" onPress={save} />
          <SecondaryButton label="Save & Export" onPress={openExport} />
        </View>
        <BottomSheet visible={showPicker} title="Price list" onClose={() => setShowPicker(false)}>
          <Field
            label="Search price list"
            value={pickerQuery}
            onChangeText={setPickerQuery}
            placeholder="Labour, pot light, sod…"
          />
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: Spacing.sm, paddingBottom: Spacing.md }}>
            {visibleItems.map((item) => (
              <Tappable key={item.id} onPress={() => addFromPriceItem(item)}>
                <Card>
                  <Text style={{ color: theme.text, fontWeight: '800' }}>{item.name}</Text>
                  <Text style={{ color: theme.textSecondary }}>
                    {item.category} · {formatCad(item.defaultRateCents)} / {item.unit}
                  </Text>
                </Card>
              </Tappable>
            ))}
          </ScrollView>
        </BottomSheet>
        {exportInput ? (
          <ExportSheet
            visible={showExport}
            title="Save & Export quote"
            onClose={() => setShowExport(false)}
            actions={quoteExportActions(exportInput)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  qtyRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  stepper: {
    width: 52,
    height: 52,
    borderWidth: 1,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperLabel: { fontSize: 28, fontWeight: '700', lineHeight: 30 },
  footer: {
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    flexShrink: 0,
  },
});
