import crypto from 'node:crypto';
import { get, list, put } from '@vercel/blob';

/**
 * Persist private telemetry, lead, or payment payloads when Vercel Blob is configured,
 * while guaranteeing an always-on structured runtime log for external leads and payments
 * so zero critical records are ever silently lost if Blob is unattached or temporarily errors.
 */
export async function savePrivateRecord(
  prefix: string,
  payload: Record<string, unknown>,
  deterministicKey?: string,
) {
  const safePrefix = prefix.replace(/\/+$/, '');
  const id = crypto.randomUUID();
  const safeKey = deterministicKey
    ? deterministicKey.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140)
    : '';
  const finalId = safeKey || id;
  const createdAt = new Date().toISOString();

  let stored = false;
  let reason: string | undefined;
  let pathname: string | undefined;

  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    reason = 'no_blob_token';
  } else {
    const timestamp = createdAt.replace(/[:.]/g, '-');
    pathname = safeKey ? `${safePrefix}/${safeKey}.json` : `${safePrefix}/${timestamp}-${id}.json`;
    try {
      await put(
        pathname,
        JSON.stringify({ id: finalId, createdAt, ...payload }, null, 2),
        {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          allowOverwrite: Boolean(safeKey),
        },
      );
      stored = true;
    } catch (err) {
      reason = err instanceof Error ? err.message : 'blob_put_failed';
    }
  }

  const isCriticalPrefix =
    safePrefix.startsWith('roledrill-leads/external') || safePrefix.startsWith('roledrill-payments');
  if (isCriticalPrefix || (!stored && !Boolean(payload.internal))) {
    console.info(
      JSON.stringify({
        tag: 'ROLEDRILL_RECORD',
        id: finalId,
        prefix: safePrefix,
        stored,
        reason: reason ?? null,
        createdAt,
        payload,
      }),
    );
  }

  return stored
    ? { stored: true, pathname, id: finalId, prefix: safePrefix }
    : { stored: false, reason: reason ?? 'no_blob_token', id: finalId, prefix: safePrefix };
}

export interface StoredRecordEntry {
  pathname: string;
  uploadedAt: string;
  size: number;
  data: Record<string, unknown> | null;
}

export async function listPrivateRecords(prefix: string, maxRecords = 200): Promise<{
  configured: boolean;
  totalCount: number;
  records: StoredRecordEntry[];
}> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return { configured: false, totalCount: 0, records: [] };
  }

  const normalizedPrefix = `${prefix.replace(/\/+$/, '')}/`;
  const allBlobs: Array<{ pathname: string; uploadedAt: Date; size: number }> = [];
  let cursor: string | undefined;
  let pages = 0;

  do {
    const page = await list({
      prefix: normalizedPrefix,
      cursor,
      limit: 1000,
    });
    for (const blob of page.blobs) {
      allBlobs.push({
        pathname: blob.pathname,
        uploadedAt: blob.uploadedAt,
        size: blob.size,
      });
    }
    cursor = page.hasMore ? page.cursor : undefined;
    pages += 1;
  } while (cursor && pages < 5);

  allBlobs.sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime());
  const selected = allBlobs.slice(0, Math.max(0, maxRecords));

  const records = await Promise.all(
    selected.map(async (blob): Promise<StoredRecordEntry> => {
      let data: Record<string, unknown> | null = null;
      try {
        const res = await get(blob.pathname, { access: 'private', useCache: false });
        if (res && res.statusCode === 200 && res.stream) {
          const raw = await new Response(res.stream).text();
          data = JSON.parse(raw) as Record<string, unknown>;
        }
      } catch {
        data = null;
      }
      return {
        pathname: blob.pathname,
        uploadedAt: blob.uploadedAt.toISOString(),
        size: blob.size,
        data,
      };
    }),
  );

  return {
    configured: true,
    totalCount: allBlobs.length,
    records,
  };
}
