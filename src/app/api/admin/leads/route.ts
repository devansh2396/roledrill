import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { listPrivateRecords } from '@/lib/blob-store';

export const runtime = 'nodejs';

function constantTimeEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Authenticated admin endpoint returning RoleDrill external leads, external drills,
 * and verified Paddle payments stored privately in Vercel Blob (INV-05).
 */
export async function GET(request: Request) {
  const expectedKey = process.env.ADMIN_API_KEY;
  if (!expectedKey) {
    return NextResponse.json({ error: 'Admin API key is not configured.' }, { status: 503 });
  }

  const authHeader = request.headers.get('authorization') || '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const providedKey = bearerToken || (request.headers.get('x-admin-key') || '').trim();

  if (!providedKey || !constantTimeEquals(providedKey, expectedKey)) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const [externalLeads, externalDrills, payments] = await Promise.all([
    listPrivateRecords('roledrill-leads/external', 100),
    listPrivateRecords('roledrill-drills/external', 100),
    listPrivateRecords('roledrill-payments', 100),
  ]);

  return NextResponse.json({
    ok: true,
    storageConfigured: externalLeads.configured,
    counts: {
      externalLeads: externalLeads.totalCount,
      externalDrills: externalDrills.totalCount,
      payments: payments.totalCount,
    },
    externalLeads: externalLeads.records,
    externalDrills: externalDrills.records,
    payments: payments.records,
  });
}
