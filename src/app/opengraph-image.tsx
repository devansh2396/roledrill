import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';
export const alt = 'RoleDrill — Un-Sycophantic Behavioral Leadership Bar-Raiser';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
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
          padding: '56px 64px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '26px', fontWeight: 800, color: '#22d3ee', letterSpacing: '0.08em' }}>
            ROLEDRILL BAR-RAISER
          </span>
          <span style={{ fontSize: '22px', color: '#94a3b8' }}>ShipCraft Labs • Zero Renewal Traps</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: '48px', fontWeight: 800, lineHeight: 1.15, color: '#ffffff' }}>
            Un-Sycophantic Behavioral Interview Telemetry
          </div>
          <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                backgroundColor: 'rgba(239, 68, 68, 0.16)',
                border: '2px solid #ef4444',
                borderRadius: '18px',
                padding: '16px 24px',
              }}
            >
              <span style={{ fontSize: '24px', fontWeight: 800, color: '#ef4444' }}>STRONG NO HIRE</span>
              <span style={{ fontSize: '30px', fontWeight: 800, color: '#f8fafc' }}>44/100</span>
            </div>
            <span style={{ fontSize: '34px', fontWeight: 800, color: '#22d3ee' }}>→</span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                backgroundColor: 'rgba(16, 185, 129, 0.16)',
                border: '2px solid #10b981',
                borderRadius: '18px',
                padding: '16px 24px',
              }}
            >
              <span style={{ fontSize: '24px', fontWeight: 800, color: '#10b981' }}>STRONG HIRE</span>
              <span style={{ fontSize: '30px', fontWeight: 800, color: '#f8fafc' }}>89/100 Rewrite</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '22px', color: '#94a3b8' }}>
          <span>Live &quot;I&quot; vs &quot;We&quot; Ownership • Quantified Metrics • RMS Pauses</span>
          <span style={{ color: '#22d3ee', fontWeight: 700 }}>$39 One-Time 30-Day Pass</span>
        </div>
      </div>
    ),
    size,
  );
}
