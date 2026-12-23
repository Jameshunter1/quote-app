import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { PhotoStrip } from '@/components/PhotoStrip';
import { Card, Field, Pill, PrimaryButton, Screen, SecondaryButton, Subtitle } from '@/components/ui';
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
import { formatCad, parseMoneyInput } from '@/domain/money';
import type { ChangeOrder, ChangeOrderPhoto } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { notice } from '@/services/notice';
import { buildChangeOrderHtml, sharePdf } from '@/services/pdf';
import { useAppState } from '@/store/AppState';

export default function ChangeOrderDetailScreen() {
  const { id, changeId } = useLocalSearchParams<{ id: string; changeId: string }>();
  const db = useSQLiteContext();
  const theme = useTheme();
  const { revision, refresh } = useAppState();
  const [order, setOrder] = useState<ChangeOrder | null>(null);
  const [photos, setPhotos] = useState<ChangeOrderPhoto[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [delta, setDelta] = useState('');

  useEffect(() => {
    if (!changeId) return;
    (async () => {
      const next = await getChangeOrder(db, changeId);
      setOrder(next);
      if (next) {
        setTitle(next.title);
        setDescription(next.description);
        setDelta((next.priceDeltaCents / 100).toFixed(2));
        setPhotos(await listChangeOrderPhotos(db, next.id));
      }
    })();
  }, [changeId, db, revision]);

  if (!order || !id) {
    return (
      <Screen>
        <Subtitle>Loading change order…</Subtitle>
      </Screen>
    );
  }

  const locked = order.locked || order.status === 'signed';

  async function save() {
    if (!changeId) return;
    const priceDeltaCents = parseMoneyInput(delta);
    if (priceDeltaCents === null) {
      notice('Price difference required');
      return;
    }
    try {
      await updateChangeOrder(db, changeId, { title: title.trim(), description: description.trim(), priceDeltaCents });
      refresh();
      notice('Saved', 'Draft change order updated.');
    } catch (error) {
      notice('Locked', error instanceof ChangeOrderLockedError ? error.message : 'Could not save');
    }
  }

  async function share() {
    const job = await getJob(db, id);
    if (!job || !order) return;
    const quote = await getQuoteForJob(db, id);
    const lines = quote ? await listQuoteLines(db, quote.id) : [];
    const settings = await getSettings(db);
    const changeOrders = await listChangeOrders(db, id);
    const html = await buildChangeOrderHtml({
      job,
      quote,
      lines,
      order,
      photos,
      settings,
      changeOrders,
    });
    await sharePdf(html, `${order.title}.pdf`);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
        <Pill label={locked ? 'Signed and locked' : 'Draft'} tone={locked ? 'success' : 'warning'} />
        <Subtitle>
          {locked
            ? 'This proof record cannot be edited. Share the PDF if the customer wants a copy.'
            : 'Review the draft, then hand the phone to the customer for a signature.'}
        </Subtitle>
        {locked ? (
          <Card>
            <Text style={{ color: theme.text, fontSize: 22, fontWeight: '800' }}>{order.title}</Text>
            <Text style={{ color: theme.text }}>{order.description}</Text>
            <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 20 }}>{formatCad(order.priceDeltaCents)} before HST</Text>
            <Text style={{ color: theme.textSecondary }}>If HST is on, 13% is added to this amount in the job running total.</Text>
            <Text style={{ color: theme.textSecondary }}>Customer: {order.customerName}</Text>
            <Text style={{ color: theme.textSecondary }}>{order.signedAtLocal}</Text>
            <Text style={{ color: theme.textSecondary }}>UTC {order.signedAtUtc}</Text>
            {order.signatureSvg ? <SvgXml xml={order.signatureSvg} width="100%" height={160} /> : null}
            <Text style={{ color: theme.textSecondary, fontSize: 12 }}>Hash {order.contentHash}</Text>
          </Card>
        ) : (
          <>
            <Field label="What changed" value={title} onChangeText={setTitle} />
            <Field
              label="Details for the customer"
              value={description}
              onChangeText={setDescription}
              multiline
              style={{ minHeight: 96 }}
            />
            <Field
              label="Price difference before HST (C$)"
              hint="Use a minus sign for a credit."
              value={delta}
              onChangeText={setDelta}
              keyboardType="numbers-and-punctuation"
            />
            <PrimaryButton label="Save draft" onPress={save} />
            <PrimaryButton label="Get customer signature" onPress={() => router.push(`/jobs/${id}/sign/${order.id}`)} />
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
        <SecondaryButton label="Share PDF record" onPress={share} />
      </ScrollView>
    </Screen>
  );
}
