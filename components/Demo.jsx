// Orchards panel: renders of the orchard 3D models, each with the answer to one question highlighted, a progress bar,
// a thumbnail rail, arrows and a pause button. It advances every 6 s while it is on screen. On its own it pauses on
// hover, on keyboard focus inside the panel (other than the pause button) and under reduced motion; once the pause
// button is pressed, the button alone decides. The caption is announced to screen readers only while the panel is
// paused. Each frame carries its question, the reply in words on the chip, its alt text, and its orchard's panel label
// and credit; the label on the frame and the credit under the panel follow the frame on screen.

const CITRUS = { label: 'Citrus orchard · 3D model', credit: 'CitrusFarm dataset, UC Riverside' };
const APPLE = { label: 'Apple orchard · 3D model', credit: 'Fuji-SfM dataset, Universitat de Lleida' };

// The citrus frames come from different lanes of one orchard and the apple frames from one orchard row. The thumbnail
// rail holds six frames before the thumbnails get small. The apple citation and licence are in the footer's data
// credits (Sections.jsx).
const DEMO_FRAMES = [
  { ...CITRUS, src: 'assets/orchard-tree-front.jpg', thumb: 'assets/orchard-tree-front-thumb.jpg',
    q: 'Which tree is in front of me? Show me.', chip: 'Highlighted the tree in front of you',
    alt: 'Render of the 3D model of a citrus orchard in California, with the tree in front of the viewer highlighted' },
  { ...CITRUS, src: 'assets/orchard-row.jpg', thumb: 'assets/orchard-row-thumb.jpg',
    q: 'Show me this row.', chip: 'Highlighted this row',
    alt: 'Render of the 3D model of a citrus orchard in California, with the row beside the viewer highlighted' },
  { ...CITRUS, src: 'assets/render-rows-lit.jpg', thumb: 'assets/render-rows-lit-thumb.jpg',
    q: 'Group the trees by row.', chip: 'Highlighted each row in its own colour',
    alt: 'Render of the 3D model of a citrus orchard in California, with each row of trees highlighted in its own colour' },
  { ...CITRUS, src: 'assets/render-orchard-lit.jpg', thumb: 'assets/render-orchard-lit-thumb.jpg',
    q: 'Show me the whole orchard.', chip: 'Highlighted every tree',
    alt: 'Render of the 3D model of a citrus orchard in California, with the trees of the orchard highlighted' },
  { ...APPLE, src: 'assets/apple-orchard-1.jpg', thumb: 'assets/apple-orchard-1-thumb.jpg',
    q: 'How many apples are on these trees?', chip: 'Counted apples highlighted',
    alt: 'Render of the 3D model of an apple orchard row, with each counted apple highlighted' },
  { ...APPLE, src: 'assets/apple-orchard-2.jpg', thumb: 'assets/apple-orchard-2-thumb.jpg',
    q: 'Count the apples on this row.', chip: 'Counted apples highlighted',
    alt: 'Render of the 3D model of an apple orchard row, with each counted apple highlighted' },
];

// The questions under the lede: the questions of the four citrus frames, the fruit count on the citrus orchard whose
// oranges were counted on each tree, and the apple count of the apple frames.
const ORCHARD_QS = ['Which tree is in front of me? Show me.', 'Show me this row.', 'Group the trees by row.',
  'Show me the whole orchard.', 'Which tree has the most oranges?', 'How many apples are on this tree?'];

function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = React.useState(() => window.matchMedia ? window.matchMedia(query).matches : false);
  React.useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setReduced(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', on); else mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', on); else mq.removeListener(on); };
  }, []);
  return reduced;
}

function Demo() {
  const n = DEMO_FRAMES.length;
  const [idx, setIdx] = React.useState(0);
  const [hover, setHover] = React.useState(false);
  const [focus, setFocus] = React.useState(false);
  const [user, setUser] = React.useState(null);   // null until the pause button is pressed, then true (play) or false
  const [seen, setSeen] = React.useState(false);
  const panelRef = React.useRef(null);
  const reduced = useReducedMotion();
  const wants = user === null ? !(hover || focus || reduced) : user;
  const running = wants && seen;
  const go = (i) => setIdx(((i % n) + n) % n);
  const f = DEMO_FRAMES[idx];

  React.useEffect(() => {
    const el = panelRef.current;
    if (!('IntersectionObserver' in window)) { setSeen(true); return; }
    const io = new IntersectionObserver((es) => setSeen(es[es.length - 1].isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section className="section demo" id="orchards" data-screen-label="07 Orchards">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">Citrus and apple orchards</div>
          <h2 className="title">3D models of fruit orchards.</h2>
          <p className="head__lede">UC Riverside recorded the citrus orchards in California for its public CitrusFarm dataset with a ground robot carrying a camera and LiDAR. In the 3D models UJAMAA built from the dataset each row of trees is identified, in the citrus orchard shown here each tree is identified as well, and in another of the orchards the oranges on each tree are counted from the camera views. In a row of apple trees from the Fuji-SfM dataset, the apples are counted in 3D models built from photographs of both sides of the row.</p>
          <window.Questions qs={ORCHARD_QS} />
        </div>
      </div>

      <div className="bleed">
        <div className="demo__panel reveal" ref={panelRef}
             onMouseEnter={() => setHover(true)}
             onMouseLeave={() => setHover(false)}
             onFocus={(e) => setFocus(!e.target.closest('.demo__btn'))}
             onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false); }}>
          <div className="demo__box">
            <div className="demo__main">
              {DEMO_FRAMES.map((d, i) => (
                <img key={d.src} src={d.src} className={i === idx ? 'is-on' : ''}
                     alt={i === idx ? d.alt : ''}
                     aria-hidden={i === idx ? undefined : 'true'} />
              ))}
              <div className="demo__label mono"><i aria-hidden="true"></i>{f.label}</div>
              <div className="demo__foot" aria-live={running ? 'off' : 'polite'}>
                <div className="demo__q">
                  <span className="demo__quote">“{f.q}”</span>
                  <span className="demo__chip">{f.chip}</span>
                </div>
              </div>
              <button type="button" className="panel__btn demo__btn" onClick={() => setUser(!running)}
                      aria-label={running ? 'Pause the frames' : 'Play the frames'}>
                {running
                  ? <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="0.5" /><rect x="14" y="5" width="4" height="14" rx="0.5" /></svg>
                  : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>}
              </button>
              <div className="demo__bar" aria-hidden="true">
                <div key={idx} className={'demo__fill' + (reduced && user !== true ? ' is-static' : '')}
                     style={{ animationPlayState: running ? 'running' : 'paused' }}
                     onAnimationEnd={() => go(idx + 1)}></div>
              </div>
            </div>
            <div className="demo__rail">
              {DEMO_FRAMES.map((d, i) => (
                <button key={d.thumb} type="button" className={'demo__thumb' + (i === idx ? ' is-on' : '')}
                        aria-label={`${d.q} (${d.chip})`} aria-current={i === idx ? 'true' : undefined}
                        onClick={() => go(i)}>
                  <img src={d.thumb} alt="" />
                </button>
              ))}
            </div>
          </div>
          <button type="button" className="demo__arrow demo__arrow--prev" aria-label="Previous frame" onClick={() => go(idx - 1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="M11 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" className="demo__arrow demo__arrow--next" aria-label="Next frame" onClick={() => go(idx + 1)}>
            <window.Arrow />
          </button>
        </div>
        <p className="demo__cap"><a href="#data-credits">{f.credit}</a></p>
      </div>
    </section>
  );
}

window.useReducedMotion = useReducedMotion;
window.Demo = Demo;
