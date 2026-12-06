import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format') === 'vertical' ? 'vertical' : 'og';
  const rawScore = Number(searchParams.get('score') ?? 44);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : 44;
  const verdictRaw = (searchParams.get('verdict') || (score >= 73 ? 'LEAN_HIRE' : 'STRONG_NO_HIRE'))
    .replace(/_/g, ' ')
    .slice(0, 24);
  const roleLabel = (searchParams.get('role') || 'Amazon L6 Bar-Raiser').slice(0, 44);
  const flag1 = (searchParams.get('flag1') || 'WE_OVERUSE: Heavy "we/our" framing masked personal ownership').slice(0, 88);
  const flag2 = (searchParams.get('flag2') || 'NO_METRICS: Zero $, %, latency, or user scale cited').slice(0, 88);
  const rewrite = (
    searchParams.get('rewrite') ||
    '"Checkout p99 spiked to 1,800ms. I isolated 3 queries, led the read-replica cutover, and cut latency 72% (490ms), saving $420k/qtr."'
  ).slice(0, 180);

  const isHire = score >= 73;
  const accent = isHire ? '#10b981' : '#ef4444';
  const badgeBg = isHire ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)';

  if (format === 'vertical') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '1080px',
            height: '1920px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            backgroundColor: '#070b14',
            color: '#f8fafc',
            padding: '84px 68px',
            fontFamily: 'sans-serif',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '30px', fontWeight: 700, color: '#22d3ee', letterSpacing: '0.06em' }}>
                {`ROLEDRILL BAR-RAISER`}
              </span>
              <span style={{ fontSize: '26px', color: '#94a3b8' }}>{roleLabel}</span>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: badgeBg,
                border: `3px solid ${accent}`,
                borderRadius: '28px',
                padding: '42px 44px',
              }}
            >
              <span style={{ fontSize: '46px', fontWeight: 800, color: accent }}>{verdictRaw}</span>
              <span style={{ fontSize: '68px', fontWeight: 800, color: '#f8fafc' }}>{`${score}/100`}</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px', marginTop: '16px' }}>
              <span style={{ fontSize: '28px', fontWeight: 700, color: '#94a3b8' }}>
                {`DETECTED TELEMETRY RED FLAGS`}
              </span>
              <div
                style={{
                  display: 'flex',
                  backgroundColor: '#0f172a',
                  borderLeft: `8px solid ${accent}`,
                  borderRadius: '16px',
                  padding: '32px',
                  fontSize: '34px',
                  lineHeight: 1.35,
                }}
              >
                {flag1}
              </div>
              <div
                style={{
                  display: 'flex',
                  backgroundColor: '#0f172a',
                  borderLeft: `8px solid ${accent}`,
                  borderRadius: '16px',
                  padding: '32px',
                  fontSize: '34px',
                  lineHeight: 1.35,
                }}
              >
                {flag2}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '20px',
              backgroundColor: 'rgba(16, 185, 129, 0.11)',
              border: '3px solid rgba(16, 185, 129, 0.45)',
              borderRadius: '28px',
              padding: '42px',
            }}
          >
            <span style={{ fontSize: '28px', fontWeight: 800, color: '#6ee7b7' }}>
              {`89/100 BAR-RAISER REWRITE`}
            </span>
            <span style={{ fontSize: '34px', lineHeight: 1.4, color: '#ecfdf5' }}>{rewrite}</span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              borderTop: '2px solid #1e293b',
              paddingTop: '28px',
              fontSize: '26px',
              color: '#94a3b8',
            }}
          >
            <span>{`Un-Sycophantic Behavioral Leadership Audit`}</span>
            <span style={{ color: '#22d3ee', fontWeight: 700 }}>{`RoleDrill • ShipCraft Labs`}</span>
          </div>
        </div>
      ),
      { width: 1080, height: 1920 },
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#070b14',
          color: '#f8fafc',
          padding: '54px 64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '24px', fontWeight: 700, color: '#22d3ee' }}>
            {`ROLEDRILL • BEHAVIORAL BAR-RAISER`}
          </span>
          <span style={{ fontSize: '22px', color: '#94a3b8' }}>{roleLabel}</span>
        </div>

        <div style={{ display: 'flex', gap: '32px', alignItems: 'stretch' }}>
          <div
            style={{
              width: '380px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              backgroundColor: badgeBg,
              border: `2px solid ${accent}`,
              borderRadius: '24px',
              padding: '32px',
            }}
          >
            <span style={{ fontSize: '84px', fontWeight: 800, color: '#f8fafc' }}>{`${score}/100`}</span>
            <span style={{ fontSize: '26px', fontWeight: 800, color: accent, marginTop: '8px' }}>
              {verdictRaw}
            </span>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '16px' }}>
            <div
              style={{
                display: 'flex',
                backgroundColor: '#0f172a',
                borderLeft: `6px solid ${accent}`,
                borderRadius: '12px',
                padding: '18px 22px',
                fontSize: '22px',
                lineHeight: 1.3,
              }}
            >
              {flag1}
            </div>
            <div
              style={{
                display: 'flex',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                border: '2px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '14px',
                padding: '18px 22px',
                fontSize: '20px',
                lineHeight: 1.35,
                color: '#d1fae5',
              }}
            >
              {`89/100 Fix: ${rewrite}`}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '20px', color: '#94a3b8' }}>
          <span>{`Ownership Ratio • Quantified Impact • RMS Pauses • Filler Cadence`}</span>
          <span>{`$39 30-Day Sprint Pass (Zero Auto-Renewal)`}</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
