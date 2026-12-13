import React from 'react';
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont as loadInter } from '@remotion/google-fonts/Inter';
import { loadFont as loadBric } from '@remotion/google-fonts/BricolageGrotesque';
import { loadFont as loadMono } from '@remotion/google-fonts/JetBrainsMono';
import Mascot, { MascotPose } from './Mascot';
import cues from './cues.json';

const inter = loadInter('normal', { weights: ['400', '700'], subsets: ['latin'] });
const bric = loadBric('normal', { weights: ['700'], subsets: ['latin'] });
const mono = loadMono('normal', { weights: ['400', '700'], subsets: ['latin'] });
const F_BODY = `${inter.fontFamily}, system-ui, sans-serif`;
const F_HERO = `${bric.fontFamily}, 'Helvetica Neue', Arial, sans-serif`;
const F_MONO = `${mono.fontFamily}, ui-monospace, monospace`;

// Tokens from examples/landing/app/globals.css (light :root and .dark), as hex.
const LIGHT = { ground: '#edeff1', ground2: '#e2e5e9', ink: '#0c0e11', muted: '#3d444d', line: '#c3c9d0', accent: '#c42d08' };
const DARK = { ground: '#0b0d10', ground2: '#14181d', ink: '#eceee9', muted: '#a3acb6', line: '#2a2f36', accent: '#ff7a50' };
const CURTAIN = '#0b0d10';
const YEL = '#ffd23f';

const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const P = (t: number, s: number, d: number) => ease(clamp((t - s) / d));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const between = (t: number, a: number, b: number) => t >= a && t < b;

type Pal = typeof LIGHT;
const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 6.2'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")`;

/** Slam in: scales down from big and lands with a hard stop. Pure function of t. */
const slam = (t: number, at: number, from = 1.7) => {
  const p = clamp((t - at) / 0.13);
  return { scale: lerp(from, 1, Easing.out(Easing.cubic)(p)), opacity: t < at ? 0 : 1 };
};
const shake = (t: number, at: number) => {
  const d = t - at;
  if (d < 0 || d > 0.2) return { x: 0, y: 0 };
  const k = 1 - d / 0.2;
  return { x: Math.sin(d * 140) * 7 * k, y: Math.cos(d * 170) * 5 * k };
};

const Stamp: React.FC<{ t: number; at: number; c: Pal; kind?: 'ring' | 'rect'; color?: string; rot?: number; size?: number; children: React.ReactNode; bg?: string; right?: boolean }> = ({ t, at, c, kind = 'rect', color, rot = -8, size = 40, children, bg, right }) => {
  if (t < at) return null;
  const s = slam(t, at);
  const col = color ?? c.accent;
  const base: React.CSSProperties = { position: 'absolute', ...(right ? { right: 0, transformOrigin: 'top right' } : {}), transform: `rotate(${rot}deg) scale(${s.scale})`, opacity: s.opacity, color: col, fontFamily: F_MONO, fontWeight: 700, textTransform: 'uppercase', WebkitMask: `${NOISE} center / 160px 160px`, mask: `${NOISE} center / 160px 160px`, maskClip: 'no-clip' as any };
  if (kind === 'ring') {
    return <div style={{ ...base, display: 'grid', placeItems: 'center', width: size, height: size, border: `${size * 0.03}px solid ${col}`, borderRadius: '50%', outline: `${size * 0.015}px solid ${col}`, outlineOffset: -size * 0.075, fontSize: size * 0.11, letterSpacing: '.1em', textAlign: 'center', lineHeight: 1.35 }}>{children}</div>;
  }
  return <div style={{ ...base, padding: `${size * 0.1}px ${size * 0.35}px`, border: `${Math.max(3, size * 0.075)}px solid ${col}`, fontSize: size, letterSpacing: '.12em', background: bg, whiteSpace: 'nowrap' }}>{children}</div>;
};

/** .cta press button: hard shadow, sinks into it when pressed in [press, press+0.16]. */
const Btn: React.FC<{ t: number; c: Pal; press?: number; alt?: boolean; fs: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ t, c, press = -9, alt, fs, children, style }) => {
  const d = t - press;
  const pr = d >= 0 && d < 0.22 ? 1 : 0;
  const off = fs * 0.4 * (1 - pr);
  return <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: `${fs * 0.8}px ${fs * 1.6}px`, border: `3px solid ${c.ink}`, background: alt ? 'transparent' : c.ink, color: alt ? c.ink : c.ground, boxShadow: `${off}px ${off}px 0 ${alt ? c.ink : c.accent}`, transform: `translate(${fs * 0.4 * pr}px, ${fs * 0.4 * pr}px)`, fontFamily: F_BODY, fontWeight: 700, fontSize: fs, whiteSpace: 'nowrap', ...style }}>{children}</div>;
};

const Wordmark: React.FC<{ c: Pal; fs: number }> = ({ c, fs }) => <div style={{ fontFamily: F_BODY, fontWeight: 700, fontSize: fs, letterSpacing: '-.02em', color: c.ink, lineHeight: 1 }}>A<span style={{ color: c.accent }}>/</span>HTML</div>;

/** Mascot with a frame-driven bob (the site's m-bob is a CSS keyframe, so it is twinned here). */
const Bot: React.FC<{ t: number; pose: MascotPose; size: number; x: number; y: number; at: number; until: number; c: Pal }> = ({ t, pose, size, x, y, at, until, c }) => {
  if (t < at || t > until + 0.5) return null;
  const inP = P(t, at, 0.4), outP = P(t, until, 0.4);
  const bob = Math.sin((t - at) * Math.PI * 2 * 0.9) * size * 0.025;
  const yy = y + (1 - inP) * size * 1.2 + outP * size * 1.4 + bob;
  return <div style={{ position: 'absolute', left: x, top: yy, ['--ink' as any]: c.ink, ['--accent' as any]: c.accent }}><Mascot pose={pose} size={size} /></div>;
};

// ---------------- Scenes ----------------
type S = { t: number; sq: boolean; W: number; H: number };

const HumanCard: React.FC<{ t: number; at: number; w: number; fs: number; rot?: number; rise?: boolean }> = ({ t, at, w, fs, rot = -1.2, rise = true }) => {
  const c = LIGHT;
  const p = P(t, at, 0.3);
  const item = (n: number) => ({ opacity: t < at + n ? 0 : 1, transform: `translateY(${(1 - P(t, at + n, 0.2)) * 14}px)` });
  return (
    <div style={{ width: w, border: `3px solid ${c.ink}`, padding: fs * 0.9, background: '#fff', boxShadow: `${fs * 0.5}px ${fs * 0.5}px 0 ${c.ink}`, transform: `rotate(${rot}deg) translateY(${rise ? (1 - p) * 60 : 0}px)`, opacity: rise ? p : 1, color: c.ink, fontFamily: F_BODY }}>
      <div style={{ fontFamily: F_MONO, fontWeight: 700, fontSize: fs * 0.62, letterSpacing: '.08em', textTransform: 'uppercase', color: c.muted, marginBottom: fs * 0.6 }}>What a person sees</div>
      <div style={{ border: `1px solid ${c.line}`, background: c.ground, padding: `${fs * 0.7}px ${fs}px ${fs}px`, display: 'grid', gap: fs * 0.3 }}>
        <div style={{ display: 'flex', gap: fs * 0.3, marginBottom: fs * 0.3 }}>{[0, 1, 2].map((i) => <i key={i} style={{ width: fs * 0.45, height: fs * 0.45, borderRadius: '50%', background: c.line }} />)}</div>
        <div style={{ ...item(0.4), fontWeight: 700, fontSize: fs * 1.15, lineHeight: 1.2 }}>MacBook Pro 14&quot; M3</div>
        <div style={{ ...item(0.9), fontSize: fs }}><b style={{ fontSize: fs * 1.75, letterSpacing: '-.02em' }}>$1,999</b> <s style={{ color: c.muted }}>$2,199</s></div>
        <div style={{ ...item(1.4), fontSize: fs * 0.85, color: c.muted }}>In stock · 4.7 stars</div>
        <div style={{ ...item(1.9), justifySelf: 'start', marginTop: fs * 0.4, padding: `${fs * 0.5}px ${fs * 1.3}px`, background: c.ink, color: c.ground, fontWeight: 650 as any, fontSize: fs * 0.95, boxShadow: `${fs * 0.22}px ${fs * 0.22}px 0 ${c.accent}` }}>Buy now</div>
      </div>
    </div>
  );
};

// Verbatim from components/AgentSplit.tsx (real output of /ahtml/demo/products/mbp-14-m3).
const EXCERPT: Array<{ t: string; hot?: boolean }> = [
  { t: '@ahtml 0.1' }, { t: '@page_type product_detail' }, { t: '' }, { t: '[product:mbp-14-m3]' },
  { t: '  name: MacBook Pro 14" M3' }, { t: '  price: 1999 USD' }, { t: '  stock: in_stock (42)' }, { t: '  rating: 4.7 (1284)' }, { t: '' },
  { t: '(action) purchase' }, { t: '  label: Buy now' }, { t: '  cost: 1999 USD purchase' }, { t: '  reversible: P30D full_refund' }, { t: '  confirmation: required', hot: true },
];

const AgentCard: React.FC<{ t: number; at: number; w: number; fs: number }> = ({ t, at, w, fs }) => {
  const p = P(t, at, 0.18);
  const lineT = 0.11;
  const n = EXCERPT.length;
  const tokP = clamp((t - (at + 1.7)) / 0.7);
  const c = DARK;
  const rawCount = Math.round(3284 * ease(clamp((t - (at + 0.4)) / 0.8)));
  return (
    <div style={{ width: w, background: CURTAIN, color: '#eceee9', border: `3px solid ${LIGHT.ink}`, padding: fs * 0.9, boxShadow: `${fs * 0.5}px ${fs * 0.5}px 0 ${LIGHT.accent}`, transform: `translate(${(1 - p) * 120}px, 0)`, opacity: p, fontFamily: F_MONO }}>
      <div style={{ fontWeight: 700, fontSize: fs * 0.62, letterSpacing: '.08em', textTransform: 'uppercase', color: c.muted, marginBottom: fs * 0.6 }}>What an agent reads</div>
      <div style={{ fontSize: fs, lineHeight: 1.5, whiteSpace: 'pre' }}>
        {EXCERPT.map((l, i) => {
          const lp = clamp((t - (at + 0.35 + i * lineT)) / 0.14);
          return <div key={i} style={{ clipPath: `inset(0 ${(1 - lp) * 100}% 0 0)`, color: l.hot ? DARK.accent : undefined, fontWeight: l.hot ? 700 : 400, background: l.hot ? 'rgba(255,122,80,.16)' : undefined }}>{l.t || ' '}</div>;
        })}
      </div>
      <div style={{ marginTop: fs * 0.8, paddingTop: fs * 0.6, borderTop: `2px dashed ${c.line}`, display: 'flex', alignItems: 'baseline', gap: fs * 0.7, flexWrap: 'wrap', color: c.muted, fontSize: fs * 0.8 }}>
        <span style={{ fontSize: fs * 1.5, fontWeight: 700, color: tokP > 0 ? c.muted : '#eceee9', textDecoration: tokP > 0 ? 'line-through' : 'none', textDecorationColor: DARK.accent }}>{rawCount.toLocaleString('en-US')}</span>
        {tokP > 0 && <><span style={{ fontSize: fs * 1.4, color: DARK.accent }}>&rarr;</span><span style={{ fontSize: fs * 1.9, fontWeight: 700, color: '#eceee9', opacity: tokP, transform: `translateY(${(1 - tokP) * 10}px)` }}>{Math.round(625 * tokP)}</span></>}
        <span>tokens on our test pages</span>
      </div>
    </div>
  );
};

const SceneA: React.FC<S> = ({ t, sq, W, H }) => {
  const c = LIGHT;
  return (
    <AbsoluteFill style={{ background: c.ground }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', left: sq ? 90 : 360, top: sq ? 250 : 190 }}><HumanCard t={t} at={0.15} w={sq ? 900 : 1200} fs={sq ? 36 : 44} /></div>
      <Bot t={t} pose="wave" size={sq ? 230 : 280} x={sq ? 800 : 1530} y={sq ? 790 : 720} at={0.3} until={3.3} c={c} />
    </AbsoluteFill>
  );
};

const SceneB: React.FC<S> = ({ t, sq, W, H }) => {
  const c = LIGHT;
  const at = 4.0;
  const sh = shake(t, at);
  return (
    <AbsoluteFill style={{ background: c.ground, transform: `translate(${sh.x}px, ${sh.y}px)` }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      {!sq && <div style={{ position: 'absolute', left: 90, top: 250, transform: `translateX(${-P(t, at, 0.3) * 0}px)` }}><HumanCard t={at + 9} at={0} w={720} fs={30} rise={false} /></div>}
      <div style={{ position: 'absolute', left: sq ? 60 : 760, top: sq ? 130 : 140 }}><AgentCard t={t} at={at} w={sq ? 960 : 1060} fs={sq ? 29 : 28} /></div>
    </AbsoluteFill>
  );
};

const SceneC: React.FC<S> = ({ t, sq }) => {
  const c = DARK;
  const at = cues.stamps.ready;
  const sh = shake(t, at);
  const big = slam(t, at, 1.35);
  return (
    <AbsoluteFill style={{ background: c.ground, transform: `translate(${sh.x}px, ${sh.y}px)`, fontFamily: F_BODY }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div style={{ transform: `scale(${big.scale})`, opacity: big.opacity }}>
          <div style={{ fontFamily: F_HERO, fontWeight: 700, fontSize: sq ? 360 : 460, letterSpacing: '-.04em', lineHeight: 0.9, color: c.accent }}>5.3&times;</div>
          <div style={{ fontFamily: F_HERO, fontWeight: 700, fontSize: sq ? 110 : 130, letterSpacing: '-.03em', color: c.ink, marginTop: 10 }}>less text</div>
          <div style={{ fontFamily: F_MONO, fontSize: sq ? 30 : 36, color: c.muted, marginTop: 36, opacity: P(t, at + 0.5, 0.3) }}>625 vs 3,284 tokens, 8 test pages</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: sq ? 730 : 1450, top: sq ? 90 : 70 }}><Stamp t={t} at={at + 0.5} c={c} kind="ring" size={sq ? 240 : 300} rot={-14}>Agent<br /><b style={{ fontSize: '1.12em', letterSpacing: 0 }}>ready</b>&#10003;</Stamp></div>
    </AbsoluteFill>
  );
};

const ROWS: Array<{ k: string; v: string; tag?: 'cost' | 'undo' | 'ok' }> = [
  { k: '(action)', v: 'purchase' },
  { k: '  label:', v: 'Buy now' },
  { k: '  cost:', v: '1999 USD purchase', tag: 'cost' },
  { k: '  reversible:', v: 'P30D full_refund', tag: 'undo' },
  { k: '  side_effects:', v: 'charge_card, email_buyer' },
  { k: '  confirmation:', v: 'required', tag: 'ok' },
];
const TAGS = [
  { id: 'cost', t: 14.1, label: 'Cost', val: '$1,999' },
  { id: 'undo', t: 15.2, label: 'Undo', val: '30 days' },
  { id: 'ok', t: 16.9, label: 'Needs a person’s OK', val: '' },
] as const;

const SceneD: React.FC<S> = ({ t, sq }) => {
  const c = DARK;
  const s0 = 10.0;
  const fs = sq ? 34 : 38;
  const hot = (tag?: string) => { const g = TAGS.find((x) => x.id === tag); return g ? t >= g.t : false; };
  const btnP = P(t, s0, 0.2);
  return (
    <AbsoluteFill style={{ background: c.ground, fontFamily: F_BODY }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', left: sq ? 64 : 110, top: sq ? 190 : 330, opacity: btnP, transform: `scale(${lerp(1.2, 1, btnP)})`, transformOrigin: 'left center' }}>
        <Btn t={t} c={c} fs={sq ? 40 : 46} press={s0 + 0.55}>Buy now</Btn>
      </div>
      <div style={{ position: 'absolute', left: sq ? 380 : 520, top: sq ? 195 : 335, fontFamily: F_MONO, fontSize: 64, color: c.accent, opacity: P(t, s0 + 0.8, 0.2) }}>&rarr;</div>
      <div style={{ position: 'absolute', left: sq ? 64 : 640, top: sq ? 360 : 180, width: sq ? 952 : 1180, border: `3px solid ${c.ink}`, background: CURTAIN, color: '#eceee9', fontFamily: F_MONO, opacity: P(t, s0 + 0.8, 0.2), transform: `translateY(${(1 - P(t, s0 + 0.8, 0.3)) * 30}px)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 24px', borderBottom: `1px solid ${c.line}`, fontSize: fs * 0.55, color: c.muted }}><span>action contract</span><span>an action an agent can call</span></div>
        <div style={{ padding: '18px 0 22px', fontSize: fs, lineHeight: 1.6 }}>
          {ROWS.map((r, i) => {
            const rp = clamp((t - (s0 + 1.2 + i * 0.5)) / 0.2);
            const h = hot(r.tag);
            const key = r.tag === 'ok' && h;
            return <div key={i} style={{ whiteSpace: 'pre', padding: '0 24px', borderLeft: `6px solid ${h ? DARK.accent : 'transparent'}`, background: h ? `rgba(255,122,80,${key ? 0.3 : 0.14})` : undefined, opacity: rp, transform: `translateX(${(1 - rp) * 24}px)` }}><span style={{ color: c.muted }}>{r.k}</span> {r.v}</div>;
          })}
        </div>
      </div>
      <div style={{ position: 'absolute', left: sq ? 64 : 110, top: sq ? 815 : 730, display: 'flex', gap: sq ? 18 : 28, flexWrap: 'wrap', width: sq ? 952 : 1700 }}>
        {TAGS.map((g) => {
          const s = slam(t, g.t, 1.25);
          return <div key={g.id} style={{ opacity: s.opacity, transform: `scale(${s.scale})`, transformOrigin: 'left center', padding: sq ? '12px 20px' : '14px 28px', border: `3px solid ${c.ink}`, background: c.ink, color: c.ground, boxShadow: `7px 7px 0 ${c.accent}`, fontWeight: 700, fontSize: sq ? 28 : 44, whiteSpace: 'nowrap' }}>{g.label}{g.val ? `: ${g.val}` : ''}</div>;
        })}
      </div>
      <div style={{ position: 'absolute', left: sq ? 64 : 110, top: sq ? 950 : 900, fontFamily: F_MONO, fontSize: sq ? 24 : 30, color: c.muted, opacity: P(t, 18.4, 0.3) }}>
        <b style={{ color: c.ink }}>12 of 12</b> actions with readable price and undo rules. Raw HTML: <b style={{ color: c.accent }}>2 of 12</b>.
      </div>
    </AbsoluteFill>
  );
};

const SceneE1: React.FC<S> = ({ t, sq }) => {
  const c = LIGHT;
  const s0 = 20.0;
  const enforced = t >= s0 + 0.5;
  const called = t >= 21.0;
  const approved = t >= 23.6;
  const fs = sq ? 32 : 36;
  const sh = shake(t, cues.stamps.blocked) ;
  const sh2 = shake(t, cues.stamps.done);
  const lines = (arr: React.ReactNode[], from: number) => arr.map((n, i) => <div key={i} style={{ opacity: t >= from + i * 0.28 ? 1 : 0 }}>{n}</div>);
  return (
    <AbsoluteFill style={{ background: c.ground, fontFamily: F_BODY, transform: `translate(${sh.x + sh2.x}px, ${sh.y + sh2.y}px)` }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', left: sq ? 64 : 210, top: sq ? 170 : 150, width: sq ? 952 : 1500 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', border: `3px solid ${c.ink}`, fontWeight: 700, fontSize: fs, opacity: P(t, s0, 0.2) }}>
          <div style={{ padding: 16, textAlign: 'center', background: enforced ? 'transparent' : c.ink, color: enforced ? c.ink : c.ground }}>{!enforced && '✓ '}Just a warning</div>
          <div style={{ padding: 16, textAlign: 'center', borderLeft: `3px solid ${c.ink}`, background: enforced ? c.ink : 'transparent', color: enforced ? c.ground : c.ink }}>{enforced && '✓ '}Enforced rule</div>
        </div>
        <div style={{ position: 'relative', marginTop: 30, minHeight: sq ? 470 : 480, border: `3px solid ${c.ink}`, background: c.ground2, padding: '34px 36px', fontFamily: F_MONO, fontSize: fs * 0.95, lineHeight: 1.6, overflow: 'hidden', opacity: P(t, s0, 0.2) }}>
          {!called && <div style={{ color: c.muted }}>agent: about to call purchase</div>}
          {called && !approved && lines([
            '$ purchase',
            <span key="a" style={{ color: c.accent, fontWeight: 700 }}>confirmation: &quot;required&quot;</span>,
            <span key="b" style={{ color: c.muted }}>Shown to the user: 1999 USD, reversible for P30D, charge_card, email_buyer. Waiting for a human.</span>,
          ], 21.1)}
          {approved && lines([
            '$ POST /api/checkout',
            <span key="a" style={{ fontWeight: 700 }}><span style={{ color: c.accent }}>&#10003;</span> 200 charged 1999 USD</span>,
            <span key="b" style={{ color: c.muted }}>A human confirmed first. Receipt returned to the agent.</span>,
          ], 23.7)}
          <div style={{ position: 'absolute', right: 24, top: sq ? 250 : 190 }}>
            {!approved && <Stamp t={t} at={cues.stamps.blocked - 0.0} c={c} size={fs * 0.85} right bg={c.ground2}>Blocked: needs a person&apos;s OK</Stamp>}
            {approved && <Stamp t={t} at={cues.stamps.done} c={c} color={c.ink} size={fs * 0.85} right bg={c.ground2}>Done: approved by a person</Stamp>}
          </div>
        </div>
        <div style={{ marginTop: 40, display: 'flex', gap: 34 }}>
          <Btn t={t} c={c} fs={fs * 0.8} press={called ? 23.5 : 21.0}>{called ? 'Approve as the person' : 'Agent calls purchase'}</Btn>
          {called && !approved && <Btn t={t} c={c} fs={fs * 0.8} alt>Decline</Btn>}
        </div>
      </div>
      <div style={{ position: 'absolute', left: sq ? 700 : 1500, top: sq ? 790 : 720 }}><Stamp t={t} at={cues.stamps.checked} c={c} kind="ring" size={sq ? 260 : 300} rot={-12}>&#10003;<br /><b style={{ fontSize: '1.3em', letterSpacing: 0 }}>Checked</b></Stamp></div>
    </AbsoluteFill>
  );
};

const SceneE2: React.FC<S> = ({ t, sq }) => {
  const c = DARK;
  const s0 = 26.0;
  const Card: React.FC<{ at: number; n: string; sub: string; col: string; win?: boolean }> = ({ at, n, sub, col, win }) => {
    const s = slam(t, at, 1.25);
    return <div style={{ opacity: s.opacity, transform: `scale(${s.scale})`, flex: 1, border: `3px solid ${c.ink}`, background: win ? c.ink : c.ground2, boxShadow: `14px 14px 0 ${win ? c.accent : c.ink}`, padding: sq ? '36px 32px' : '46px 44px' }}>
      <div style={{ fontFamily: F_HERO, fontWeight: 700, fontSize: sq ? 150 : 170, whiteSpace: 'nowrap', letterSpacing: '-.03em', lineHeight: 0.95, color: col }}>{n}</div>
      <div style={{ fontFamily: F_BODY, fontSize: sq ? 40 : 50, fontWeight: 700, marginTop: 18, color: win ? c.ground : c.ink }}>{sub}</div>
    </div>;
  };
  return (
    <AbsoluteFill style={{ background: c.ground, fontFamily: F_BODY }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 170 : 150, fontFamily: F_HERO, fontWeight: 700, fontSize: sq ? 92 : 112, letterSpacing: '-.03em', color: c.ink, opacity: P(t, s0, 0.3), transform: `translateY(${(1 - P(t, s0, 0.3)) * 24}px)` }}>Risky actions</div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 330 : 330, width: sq ? 952 : 1680, display: 'flex', flexDirection: sq ? 'column' : 'row', gap: 44 }}>
        <Card at={s0 + 3.0} n="0 of 36" sub="with AHTML enforcing" col={c.ground} win />
        <Card at={s0 + 5.2} n="23 of 36" sub="with no rules" col={c.accent} />
      </div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 905 : 880, fontFamily: F_MONO, fontSize: sq ? 30 : 36, color: c.muted, opacity: P(t, 32.6, 0.3) }}>Normal tasks still got done.</div>
    </AbsoluteFill>
  );
};

const SceneF: React.FC<S> = ({ t, sq }) => {
  const c = LIGHT;
  const s0 = 34.0;
  const fs = sq ? 112 : 150;
  const words = [['Make', 'your', 'site'], ['ready', 'for'], ['AI', 'agents.']];
  let k = 0;
  const wd = (w: string) => {
    const i = k++; const p = P(t, s0 + 0.1 + i * 0.22, 0.3);
    return <span key={w + i} style={{ display: 'inline-block', opacity: p, transform: `translateY(${(1 - p) * 36}px)`, filter: `blur(${(1 - p) * 14}px)`, marginRight: '.28em' }}>{w}</span>;
  };
  const sh = shake(t, cues.stamps.endReady);
  const ip = P(t, 36.4, 0.2);
  return (
    <AbsoluteFill style={{ background: c.ground, fontFamily: F_BODY, transform: `translate(${sh.x}px, ${sh.y}px)` }}>
      <div style={{ position: 'absolute', left: 64, top: 52 }}><Wordmark c={c} fs={44} /></div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 190 : 150, fontFamily: F_HERO, fontWeight: 700, fontSize: fs, letterSpacing: '-.035em', lineHeight: 0.98 }}>
        {words.map((ln, li) => <div key={li} style={{ whiteSpace: 'nowrap' }}>{li === 2 ? <span style={{ background: c.ink, color: c.ground, padding: '0 0 .02em .1em', display: 'inline-block' }}>{ln.map((w) => wd(w))}</span> : ln.map((w) => wd(w))}</div>)}
      </div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 700 : 640, opacity: ip, transform: `translateY(${(1 - ip) * 20}px)` }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', padding: '16px 34px', border: `3px solid ${c.ink}`, background: c.ground2, fontFamily: F_MONO, fontSize: sq ? 46 : 54 }}><span style={{ color: c.accent, marginRight: 22 }}>$</span>npm i @ahtmljs/next</div>
      </div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 850 : 800, fontFamily: F_BODY, fontWeight: 700, fontSize: sq ? 50 : 62, opacity: P(t, 37.2, 0.25) }}>ahtml.dibbayajyoti.com</div>
      <div style={{ position: 'absolute', left: sq ? 64 : 120, top: sq ? 960 : 910, fontSize: sq ? 28 : 30, color: c.muted, opacity: P(t, 37.6, 0.25) }}>Free and open source · MIT license · 16 packages</div>
      <div style={{ position: 'absolute', left: sq ? 840 : 1350, top: sq ? 290 : 190 }}><Stamp t={t} at={cues.stamps.endReady} c={c} kind="ring" size={sq ? 200 : 360} rot={-14}>Agent<br /><b style={{ fontSize: '1.12em', letterSpacing: 0 }}>ready</b>&#10003;</Stamp></div>
      <Bot t={t} pose="safe" size={sq ? 200 : 300} x={sq ? 830 : 1540} y={sq ? 790 : 600} at={36.2} until={99} c={c} />
    </AbsoluteFill>
  );
};

export const Film: React.FC<{ sq: boolean }> = ({ sq }) => {
  const frame = useCurrentFrame();
  const { fps, width: W, height: H } = useVideoConfig();
  const t = frame / fps;
  const s = { t, sq, W, H };
  const sc = cues.scenes;
  return (
    <AbsoluteFill>
      {between(t, ...(sc.A as [number, number])) && <SceneA {...s} />}
      {between(t, ...(sc.B as [number, number])) && <SceneB {...s} />}
      {between(t, ...(sc.C as [number, number])) && <SceneC {...s} />}
      {between(t, ...(sc.D as [number, number])) && <SceneD {...s} />}
      {between(t, ...(sc.E1 as [number, number])) && <SceneE1 {...s} />}
      {between(t, ...(sc.E2 as [number, number])) && <SceneE2 {...s} />}
      {between(t, ...(sc.F as [number, number])) && <SceneF {...s} />}
    </AbsoluteFill>
  );
};
