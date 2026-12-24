import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { ExportSheet } from '@/components/ExportSheet';
import { Icon } from '@/components/Icon';
import {
  EmptyState,
  Field,
  Money,
  SearchField,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Subtitle,
  Tappable,
  ToggleRow,
} from '@/components/ui';
import { Radius, Spacing, tabularNums } from '@/constants/theme';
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
import { formatCad, formatMoneyInput, lineTotalCents, parseMoneyInput, parseQuantityInput } from '@/domain/money';
import { notice } from '@/services/notice';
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

  function duplicateLine(index: number) {
    const line = lines[index];
    if (!line) return;
    setLines((current) => [
      ...current.slice(0, index + 1),
      { ...line, key: `${line.key}-copy-${Date.now()}` },
      ...current.slice(index + 1),
    ]);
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
      notice('Quote saved', 'Totals are stored on this phone.');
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
      <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <ScrollView
          style={{ flex: 1, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: 220 }}
          keyboardShouldPersistTaps="handled">
          {job ? <Subtitle>{job.clientName}</Subtitle> : null}
          <Subtitle>Add saved rates or a custom line. Totals update as you type, including optional 13% HST.</Subtitle>
          <View style={styles.addRow}>
            <View style={{ flex: 1.2 }}>
              <PrimaryButton label="Price list" icon="list-outline" onPress={() => setShowPicker(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Custom line" icon="create-outline" onPress={addCustom} />
            </View>
          </View>
          {lines.length === 0 ? (
            <EmptyState
              icon="document-text-outline"
              title="No lines yet"
              body="Start with a saved price item, or add a custom line for this job."
            />
          ) : null}
          {lines.map((line, index) => (
            <View
              key={line.key}
              style={[
                styles.lineCard,
                {
                  backgroundColor: theme.backgroundElement,
                  borderColor: theme.border,
                  shadowColor: theme.shadow,
                },
              ]}>
              <View style={styles.lineHeader}>
                <TextInput
                  value={line.name}
                  onChangeText={(value) => updateLine(index, { name: value })}
                  placeholder="Item name"
                  placeholderTextColor={theme.textSecondary}
                  style={[styles.nameInput, { color: theme.text, borderColor: theme.border }]}
                />
                <Money style={[styles.lineTotal, { color: theme.ink }]}>
                  {formatCad(lineTotalCents(parsed[index]?.quantity ?? 0, parsed[index]?.unitPriceCents ?? 0))}
                </Money>
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel="Duplicate line"
                  onPress={() => duplicateLine(index)}
                  style={[styles.iconButton, { borderColor: theme.border }]}>
                  <Icon name="copy-outline" size={16} color={theme.text} />
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel="Remove line"
                  onPress={() => setLines((current) => current.filter((_, i) => i !== index))}
                  style={[styles.iconButton, { borderColor: theme.border }]}>
                  <Icon name="trash-outline" size={16} color={theme.danger} />
                </Tappable>
              </View>
              <View style={styles.controls}>
                <View style={styles.qtyBlock}>
                  <Text style={[styles.controlLabel, { color: theme.textSecondary }]}>Qty</Text>
                  <View style={styles.stepperRow}>
                    <Tappable
                      accessibilityRole="button"
                      accessibilityLabel="Decrease quantity"
                      onPress={() => bumpQuantity(index, -1)}
                      style={[styles.stepper, { borderColor: theme.border, backgroundColor: theme.surfaceMuted }]}>
                      <Icon name="remove" size={16} color={theme.text} />
                    </Tappable>
                    <TextInput
                      value={line.quantity}
                      keyboardType="decimal-pad"
                      onChangeText={(value) => updateLine(index, { quantity: value })}
                      style={[
                        styles.qtyInput,
                        tabularNums,
                        { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
                      ]}
                    />
                    <Tappable
                      accessibilityRole="button"
                      accessibilityLabel="Increase quantity"
                      onPress={() => bumpQuantity(index, 1)}
                      style={[styles.stepper, { borderColor: theme.border, backgroundColor: theme.surfaceMuted }]}>
                      <Icon name="add" size={16} color={theme.text} />
                    </Tappable>
                  </View>
                </View>
                <View style={styles.miniField}>
                  <Text style={[styles.controlLabel, { color: theme.textSecondary }]}>Unit</Text>
                  <TextInput
                    value={line.unit}
                    onChangeText={(value) => updateLine(index, { unit: value })}
                    style={[styles.miniInput, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                  />
                </View>
                <View style={styles.miniField}>
                  <Text style={[styles.controlLabel, { color: theme.textSecondary }]}>Unit price</Text>
                  <View style={[styles.priceWrap, { borderColor: theme.border, backgroundColor: theme.background }]}>
                    <Text style={[styles.currency, { color: theme.textSecondary }]}>C$</Text>
                    <TextInput
                      value={line.unitPrice}
                      keyboardType="decimal-pad"
                      onChangeText={(value) => updateLine(index, { unitPrice: value })}
                      onBlur={() => updateLine(index, { unitPrice: formatMoneyInput(line.unitPrice) })}
                      style={[styles.priceInput, tabularNums, { color: theme.text }]}
                    />
                  </View>
                </View>
              </View>
            </View>
          ))}
          <Field label="Quote notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 80 }} />
          <ToggleRow
            label="Apply Ontario HST (13%)"
            hint="HST is calculated on the quote subtotal."
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
        </ScrollView>
        <View style={[styles.dock, { backgroundColor: theme.background }]}>
        <View style={[styles.footer, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.totalRow}>
            <View style={styles.breakdownCol}>
              <View style={styles.breakdown}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Subtotal</Text>
                <Money style={{ color: theme.text, fontWeight: '700' }}>{formatCad(totals.subtotalCents)}</Money>
              </View>
              <View style={styles.breakdown}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>
                  {hstEnabled ? '13% HST' : 'HST off'}
                </Text>
                <Money style={{ color: theme.text, fontWeight: '700' }}>{formatCad(totals.hstCents)}</Money>
              </View>
            </View>
            <View style={styles.grandCol}>
              <Text style={{ color: theme.textSecondary, fontWeight: '700', fontSize: 12 }}>Grand total</Text>
              <Money style={{ color: theme.ink, fontSize: 22, fontWeight: '800' }}>{formatCad(totals.totalCents)}</Money>
            </View>
          </View>
          {status ? <Text style={{ color: theme.ink, fontWeight: '700' }}>{status}</Text> : null}
          <View style={styles.footerActions}>
            <View style={{ flex: 1 }}>
              <PrimaryButton label="Save" icon="checkmark" onPress={save} />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Export" icon="share-outline" onPress={openExport} />
            </View>
          </View>
        </View>
        </View>
        <BottomSheet visible={showPicker} title="Price list" onClose={() => setShowPicker(false)}>
          <SearchField value={pickerQuery} onChangeText={setPickerQuery} placeholder="Search labour, pot light, sod…" />
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: Spacing.sm, paddingBottom: Spacing.md }}>
            {visibleItems.map((item) => (
              <Tappable key={item.id} onPress={() => addFromPriceItem(item)}>
                <View
                  style={[
                    styles.priceRow,
                    { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                  ]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: theme.text, fontWeight: '800' }}>{item.name}</Text>
                    <Text style={{ color: theme.textSecondary }}>{item.category}</Text>
                  </View>
                  <Money style={{ color: theme.ink, fontWeight: '800' }}>
                    {formatCad(item.defaultRateCents)}
                  </Money>
                </View>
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
  addRow: { flexDirection: 'row', gap: Spacing.sm },
  lineCard: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.md,
    gap: Spacing.md,
    overflow: 'hidden',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  lineHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, width: '100%' },
  nameInput: {
    flex: 1,
    minWidth: 0,
    width: 0,
    minHeight: 40,
    borderBottomWidth: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 6,
  },
  lineTotal: { fontSize: 16, fontWeight: '800', flexShrink: 0 },
  iconButton: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderWidth: 1,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controls: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-end', flexWrap: 'wrap', width: '100%' },
  qtyBlock: { gap: 6, flexShrink: 0 },
  controlLabel: { fontSize: 12, fontWeight: '700', lineHeight: 16 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepper: {
    width: 32,
    height: 40,
    borderWidth: 1,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 40,
    height: 40,
    borderWidth: 1,
    borderRadius: Radius.control,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  miniField: { flexGrow: 1, flexBasis: 96, minWidth: 0, maxWidth: '100%', gap: 6 },
  miniInput: {
    height: 40,
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.sm,
    fontSize: 15,
  },
  priceWrap: {
    height: 40,
    width: '100%',
    minWidth: 0,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  currency: { fontSize: 13, fontWeight: '700', flexShrink: 0 },
  priceInput: { flex: 1, minWidth: 0, width: 0, fontSize: 15, fontWeight: '700', paddingVertical: 0 },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  footer: {
    gap: 8,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.md,
    flexShrink: 0,
  },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  breakdownCol: { flex: 1, gap: 4 },
  grandCol: { alignItems: 'flex-end', gap: 2 },
  breakdown: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  footerActions: { flexDirection: 'row', gap: Spacing.sm },
  priceRow: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
