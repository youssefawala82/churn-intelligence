import React, { useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { useLenis } from 'lenis/react';
import { number, reducedMotion } from '../lib.js';
import { createField } from './field.js';

const STEPS = [
  {
    key: 'complaints', tab: 'Complaints', axis: 'Complaints made', title: 'Complaints are the clearest warning',
    text: (a, z) => <>Of customers who never complained, {a.rate}% left. At five or more complaints it was <strong>{z.rate}%</strong>, though only {number(z.total)} customers got that far.</>,
  },
  {
    key: 'support_calls', tab: 'Support calls', axis: 'Calls to support', title: 'Repeat calls tell a similar story',
    text: (a, z) => <>{a.rate}% of customers who never called support left. Among those who called five times or more, <strong>{z.rate}%</strong> did.</>,
  },
  {
    key: 'tenure', tab: 'Tenure', axis: 'Months subscribed', title: 'The first year is the risky one',
    text: (a, z) => <><strong>{a.rate}%</strong> of customers in their first six months left. Past three years, that falls to {z.rate}%.</>,
  },
  {
    key: 'bills', tab: 'Monthly bill', axis: 'Monthly bill', title: 'Bigger bills matter, but less',
    text: (a, z) => <>Churn climbs from {a.rate}% on bills up to $25 to <strong>{z.rate}%</strong> above $75. It is the gentlest slope of the four.</>,
  },
];

function GroupTable({ step, rows }) {
  return (
    <div className="sr-only"><table>
      <caption>Churn by {step.axis.toLowerCase()}</caption>
      <thead><tr><th>{step.axis}</th><th>Customers</th><th>Left</th><th>Churn rate</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.label}><th>{r.label}</th><td>{r.total}</td><td>{r.churned}</td><td>{r.rate}%</td></tr>)}</tbody>
    </table></div>
  );
}

export default function Story({ analytics }) {
  const { summary } = analytics;
  const root = useRef(null);
  const canvas = useRef(null);
  const [active, setActive] = useState(0);
  const lenis = useLenis();
  const groups = useMemo(() => STEPS.map((s) => ({
    column: analytics.point_keys.indexOf(s.key), rows: analytics[s.key],
  })), [analytics]);

  useGSAP(() => {
    const field = createField(canvas.current, analytics.points, groups);
    const still = reducedMotion();
    const steps = gsap.utils.toArray('.step');
    // One progress value per transition. Their sum is the position in the story, which stays
    // correct when a jump link crosses several transitions at once.
    const moves = steps.slice(1).map(() => ({ value: 0 }));
    const update = () => {
      const position = moves.reduce((sum, m) => sum + m.value, 0);
      field.setPosition(still ? Math.round(position) : position);
      setActive(Math.round(position));
    };

    const media = gsap.matchMedia();
    media.add({ wide: '(min-width: 900px)', narrow: '(max-width: 899.98px)' }, ({ conditions }) => {
      steps.slice(1).forEach((step, i) => {
        gsap.fromTo(moves[i], { value: 0 }, {
          value: 1,
          ease: 'none',
          immediateRender: false,
          onUpdate: update,
          scrollTrigger: {
            trigger: step,
            start: conditions.wide ? 'top 90%' : 'top 100%',
            end: conditions.wide ? 'top 25%' : 'top 60%',
            scrub: still ? true : 0.5,
          },
        });
      });
    });

    if (still) field.setIntro(1);
    else {
      const intro = { value: 0 };
      gsap.to(intro, { value: 1, duration: 1.4, ease: 'power2.out', onUpdate: () => field.setIntro(intro.value) });
    }

    const observer = new ResizeObserver(() => field.resize());
    observer.observe(canvas.current);
    return () => { observer.disconnect(); media.revert(); };
  }, { scope: root, dependencies: [analytics, groups], revertOnUpdate: true });

  const shown = active > 0 ? { step: STEPS[active - 1], rows: groups[active - 1].rows } : null;
  const jump = (i) => {
    const step = root.current.querySelectorAll('.step')[i];
    const wide = window.matchMedia('(min-width: 900px)').matches;
    // On narrow screens the chart sits above the text, so stop below it.
    const offset = wide ? 0 : -root.current.querySelector('.stage').offsetHeight;
    lenis?.reset();
    lenis?.scrollTo(step, { offset });
  };

  return (
    <section id="patterns" className="story" ref={root}>
      <div className="steps">
        <div className="step hero">
          <h1><span className="left-text">{number(summary.churned)}</span> of {number(summary.total_customers)} customers left.</h1>
          <p>Each dot is one simulated telecom customer. Scroll to regroup them and see what the ones who left had in common.</p>
          <dl className="figures">
            <div><dt>Churn rate</dt><dd>{summary.churn_rate}%</dd></div>
            <div><dt>Average bill</dt><dd>${summary.average_bill.toFixed(2)}</dd></div>
            <div><dt>Average tenure</dt><dd>{summary.average_tenure} mo</dd></div>
          </dl>
          <a className="button" href="#simulator">Test a customer</a>
        </div>
        {STEPS.map((step, i) => (
          <div className="step" key={step.key}>
            <h2>{step.title}</h2>
            <p>{step.text(groups[i].rows[0], groups[i].rows.at(-1))}</p>
            <GroupTable step={step} rows={groups[i].rows} />
          </div>
        ))}
      </div>

      <div className="stage">
        <div className="stage-top">
          <div className="tabs" role="group" aria-label="Group customers by">
            {STEPS.map((step, i) => (
              <button key={step.key} type="button" aria-pressed={active === i + 1} onClick={() => jump(i + 1)}>{step.tab}</button>
            ))}
          </div>
          <p className="legend"><span><i className="key-left" />Left</span><span><i className="key-stay" />Stayed</span></p>
        </div>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="axis" aria-hidden="true" style={{ '--columns': shown?.rows.length ?? 1 }}>
          {shown?.rows.map((r) => (
            <div key={r.label}><strong>{r.rate}%</strong><span>{r.label}</span><small>{number(r.total)} customers</small></div>
          ))}
        </div>
        <p className="axis-title" aria-hidden="true">{shown ? `${shown.step.axis}, with the share who left` : ' '}</p>
      </div>
    </section>
  );
}
