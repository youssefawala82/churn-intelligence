import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ReactLenis, useLenis } from 'lenis/react';
import { useGSAP } from '@gsap/react';
import { api } from './lib.js';
import Story from './components/Story.jsx';
import Simulator, { EXAMPLES } from './components/Simulator.jsx';
import Records from './components/Records.jsx';

const SECTIONS = [
  ['patterns', 'Patterns'],
  ['simulator', 'Simulator'],
  ['records', 'Records'],
];
const LENIS_OPTIONS = { autoRaf: true, anchors: true, lerp: 0.12 };

function Header({ active }) {
  return (
    <header className="header">
      <a className="wordmark" href="#patterns">
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          {[3, 10, 17].flatMap((y) => [3, 10, 17].map((x) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" className={x === 17 && y === 17 ? 'dot-left' : 'dot-stay'} />
          )))}
        </svg>
        <span>Churn Intelligence</span>
      </a>
      <nav aria-label="Sections">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a>
        ))}
      </nav>
    </header>
  );
}

function Page({ analytics, model, setActive }) {
  const root = useRef(null);
  const lenis = useLenis();
  const [values, setValues] = useState(EXAMPLES[0].values);
  const [source, setSource] = useState(null);

  useGSAP(() => {
    gsap.utils.toArray('main > section').forEach((section) => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => self.isActive && setActive(section.id),
      });
    });
  }, { scope: root });

  // Sections only exist once the data is in, so a link such as #simulator is followed here.
  useEffect(() => {
    if (!lenis) return undefined;
    const go = () => {
      lenis.resize(); // it still holds the height of the loading screen
      ScrollTrigger.refresh();
      const target = location.hash && document.getElementById(location.hash.slice(1));
      if (target) lenis.scrollTo(target, { immediate: true });
    };
    const frame = requestAnimationFrame(go);
    // Fonts, the first estimate and its messages all change the page height after this point.
    let timer;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(), 100);
    });
    observer.observe(root.current);
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); observer.disconnect(); };
  }, [lenis]);

  const openRecord = (record) => {
    setValues({
      Months: record.months,
      Monthly_Bill: record.monthly_bill,
      Complaints: record.complaints,
      Support_Calls: record.support_calls,
    });
    setSource(record);
    lenis?.reset();
    lenis?.scrollTo('#simulator');
    history.replaceState(null, '', '#simulator');
    document.getElementById('simulator-title')?.focus({ preventScroll: true });
  };

  return (
    <div ref={root}>
      <main id="main">
        <Story analytics={analytics} />
        <Simulator
          ranges={model.feature_ranges}
          values={values}
          source={source}
          onChange={(next) => { setValues(next); setSource(null); }}
        />
        <Records customers={analytics.customers} onOpen={openRecord} />
      </main>
      <footer>
        <p>
          Every record here is simulated. Nothing comes from touch Lebanon or its customers, and the patterns show
          association, not cause. Built as a learning project, not for decisions about real people.
        </p>
      </footer>
    </div>
  );
}

function Status({ error, onRetry }) {
  if (!error) {
    return <div className="status" role="status"><p>Loading 5,000 customers…</p></div>;
  }
  return (
    <div className="status" role="alert">
      <h1>The app can’t reach its API</h1>
      <p>{error}</p>
      {import.meta.env.DEV ? (
        <>
          <p>Start the backend from the project folder, then try again:</p>
          <pre><code>python -m uvicorn backend.main:app --reload</code></pre>
        </>
      ) : <p>Wait a moment, then try again.</p>}
      <button type="button" className="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState('patterns');
  const lenis = useLenis(ScrollTrigger.update);

  // Lenis aims jumps from its own record of the scroll position. Sync that with the page just
  // before it handles a link, or a native scroll it missed would throw the target off.
  useEffect(() => {
    if (!lenis) return undefined;
    const sync = (e) => { if (e.target.closest?.('a[href^="#"]')) lenis.reset(); };
    window.addEventListener('click', sync, { capture: true });
    return () => window.removeEventListener('click', sync, { capture: true });
  }, [lenis]);

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([api('/analytics', options), api('/model', options)])
      .then(([analytics, model]) => setData({ analytics, model }))
      .catch((e) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => { setError(''); setAttempt((n) => n + 1); }, []);

  return (
    <>
      <ReactLenis root options={LENIS_OPTIONS} />
      <a className="skip" href="#main">Skip to content</a>
      <Header active={active} />
      {data ? <Page {...data} setActive={setActive} /> : <Status error={error} onRetry={retry} />}
    </>
  );
}
