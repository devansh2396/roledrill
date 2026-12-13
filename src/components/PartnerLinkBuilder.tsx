'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Mail } from 'lucide-react';
import { captureEvent } from '@/lib/posthog';
import { SITE_CONFIG } from '@/lib/site';

function sanitizeRefHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || 'alex-coach';
}

export function PartnerLinkBuilder() {
  const [rawHandle, setRawHandle] = useState('alex-coach');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handle = useMemo(() => sanitizeRefHandle(rawHandle), [rawHandle]);

  const links = useMemo(
    () => [
      {
        key: 'home',
        label: 'Main Live Bar-Raiser Home',
        url: `https://roledrill.vespori.com/?ref=${handle}`,
      },
      {
        key: 'l6',
        label: 'Free Amazon L6 Ownership Practice Round',
        url: `https://roledrill.vespori.com/mock/amazon-l6-ownership?ref=${handle}`,
      },
      {
        key: 'guide',
        label: '60/40 STAR "I" vs "We" Ownership Guide',
        url: `https://roledrill.vespori.com/guides/star-method-i-vs-we-ownership-senior-interviews?ref=${handle}`,
      },
    ],
    [handle],
  );

  async function handleCopy(key: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      captureEvent('roledrill_partner_link_copied', { handle, linkKey: key });
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0f172a]/85 p-6 space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="partner-handle-input" className="block text-xs font-bold uppercase tracking-wider text-cyan-400">
          Your Partner Handle (letters, numbers, - or _)
        </label>
        <input
          id="partner-handle-input"
          type="text"
          value={rawHandle}
          onChange={(e) => setRawHandle(e.target.value)}
          placeholder="alex-coach"
          className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
        />
        <p className="text-xs text-slate-400">
          Normalized tracking tag: <code className="font-mono text-cyan-300">?ref={handle}</code> (persists 30 days in browser storage and attaches to Paddle Checkout webhooks).
        </p>
      </div>

      <div className="space-y-3">
        {links.map((item) => (
          <div
            key={item.key}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white">{item.label}</div>
              <div className="mt-0.5 truncate font-mono text-xs text-cyan-300">{item.url}</div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(item.key, item.url)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition"
            >
              {copiedKey === item.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-300" />}
              {copiedKey === item.key ? 'Copied!' : 'Copy Link'}
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-800 pt-4">
        <p className="text-xs text-slate-300 max-w-xl">
          Register your <code className="font-mono text-cyan-300">{handle}</code> tag for monthly PayPal, Wise, or UPI payouts and request a complimentary Sprint Pass to test before sharing.
        </p>
        <a
          href={`mailto:${SITE_CONFIG.supportEmail}?subject=${encodeURIComponent(`RoleDrill Partner Payout Registration (${handle})`)}&body=${encodeURIComponent(`Hi Devansh,\n\nI would like to register partner handle "${handle}" for 35% payouts (PayPal/Wise/UPI) and test a free RoleDrill Sprint Pass.\n\nChannel / Repo:\nPayout preference:\n`)}`}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          <Mail className="w-4 h-4" />
          Register Handle &amp; Request Review Pass
        </a>
      </div>
    </div>
  );
}
