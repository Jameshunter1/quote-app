import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import * as Clipboard from 'expo-clipboard';

import { BottomSheet } from '@/components/BottomSheet';
import { ExportSheet } from '@/components/ExportSheet';
import { Icon } from '@/components/Icon';
import {
  Card,
  EmptyState,
  Field,
  FormKeyboard,
  HeroCard,
  LoadingState,
  MissingState,
  Money,
  Pill,
  SearchField,
  PrimaryButton,
  Screen,
  SecondaryButton,
  Subtitle,
  Surface,
  Tappable,
  Title,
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
import { comparePriceItems } from '@/data/seedPriceItems';
import { formatCad, formatMoneyInput, lineTotalCents, parseMoneyInput, parseQuantityInput } from '@/domain/money';
import { confirmAction, notice } from '@/services/notice';
import { quoteTotals } from '@/domain/quoteMath';
import { isQuoteLocked, QuoteLockedError } from '@/domain/quoteSign';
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
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const nextJob = await getJob(db, id);
        const nextQuote = await getQuoteForJob(db, id);
        setJob(nextJob);
        setQuote(nextQuote);
        setPhotos(await listJobPhotos(db, id));
        setOrders(await listChangeOrders(db, id));
        setSettings(await getSettings(db));
        setPriceItems([...(await listPriceItems(db))].sort(comparePriceItems));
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
        setLoadError('');
      } catch {
        setLoadError('Could not load this quote on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [db, id, reloadKey]);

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
    try {
      const saved = await saveQuote(db, id, hstEnabled, notes, prepared);
      setQuote(saved.quote);
      refresh();
      return saved;
    } catch (error) {
      notice('Quote locked', error instanceof QuoteLockedError ? error.message : 'Could not save this quote.');
      return null;
    }
  }

  async function save() {
    const saved = await persistQuote();
    if (saved) {
      refresh();
      notice('Quote saved', 'Line items and totals are stored on this device.');
    }
  }

  async function openExport() {
    const saved = await persistQuote();
    if (!saved || !job || !settings) {
      notice('Add a line first', 'Save at least one named line before exporting.');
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

  if (!id) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <LoadingState label="Loading quote…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Quote could not load"
          body={loadError}
          actionLabel="Back to job"
          onPress={() => router.replace(`/jobs/${id}`)}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!job) {
    return (
      <Screen>
        <MissingState
          title="Job not found"
          body="This job is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (quote && isQuoteLocked(quote) && job) {
    const lockedTotals = quoteTotals(
      lines.map((line) => ({
        quantity: parseQuantityInput(line.quantity) ?? 0,
        unitPriceCents: parseMoneyInput(line.unitPrice) ?? 0,
      })),
      quote.hstEnabled,
    );
    return (
      <Screen>
        <View style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
          <ScrollView
            style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
            contentContainerStyle={{ gap: Spacing.md, paddingBottom: 40 }}>
            <Pill label="Signed and locked" icon="lock-closed" tone="success" />
            <Subtitle>This proof record cannot be edited. Save or share the PDF if the customer wants a copy.</Subtitle>
            <HeroCard tone="proof">
              <Text style={{ color: theme.heroAccent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
                VERIFIED PROOF
              </Text>
              <Text style={{ color: theme.heroText, fontSize: 22, fontWeight: '800' }}>{job.clientName}</Text>
              <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>{job.siteAddress || 'No site address'}</Text>
              <Money style={{ color: theme.heroText, fontWeight: '800', fontSize: 28 }}>
                {formatCad(lockedTotals.totalCents)}
              </Money>
              <Text style={{ color: theme.heroMuted }}>Signed by {quote.customerName}</Text>
              <Text style={{ color: theme.heroMuted }}>{quote.signedAtLocal}</Text>
            </HeroCard>
            {quote.signatureSvg ? (
              <Card>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Customer signature</Text>
                <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.cardFrom, padding: 8 }}>
                  <SvgXml xml={quote.signatureSvg} width="100%" height={112} />
                </View>
              </Card>
            ) : null}
            {lines.map((line) => (
              <Surface key={line.key} style={styles.lineCard}>
                <View style={styles.lineHeader}>
                  <Text style={{ color: theme.text, fontWeight: '800', flex: 1 }}>{line.name}</Text>
                  <Money style={[styles.lineTotal, { color: theme.ink }]}>
                    {formatCad(lineTotalCents(parseQuantityInput(line.quantity) ?? 0, parseMoneyInput(line.unitPrice) ?? 0))}
                  </Money>
                </View>
                <Text style={{ color: theme.textSecondary }}>
                  {line.quantity} {line.unit} · {formatCad(parseMoneyInput(line.unitPrice) ?? 0)}
                </Text>
              </Surface>
            ))}
            <Card>
              <View style={styles.proofRow}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Subtotal</Text>
                <Money style={{ color: theme.text, fontWeight: '800' }}>{formatCad(lockedTotals.subtotalCents)}</Money>
              </View>
              <View style={styles.proofRow}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>{quote.hstEnabled ? '13% HST' : 'HST'}</Text>
                <Money style={{ color: theme.text, fontWeight: '800' }}>
                  {quote.hstEnabled ? formatCad(lockedTotals.hstCents) : 'Not applied'}
                </Money>
              </View>
              <View style={styles.proofRow}>
                <Text style={{ color: theme.text, fontWeight: '800' }}>Total</Text>
                <Money style={{ color: theme.ink, fontWeight: '800', fontSize: 18 }}>{formatCad(lockedTotals.totalCents)}</Money>
              </View>
              {notes ? <Text style={{ color: theme.text }}>{notes}</Text> : null}
              <View style={styles.proofRow}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Customer</Text>
                <Text style={{ color: theme.text, fontWeight: '800' }}>{quote.customerName}</Text>
              </View>
              <View style={styles.proofRow}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Signed</Text>
                <Text style={{ color: theme.text, fontWeight: '700', flex: 1, textAlign: 'right' }}>{quote.signedAtLocal}</Text>
              </View>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Proof hash</Text>
              <Text style={{ color: theme.text, fontSize: 12 }}>{quote.contentHash}</Text>
              <SecondaryButton
                label="Copy proof hash"
                icon="copy-outline"
                onPress={async () => {
                  if (!quote.contentHash) return;
                  await Clipboard.setStringAsync(quote.contentHash);
                  notice('Proof hash copied');
                }}
              />
            </Card>
          </ScrollView>
          <View style={{ gap: Spacing.sm, paddingTop: Spacing.sm, paddingBottom: Spacing.md, flexShrink: 0 }}>
            <PrimaryButton label="Save & Export" icon="share-outline" onPress={() => setShowExport(true)} />
            <SecondaryButton label="Back to job" icon="arrow-back" onPress={() => router.replace(`/jobs/${job.id}`)} />
          </View>
        </View>
        {exportInput ? (
          <ExportSheet
            visible={showExport}
            title="Save & Export quote"
            onClose={() => setShowExport(false)}
            actions={quoteExportActions(exportInput)}
          />
        ) : null}
      </Screen>
    );
  }

  return (
    <Screen>
      <FormKeyboard withHeader>
        <ScrollView
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
          contentContainerStyle={{ gap: Spacing.md, paddingBottom: 72 }}
          keyboardShouldPersistTaps="handled">
          {job ? <Title>{job.clientName}</Title> : null}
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
            <Surface key={line.key} style={styles.lineCard}>
              <TextInput
                value={line.name}
                onChangeText={(value) => updateLine(index, { name: value })}
                placeholder="Item name"
                placeholderTextColor={theme.placeholder}
                accessibilityLabel="Item name"
                multiline
                style={[styles.nameInput, { color: theme.text, borderColor: theme.borderStrong }]}
              />
              <View style={styles.lineHeader}>
                <Money style={[styles.lineTotal, { color: theme.ink }]}>
                  {formatCad(lineTotalCents(parsed[index]?.quantity ?? 0, parsed[index]?.unitPriceCents ?? 0))}
                </Money>
                <View style={{ flex: 1 }} />
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel="Duplicate line"
                  onPress={() => duplicateLine(index)}
                  style={[styles.iconButton, { borderColor: theme.borderStrong }]}>
                  <Icon name="copy-outline" size={16} color={theme.text} />
                </Tappable>
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel="Remove line"
                  onPress={async () => {
                    if (line.name.trim()) {
                      const confirmed = await confirmAction(
                        'Remove this line?',
                        `${line.name.trim()} will be removed from the quote.`,
                        'Remove',
                      );
                      if (!confirmed) return;
                    }
                    setLines((current) => current.filter((_, i) => i !== index));
                  }}
                  style={[styles.iconButton, { borderColor: theme.borderStrong }]}>
                  <Icon name="trash-outline" size={16} color={theme.accentDeep} />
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
                      style={[styles.stepper, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                      <Icon name="remove" size={16} color={theme.text} />
                    </Tappable>
                    <TextInput
                      value={line.quantity}
                      keyboardType="decimal-pad"
                      onChangeText={(value) => updateLine(index, { quantity: value })}
                      accessibilityLabel="Quantity"
                      style={[
                        styles.qtyInput,
                        tabularNums,
                        { color: theme.text, borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted },
                      ]}
                    />
                    <Tappable
                      accessibilityRole="button"
                      accessibilityLabel="Increase quantity"
                      onPress={() => bumpQuantity(index, 1)}
                      style={[styles.stepper, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                      <Icon name="add" size={16} color={theme.text} />
                    </Tappable>
                  </View>
                </View>
                <View style={styles.miniField}>
                  <Text style={[styles.controlLabel, { color: theme.textSecondary }]}>Unit</Text>
                  <TextInput
                    value={line.unit}
                    onChangeText={(value) => updateLine(index, { unit: value })}
                    accessibilityLabel="Unit"
                    style={[styles.miniInput, { color: theme.text, borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}
                  />
                </View>
                <View style={styles.miniField}>
                  <Text style={[styles.controlLabel, { color: theme.textSecondary }]}>Unit price</Text>
                  <View style={[styles.priceWrap, { borderColor: theme.borderStrong, backgroundColor: theme.surfaceMuted }]}>
                    <Text style={[styles.currency, { color: theme.textSecondary }]}>C$</Text>
                    <TextInput
                      value={line.unitPrice}
                      keyboardType="decimal-pad"
                      onChangeText={(value) => updateLine(index, { unitPrice: value })}
                      onBlur={() => updateLine(index, { unitPrice: formatMoneyInput(line.unitPrice) })}
                      accessibilityLabel="Unit price"
                      style={[styles.priceInput, tabularNums, { color: theme.text }]}
                    />
                  </View>
                </View>
              </View>
            </Surface>
          ))}
          <Card>
            <Field
              label="Quote notes"
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Optional notes for the customer"
              style={{ minHeight: 64, textAlignVertical: 'top' }}
            />
          </Card>
        </ScrollView>
        <View style={styles.dock}>
        <Surface style={styles.footer}>
          <ToggleRow
            compact
            label="Apply Ontario HST (13%)"
            value={hstEnabled}
            onValueChange={setHstEnabled}
          />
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
          <PrimaryButton
            label="Get customer signature"
            icon="create-outline"
            disabled={!lines.some((line) => line.name.trim())}
            onPress={async () => {
              if (!lines.some((line) => line.name.trim())) {
                notice('Add a line first', 'Save at least one named line before asking for a signature.');
                return;
              }
              const saved = await persistQuote();
              if (saved && id) {
                router.push(`/jobs/${id}/sign-quote`);
              }
            }}
          />
          <View style={styles.footerActions}>
            <View style={{ flex: 1 }}>
              <SecondaryButton label="Save" icon="checkmark" onPress={save} />
            </View>
            <View style={{ flex: 1 }}>
              <SecondaryButton
                label="Export"
                icon="share-outline"
                disabled={!lines.some((line) => line.name.trim())}
                onPress={openExport}
              />
            </View>
          </View>
        </Surface>
        </View>
        <BottomSheet visible={showPicker} title="Price list" onClose={() => setShowPicker(false)}>
          <SearchField value={pickerQuery} onChangeText={setPickerQuery} placeholder="Search labour, pot light, sod…" />
          <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ gap: Spacing.sm, paddingBottom: Spacing.xl }}>
            {visibleItems.map((item) => (
              <Tappable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Add ${item.name}`}
                onPress={() => addFromPriceItem(item)}>
                <Surface style={styles.priceRow}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: theme.text, fontWeight: '800' }}>{item.name}</Text>
                    <Text style={{ color: theme.textSecondary }}>{item.category}</Text>
                  </View>
                  <Money style={{ color: theme.ink, fontWeight: '800' }}>
                    {formatCad(item.defaultRateCents)}
                  </Money>
                </Surface>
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
      </FormKeyboard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  addRow: { flexDirection: 'row', gap: Spacing.sm },
  lineCard: {
    padding: Spacing.md,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  lineHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, width: '100%' },
  nameInput: {
    width: '100%',
    minHeight: 48,
    borderBottomWidth: 1,
    fontSize: 16,
    fontWeight: '700',
    paddingVertical: 6,
    textAlignVertical: 'top',
  },
  lineTotal: { fontSize: 16, fontWeight: '800', flexShrink: 0 },
  iconButton: {
    width: 48,
    height: 48,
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
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    width: 48,
    height: 48,
    borderWidth: 1,
    borderRadius: Radius.control,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  miniField: { flexGrow: 1, flexBasis: 96, minWidth: 0, maxWidth: '100%', gap: 6 },
  miniInput: {
    height: 48,
    width: '100%',
    minWidth: 0,
    borderWidth: 1,
    borderRadius: Radius.control,
    paddingHorizontal: Spacing.sm,
    fontSize: 15,
  },
  priceWrap: {
    height: 48,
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  footer: {
    gap: 8,
    padding: Spacing.sm,
    flexShrink: 0,
  },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  breakdownCol: { flex: 1, gap: 4 },
  grandCol: { alignItems: 'flex-end', gap: 2 },
  breakdown: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  footerActions: { flexDirection: 'row', gap: Spacing.sm },
  proofRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: Spacing.md },
  priceRow: {
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
