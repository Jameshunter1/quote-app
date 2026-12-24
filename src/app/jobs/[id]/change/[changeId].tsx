import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { ExportSheet } from '@/components/ExportSheet';
import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, Field, FormKeyboard, HeroCard, LoadingState, MissingState, Money, Pill, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
import {
  addChangeOrderPhoto,
  getChangeOrder,
  getJob,
  getQuoteForJob,
  getSettings,
  listChangeOrderPhotos,
  listChangeOrders,
  listQuoteLines,
  updateChangeOrder,
} from '@/db/repository';
import { ChangeOrderLockedError } from '@/domain/changeOrder';
import { applyHst, formatCad, parseMoneyInput } from '@/domain/money';
import type { AppSettings, ChangeOrder, ChangeOrderPhoto, Job, Quote, QuoteLineItem } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { changeOrderExportActions } from '@/services/exportActions';
import { notice } from '@/services/notice';
import { useAppState } from '@/store/AppState';

export default function ChangeOrderDetailScreen() {
  const { id, changeId } = useLocalSearchParams<{ id: string; changeId: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision, refresh } = useAppState();
  const [order, setOrder] = useState<ChangeOrder | null>(null);
  const [photos, setPhotos] = useState<ChangeOrderPhoto[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [lines, setLines] = useState<QuoteLineItem[]>([]);
  const [orders, setOrders] = useState<ChangeOrder[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [delta, setDelta] = useState('');
  const [showExport, setShowExport] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!changeId || !id) return;
    (async () => {
      try {
        const next = await getChangeOrder(db, changeId);
        setOrder(next);
        setJob(await getJob(db, id));
        const nextQuote = await getQuoteForJob(db, id);
        setQuote(nextQuote);
        setLines(nextQuote ? await listQuoteLines(db, nextQuote.id) : []);
        setOrders(await listChangeOrders(db, id));
        setSettings(await getSettings(db));
        if (next) {
          setTitle(next.title);
          setDescription(next.description);
          setDelta((next.priceDeltaCents / 100).toFixed(2));
          setPhotos(await listChangeOrderPhotos(db, next.id));
        }
        setLoadError('');
      } catch {
        setLoadError('Could not load this change order on this device. Try again.');
      } finally {
        setLoaded(true);
      }
    })();
  }, [changeId, db, id, revision, reloadKey]);

  if (!id || !changeId) {
    return (
      <Screen>
        <MissingState
          title="Change order not found"
          body="This change order is no longer on this device."
          actionLabel="Back to jobs"
          onPress={() => router.replace('/')}
        />
      </Screen>
    );
  }

  if (!loaded) {
    return (
      <Screen>
        <LoadingState label="Loading change order…" />
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen>
        <MissingState
          title="Change order could not load"
          body={loadError}
          actionLabel="Back to job"
          onPress={() => router.replace(id ? `/jobs/${id}` : '/')}
          onRetry={() => {
            setLoaded(false);
            setLoadError('');
            setReloadKey((value) => value + 1);
          }}
        />
      </Screen>
    );
  }

  if (!order || !job || !id || order.jobId !== id) {
    return (
      <Screen>
        <MissingState
          title="Change order not found"
          body="This change order is no longer on this device."
          actionLabel="Back to job"
          onPress={() => router.replace(id ? `/jobs/${id}` : '/')}
        />
      </Screen>
    );
  }

  const locked = order.locked || order.status === 'signed';
  const hstEnabled = quote?.hstEnabled ?? job?.hstEnabled ?? true;
  const changeTotals = applyHst(order.priceDeltaCents, hstEnabled);

  async function save(announce = true) {
    if (!changeId) return false;
    const priceDeltaCents = parseMoneyInput(delta);
    if (priceDeltaCents === null) {
      notice('Price difference required');
      return false;
    }
    try {
      await updateChangeOrder(db, changeId, { title: title.trim(), description: description.trim(), priceDeltaCents });
      refresh();
      if (announce) {
        notice('Saved', 'Draft change order updated.');
      }
      return true;
    } catch (error) {
      notice('Locked', error instanceof ChangeOrderLockedError ? error.message : 'Could not save');
      return false;
    }
  }

  return (
    <Screen>
      <FormKeyboard withHeader>
      <ScrollView
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }}
        contentContainerStyle={{ gap: 16, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Pill
            label={locked ? 'Signed and locked' : 'Draft'}
            icon={locked ? 'lock-closed' : 'create-outline'}
            tone={locked ? 'locked' : 'warning'}
          />
        </View>
        <Subtitle>
          {locked
            ? 'This proof record cannot be edited. Save or share the PDF if the customer wants a copy.'
            : 'Review the draft, then hand this device to the customer for a signature.'}
        </Subtitle>
        {locked ? (
          <>
            <HeroCard tone="proof">
              <Text style={{ color: theme.heroAccent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 }}>
                VERIFIED PROOF
              </Text>
              <Text style={{ color: theme.heroText, fontSize: 22, fontWeight: '800' }}>{order.title}</Text>
              <Text style={{ color: theme.heroMuted, lineHeight: 22 }}>{order.description}</Text>
              <Money style={{ color: theme.heroText, fontWeight: '800', fontSize: 22 }}>
                {formatCad(changeTotals.totalCents)}
              </Money>
              <Text style={{ color: theme.heroMuted }}>
                {hstEnabled
                  ? `${formatCad(order.priceDeltaCents)} before HST · includes 13% HST`
                  : 'HST not applied'}
              </Text>
              <Text style={{ color: theme.heroMuted }}>Signed by {order.customerName}</Text>
              <Text style={{ color: theme.heroMuted }}>{order.signedAtLocal}</Text>
            </HeroCard>
            {order.signatureSvg ? (
              <Card>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Customer signature</Text>
                <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.cardFrom, padding: 8 }}>
                  <SvgXml xml={order.signatureSvg} width="100%" height={112} />
                </View>
              </Card>
            ) : null}
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Before HST</Text>
                <Money style={{ color: theme.text, fontWeight: '800' }}>{formatCad(order.priceDeltaCents)}</Money>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>{hstEnabled ? '13% HST' : 'HST'}</Text>
                <Money style={{ color: theme.text, fontWeight: '800' }}>
                  {hstEnabled ? formatCad(changeTotals.hstCents) : 'Not applied'}
                </Money>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: theme.text, fontWeight: '800' }}>Change total</Text>
                <Money style={{ color: theme.ink, fontWeight: '800' }}>{formatCad(changeTotals.totalCents)}</Money>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Customer</Text>
                <Text style={{ color: theme.text, fontWeight: '800' }}>{order.customerName}</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={{ color: theme.textSecondary, fontWeight: '700' }}>Signed</Text>
                <Text style={{ color: theme.text, fontWeight: '700', flex: 1, textAlign: 'right' }}>{order.signedAtLocal}</Text>
              </View>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Proof hash</Text>
              <Text style={{ color: theme.text, fontSize: 12 }}>{order.contentHash}</Text>
              <SecondaryButton
                label="Copy proof hash"
                icon="copy-outline"
                onPress={async () => {
                  if (!order.contentHash) return;
                  await Clipboard.setStringAsync(order.contentHash);
                  notice('Proof hash copied');
                }}
              />
            </Card>
          </>
        ) : (
          <>
            <Card>
              <Field
                label="What changed"
                value={title}
                onChangeText={setTitle}
                placeholder="Extra pot lights in the kitchen"
              />
              <Field
                label="Details for the customer"
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder="What the customer should see on the proof"
                style={{ minHeight: 96, textAlignVertical: 'top' }}
              />
              <Field
                label="Price difference before HST (C$)"
                hint="Use a minus sign for a credit."
                value={delta}
                onChangeText={setDelta}
                keyboardType="numbers-and-punctuation"
                placeholder="165 or -150"
              />
            </Card>
          </>
        )}
        <PhotoStrip
          uris={photos.map((photo) => photo.localUri)}
          locked={locked}
          onAdd={async (uri) => {
            try {
              await addChangeOrderPhoto(db, order.id, uri);
              refresh();
            } catch (error) {
              notice('Locked', error instanceof Error ? error.message : 'Cannot add photo');
            }
          }}
        />
      </ScrollView>
      {locked ? (
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <PrimaryButton label="Save & Export" icon="share-outline" onPress={() => setShowExport(true)} />
          <SecondaryButton label="Back to job" icon="arrow-back" onPress={() => router.replace(`/jobs/${id}`)} />
        </View>
      ) : (
        <View style={{ gap: 8, paddingTop: 8, paddingBottom: 16, flexShrink: 0 }}>
          <PrimaryButton
            label="Save and get signature"
            icon="create-outline"
            onPress={async () => {
              if (await save(false)) {
                router.push(`/jobs/${id}/sign/${order.id}`);
              }
            }}
          />
          <SecondaryButton label="Save draft" icon="save-outline" onPress={() => save()} />
          <SecondaryButton label="Save & Export" icon="share-outline" onPress={() => setShowExport(true)} />
        </View>
      )}
      </FormKeyboard>
      {job && settings ? (
        <ExportSheet
          visible={showExport}
          title="Save & Export change order"
          onClose={() => setShowExport(false)}
          actions={changeOrderExportActions({
            job,
            quote,
            lines,
            order,
            photos,
            settings,
            changeOrders: orders,
          })}
        />
      ) : null}
    </Screen>
  );
}
