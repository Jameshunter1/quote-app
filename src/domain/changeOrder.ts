import type { ChangeOrder, ChangeOrderPhoto, SignatureCapture } from './types';

export class ChangeOrderLockedError extends Error {
  constructor(message = 'This change order is signed and locked.') {
    super(message);
    this.name = 'ChangeOrderLockedError';
  }
}

export function isChangeOrderLocked(order: Pick<ChangeOrder, 'status' | 'locked'>): boolean {
  return order.locked || order.status === 'signed';
}

export function assertChangeOrderMutable(order: Pick<ChangeOrder, 'status' | 'locked'>): void {
  if (isChangeOrderLocked(order)) {
    throw new ChangeOrderLockedError();
  }
}

export function canonicalChangeOrderPayload(
  order: Pick<
    ChangeOrder,
    | 'id'
    | 'jobId'
    | 'title'
    | 'description'
    | 'priceDeltaCents'
    | 'customerName'
    | 'signatureSvg'
    | 'signedAtUtc'
    | 'signedAtLocal'
  >,
  photos: Pick<ChangeOrderPhoto, 'id' | 'localUri'>[],
): string {
  const photoIds = photos.map((photo) => photo.id).sort();
  return JSON.stringify({
    id: order.id,
    jobId: order.jobId,
    title: order.title,
    description: order.description,
    priceDeltaCents: order.priceDeltaCents,
    customerName: order.customerName,
    signatureSvg: order.signatureSvg,
    signedAtUtc: order.signedAtUtc,
    signedAtLocal: order.signedAtLocal,
    photoIds,
  });
}

export function applyChangeOrderPatch(
  order: ChangeOrder,
  patch: Partial<Pick<ChangeOrder, 'title' | 'description' | 'priceDeltaCents'>>,
  updatedAt: string,
): ChangeOrder {
  assertChangeOrderMutable(order);
  return {
    ...order,
    title: patch.title ?? order.title,
    description: patch.description ?? order.description,
    priceDeltaCents: patch.priceDeltaCents ?? order.priceDeltaCents,
    updatedAt,
  };
}

export function signChangeOrder(
  order: ChangeOrder,
  photos: Pick<ChangeOrderPhoto, 'id' | 'localUri'>[],
  signature: SignatureCapture,
  contentHash: string,
): ChangeOrder {
  assertChangeOrderMutable(order);
  const name = signature.customerName.trim();
  if (!name) {
    throw new Error('Customer name is required to sign a change order.');
  }
  if (!signature.signatureSvg.trim()) {
    throw new Error('A drawn signature is required.');
  }
  return {
    ...order,
    status: 'signed',
    locked: true,
    customerName: name,
    signatureSvg: signature.signatureSvg,
    signedAtUtc: signature.signedAtUtc,
    signedAtLocal: signature.signedAtLocal,
    contentHash,
    updatedAt: signature.signedAtUtc,
  };
}

export function verifySignedChangeOrder(
  order: ChangeOrder,
  photos: Pick<ChangeOrderPhoto, 'id' | 'localUri'>[],
  hashFn: (payload: string) => string,
): boolean {
  if (!isChangeOrderLocked(order) || !order.contentHash) {
    return false;
  }
  return hashFn(canonicalChangeOrderPayload(order, photos)) === order.contentHash;
}
