'use client';

declare global {
  interface Window {
    posthog?: {
      init: (token: string, config?: Record<string, unknown>) => void;
      capture: (eventName: string, properties?: Record<string, unknown>) => void;
    };
    __roledrillPosthogLoaded?: boolean;
  }
}

export const POSTHOG_KEY = (process.env.NEXT_PUBLIC_POSTHOG_KEY || '').trim();
export const POSTHOG_HOST = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/+$/, '');

function resolveAssetsOrigin(apiHost: string): string {
  if (apiHost.includes('eu.i.posthog.com')) return 'https://eu-assets.i.posthog.com';
  return 'https://us-assets.i.posthog.com';
}

export function initPostHog(): void {
  if (typeof window === 'undefined' || !POSTHOG_KEY || window.__roledrillPosthogLoaded) return;
  window.__roledrillPosthogLoaded = true;

  const assetsOrigin = resolveAssetsOrigin(POSTHOG_HOST);
  const script = document.createElement('script');
  script.async = true;
  script.src = `${assetsOrigin}/static/array.js`;
  script.crossOrigin = 'anonymous';
  script.onload = () => {
    window.posthog?.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      person_profiles: 'identified_only',
      capture_pageview: false,
      capture_pageleave: true,
    });
  };
  document.head.appendChild(script);
}

export function captureEvent(eventName: string, properties: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined' || !POSTHOG_KEY) return;
  const enriched = {
    app: 'roledrill',
    ...properties,
  };
  if (window.posthog?.capture) {
    window.posthog.capture(eventName, enriched);
    return;
  }
  const payload = JSON.stringify({
    api_key: POSTHOG_KEY,
    event: eventName,
    distinct_id: 'anon_web',
    properties: {
      $current_url: window.location.href,
      ...enriched,
    },
  });
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon(`${POSTHOG_HOST}/capture/`, payload);
    } else {
      void fetch(`${POSTHOG_HOST}/capture/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // Analytics must never interrupt user flows
  }
}
