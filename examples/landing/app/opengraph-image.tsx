import { ImageResponse } from 'next/og';

export const alt =
  'AHTML: make your site ready for AI agents. Clean pages, actions agents can call, and rules they must follow.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: '#101014',
          color: '#f5f2ec',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', fontSize: 28, letterSpacing: 4, opacity: 0.7 }}>
          AHTML · MIT
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'flex', fontSize: 84, fontWeight: 700, lineHeight: 1.05 }}>
            Make your site ready for AI agents.
          </div>
          <div style={{ display: 'flex', fontSize: 32, lineHeight: 1.4, opacity: 0.85, maxWidth: 980 }}>
            Clean pages agents read in a fifth of the text, actions they can call, and rules they must follow.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 48, fontSize: 26, opacity: 0.8 }}>
          <span>5.3× less text</span>
          <span>0 risky actions</span>
          <span>Free and open source</span>
        </div>
      </div>
    ),
    size,
  );
}
