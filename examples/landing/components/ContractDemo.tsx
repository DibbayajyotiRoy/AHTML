'use client';

import { useRef, useState } from 'react';

// Verbatim from SPEC.md section 4. `hot` marks the fields a client reads before it runs the action.
const LINES: Array<{ t: string; hot?: boolean; key?: boolean }> = [
  { t: '{' },
  { t: '  "id": "purchase",' },
  { t: '  "label": "Buy now",' },
  { t: '  "target": "product:mbp-14-m3",' },
  { t: '  "category": "transact",' },
  { t: '  "method": "POST",' },
  { t: '  "execute_url": "/api/checkout",' },
  { t: '  "preview_url": "/ahtml/actions/purchase/preview",' },
  { t: '  "auth": "required",', hot: true },
  { t: '  "cost": { "amount": 1999, "currency": "USD", "category": "purchase" },', hot: true },
  { t: '  "reversible": { "reversible": true, "window": "P30D", "policy": "full_refund" },', hot: true },
  { t: '  "side_effects": ["charge_card", "email_buyer", "decrement_stock"],', hot: true },
  { t: '  "confirmation": "required",', hot: true, key: true },
  { t: '  "rate_limit": "5/min",' },
  { t: '  "input": { "$ref": "#/schemas/PurchaseInput" },' },
  { t: '  "output": { "$ref": "#/schemas/Receipt" }' },
  { t: '}' },
];

type Step = 'idle' | 'refused' | 'done';

// One renderer for the real result and the dimmed "example" shown before anything is run.
function Outcome({ kind, enforced }: { kind: 'refused' | 'done'; enforced: boolean }) {
  return kind === 'done' ? (
    <>
      <span className={`stamp ${enforced ? 'ok' : ''}`}>{enforced ? 'DONE: approved by a person' : 'DONE: nobody asked'}</span>
      <p>$ POST /api/checkout</p>
      <p className="good">200 charged 1999 USD</p>
      <p className="dim">{enforced ? 'A human confirmed first. Receipt returned to the agent.' : 'Nobody was asked. The contract said confirmation: required, and the client treated it as text.'}</p>
    </>
  ) : (
    <>
      <span className="stamp">BLOCKED: needs a person&apos;s OK</span>
      <p>$ purchase</p>
      <p className="bad">confirmation: &quot;required&quot;</p>
      <p className="dim">Shown to the user: 1999 USD, reversible for P30D, charge_card, email_buyer, decrement_stock. Waiting for a human.</p>
    </>
  );
}

export default function ContractDemo() {
  const [enforced, setEnforced] = useState(true);
  const [step, setStep] = useState<Step>('idle');
  const [run, setRun] = useState(0);
  const primary = useRef<HTMLButtonElement>(null);

  const pick = (value: boolean) => { setEnforced(value); setStep('idle'); };
  const call = () => { setRun((n) => n + 1); setStep(enforced ? 'refused' : 'done'); };
  const hot = enforced && step !== 'idle';

  return (
    <div className="demo">
      <figure className="demo-code">
        <figcaption><span>action contract</span><span>SPEC.md §4</span></figcaption>
        <pre tabIndex={0}><code>
          {LINES.map((l, i) => (
            <span key={i} className={`ln${hot && l.hot ? ' hot' : ''}${hot && l.key ? ' key' : ''}`}>{l.t}{'\n'}</span>
          ))}
        </code></pre>
      </figure>

      <div className="demo-panel">
        <div className="seg" role="group" aria-label="Client mode">
          <button type="button" aria-pressed={!enforced} onClick={() => pick(false)}><span className="tick" aria-hidden="true">&#10003;</span>Just a warning</button>
          <button type="button" aria-pressed={enforced} onClick={() => pick(true)}><span className="tick" aria-hidden="true">&#10003;</span>Enforced rule</button>
        </div>

        <div className="term" role="status" aria-live="polite">
          {step === 'idle' ? (
            <>
              <p className="sr-only">The agent is about to call purchase. Press the button and watch what happens.</p>
              <div className="ghost-out" aria-hidden="true">
                <p className="ghost-tag">Example, not run yet</p>
                <Outcome kind={enforced ? 'refused' : 'done'} enforced={false} />
              </div>
            </>
          ) : <div key={run}><Outcome kind={step} enforced={enforced} /></div>}
        </div>

        <div className="demo-actions">
          {/* One persistent primary button so keyboard focus survives each state change. */}
          <button ref={primary} type="button" className="cta" onClick={step === 'refused' ? () => { setRun((n) => n + 1); setStep('done'); } : call}>
            {step === 'refused' ? 'Approve as the person' : step === 'idle' ? 'Agent calls purchase' : 'Run it again'}
          </button>
          {step === 'refused' && <button type="button" className="cta cta-alt" onClick={() => { setStep('idle'); primary.current?.focus(); }}>Decline</button>}
        </div>
        <p className="fine">An illustration of the client behaviour in the spec, not a live call. Nothing is charged.</p>
      </div>
    </div>
  );
}
