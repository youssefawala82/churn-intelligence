import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { FIELDS, api, fieldError, number, reducedMotion } from '../lib.js';

export const EXAMPLES = [
  { name: 'New, unhappy', values: { Months: 5, Monthly_Bill: 65, Complaints: 3, Support_Calls: 5 } },
  { name: 'In between', values: { Months: 24, Monthly_Bill: 45, Complaints: 1, Support_Calls: 2 } },
  { name: 'Long-term', values: { Months: 60, Monthly_Bill: 30, Complaints: 0, Support_Calls: 0 } },
];
const EFFECT_LIMIT = 2.5; // log-odds at which a bar reaches the edge

function Field({ field, range, value, onChange }) {
  const [touched, setTouched] = useState(false);
  const error = fieldError(field, value);
  const [low, high] = [Math.floor(range[0]), Math.ceil(range[1])];
  const id = `field-${field.key}`;
  const fill = ((Math.min(high, Math.max(low, Number(value) || 0)) - low) / (high - low)) * 100;
  return (
    <div className="field">
      <label htmlFor={id}>{field.label}</label>
      <span className="number">
        {field.prefix && <span aria-hidden="true">{field.prefix}</span>}
        <input
          id={id} type="number" inputMode={field.step === 1 ? 'numeric' : 'decimal'} min="0" max={field.max} step={field.step}
          value={value} aria-invalid={touched && !!error} aria-describedby={`${id}-note`}
          onChange={(e) => onChange(e.target.value)} onBlur={() => setTouched(true)}
        />
      </span>
      <input
        className="slider" type="range" aria-label={`${field.label} slider`} min={low} max={high} step={field.sliderStep ?? field.step}
        value={Number(value) || 0} style={{ '--fill': `${fill}%` }} onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-note`} className={touched && error ? 'note bad' : 'note'}>
        {touched && error ? error : <><span>{field.unit(low)}</span><span>{field.unit(high)}</span></>}
      </p>
    </div>
  );
}

function Result({ result, stale }) {
  const root = useRef(null);
  const score = useRef(null);
  const shown = useRef({ value: 0 });
  const flagged = result.churn_prediction === 'Yes';
  const target = result.churn_probability * 100;
  const { low, high, customers, left, predicted } = result.observed;
  const rate = Math.round((left / customers) * 100);

  useGSAP(() => {
    const duration = reducedMotion() ? 0 : 0.5;
    const motion = { duration, ease: 'power3.out', overwrite: 'auto' };
    gsap.to(shown.current, {
      value: target, ...motion,
      onUpdate: () => { if (score.current) score.current.textContent = shown.current.value.toFixed(1); },
    });
    gsap.to('.scale-fill', { scaleX: target / 100, ...motion });
    result.contributions.forEach(({ feature, effect }) => {
      const size = Math.min(1, Math.abs(effect) / EFFECT_LIMIT);
      gsap.to(`[data-effect="${feature}"]`, { scaleX: effect < 0 ? -size : size, ...motion });
    });
  }, { scope: root, dependencies: [result] });

  return (
    <div className={`result ${flagged ? 'flagged' : ''}`} ref={root} data-stale={stale || undefined}>
      <div className="verdict">
        <p className="score"><span><span ref={score}>0.0</span>%</span><small>estimated chance of leaving</small></p>
        <p className="call" role="status">{flagged ? 'Flagged as at risk' : 'Not flagged'}</p>
      </div>
      <div className="scale" aria-hidden="true">
        <div className="scale-track"><div className="scale-fill" /></div>
      </div>

      <div className="detail">
        <div>
          <h3>Did similar estimates hold up?</h3>
          <div className="hundred" aria-hidden="true">
            {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < rate ? 'on' : undefined} />)}
          </div>
          <p>
            <strong>{rate} in 100 really left.</strong> That is among {number(customers)} customers the model never trained on
            and put at {Math.round(low * 100)}–{Math.round(high * 100)}%. Its average estimate for them was {Math.round(predicted * 100)}%.
          </p>
        </div>
        <div>
          <h3>What moves this estimate</h3>
          <ul className="effects">
            {result.contributions.map(({ feature, effect }) => {
              const field = FIELDS.find((f) => f.key === feature);
              const direction = Math.abs(effect) < 0.05 ? 'No effect' : effect > 0 ? 'Raises it' : 'Lowers it';
              return (
                <li key={feature}>
                  <span>{field.short}</span>
                  <span className="effect-track" aria-hidden="true"><i data-effect={feature} className={effect > 0 ? 'up' : 'down'} /></span>
                  <span>{direction}</span>
                </li>
              );
            })}
          </ul>
          <p>Compared with an average customer.</p>
        </div>
      </div>
    </div>
  );
}

export default function Simulator({ ranges, values, source, onChange }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const valid = FIELDS.every((f) => !fieldError(f, values[f.key]));

  useEffect(() => {
    if (!valid) { setBusy(false); return undefined; }
    const controller = new AbortController();
    setBusy(true);
    // Wait for a pause in dragging; aborting means an older answer can never replace a newer one.
    const timer = setTimeout(() => {
      api('/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key])]))),
        signal: controller.signal,
      })
        .then((r) => { setResult(r); setError(''); setBusy(false); })
        .catch((e) => { if (!controller.signal.aborted) { setError(e.message); setBusy(false); } });
    }, 120);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [values, valid, attempt]);

  const outside = (result?.out_of_range ?? []).map((key) => FIELDS.find((f) => f.key === key).label.toLowerCase());

  return (
    <section id="simulator" className="simulator">
      <div className="wrap">
        <div className="intro">
          <h2 id="simulator-title" tabIndex={-1}>Test a customer</h2>
          <p>Move a slider and the estimate updates straight away.</p>
        </div>
        <div className="sim-grid">
          <form onSubmit={(e) => e.preventDefault()} aria-label="Customer details">
            <div className="examples" role="group" aria-label="Example customers">
              {EXAMPLES.map((ex) => (
                <button key={ex.name} type="button" onClick={() => onChange(ex.values)}
                  aria-pressed={!source && FIELDS.every((f) => Number(values[f.key]) === ex.values[f.key])}>{ex.name}</button>
              ))}
            </div>
            {FIELDS.map((f) => (
              <Field key={f.key} field={f} range={ranges[f.key]} value={values[f.key]} onChange={(v) => onChange({ ...values, [f.key]: v })} />
            ))}
          </form>
          <div>
            {source && (
              <p className="banner">{source.customer} actually <strong>{source.churn === 'Yes' ? 'left' : 'stayed'}</strong>. Here is what the model says.</p>
            )}
            {error && (
              <p className="banner bad" role="alert">No new estimate: {error} <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button></p>
            )}
            {valid && !error && !busy && outside.length > 0 && (
              <p className="banner" role="status">The model never saw customers with this value for {outside.join(' or ')}, so treat this estimate as a guess.</p>
            )}
            {!valid && <p className="banner bad" role="status">Fix the highlighted value to get a new estimate.</p>}
            {result ? <Result result={result} stale={!valid || !!error} /> : !error && <p role="status">Estimating…</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
