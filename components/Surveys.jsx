// Video loops, compare cards, the list of questions under a survey lede, and the two survey sections that follow the
// agents: phone surveys of smallholder plots in Kenya and ground-robot surveys of blueberry shade tunnels in the
// Western Cape.

// Mono tag at the top left of a media panel. The optional second part hides on narrow portrait panels (site.css).
function PanelTag({ tag, more }) {
  return (
    <span className="panel__tag mono">
      <span>{tag}{more && <span className="panel__more">{more}</span>}</span>
    </span>
  );
}

// The questions a visitor can ask of a survey: a mono label and the quoted questions under the lede of each survey
// section (phone, robot and orchards). The constant that holds each list names its sources.
function Questions({ qs }) {
  return (
    <div className="qs">
      <p className="qs__lbl mono">Questions</p>
      <ul className="qs__list">
        {qs.map((q) => <li key={q}>“{q}”</li>)}
      </ul>
    </div>
  );
}

// A muted looping video in a hairline panel. It plays only while it is on screen and the tab is visible. Under reduced
// motion it shows its poster and waits for the play button. The button at the bottom right pauses and plays it. The
// video carries no autoplay attribute, since that attribute makes the browser fetch the whole file at load; play() runs
// once the panel is on screen.
function Loop({ src, poster, className, tag, tagMore, note }) {
  const boxRef = React.useRef(null);
  const vidRef = React.useRef(null);
  const seen = React.useRef(false);
  const reduced = window.useReducedMotion();
  const [on, setOn] = React.useState(!reduced);

  React.useEffect(() => { setOn(!reduced); }, [reduced]);

  React.useEffect(() => {
    const v = vidRef.current;
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
  }, []);

  React.useEffect(() => {
    const v = vidRef.current, box = boxRef.current;
    const sync = () => {
      if (on && seen.current && !document.hidden) {
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        v.pause();
      }
    };
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => { seen.current = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.15 });
      io.observe(box);
    } else {
      seen.current = true;
    }
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [on]);

  return (
    <div className={'panel ' + (className || '')} ref={boxRef}>
      <video ref={vidRef} src={src} poster={poster} muted loop playsInline preload="metadata"
             aria-hidden="true" tabIndex={-1}></video>
      {tag && <PanelTag tag={tag} more={tagMore} />}
      {note && <span className="panel__note mono">{note}</span>}
      <button type="button" className="panel__btn" onClick={() => setOn((v) => !v)}
              aria-label={on ? 'Pause the video' : 'Play the video'}>
        {on
          ? <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="0.5" /><rect x="14" y="5" width="4" height="14" rx="0.5" /></svg>
          : <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" /></svg>}
      </button>
    </div>
  );
}

// A frame of the phone video and the same view of the 3D model, split by a divider. A mouse drags the divider from
// anywhere on the card; a touch drags it from the handle or the knob, so a swipe elsewhere still scrolls the rail and a
// vertical swipe on the handle still scrolls the page. The range input carries keyboard and screen-reader access. Both
// images overhang the card by CMP_BLEED % on each side, which hides the dark edge of the model views; the clip maps the
// divider position into the overhanging image box. The knob stays inside the card at the two ends of the range.
const CMP_BLEED = 2.5;

function Compare({ c }) {
  const [pos, setPos] = React.useState(c.start != null ? c.start : 50);
  const boxRef = React.useRef(null);
  const dragId = React.useRef(null);

  const setFrom = (clientX) => {
    const r = boxRef.current.getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  const onDown = (e) => {
    const onHandle = !!e.target.closest('.cmp__handle, .cmp__knob');
    if (e.pointerType === 'mouse' ? e.button !== 0 : !onHandle) return;
    dragId.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* the drag still follows moves over the card */ }
    setFrom(e.clientX);
    e.preventDefault();
  };
  const onMove = (e) => { if (dragId.current === e.pointerId) setFrom(e.clientX); };
  const onUp = (e) => { if (dragId.current === e.pointerId) dragId.current = null; };
  const p = Math.round(pos);
  const clipRight = 100 - ((pos + CMP_BLEED) / (100 + 2 * CMP_BLEED)) * 100;

  return (
    <figure className="cmp">
      <div className="cmp__box" ref={boxRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <img className="cmp__img cmp__img--top" src={c.photo} alt={c.photoAlt} draggable="false" loading="lazy"
             style={{ clipPath: `inset(0 ${clipRight.toFixed(2)}% 0 0)` }} />
        <img className="cmp__img" src={c.model} alt={c.modelAlt} draggable="false" loading="lazy" />
        <span className={'cmp__lbl cmp__lbl--l mono' + (pos < 22 ? ' is-off' : '')} aria-hidden="true">Phone video</span>
        <span className={'cmp__lbl cmp__lbl--r mono' + (pos > 78 ? ' is-off' : '')} aria-hidden="true">3D model</span>
        <input type="range" className="cmp__range" min="0" max="100" step="1" value={p}
               onChange={(e) => setPos(Number(e.target.value))}
               aria-label={`${c.q}: divider between the phone video and the 3D model`}
               aria-valuetext={`${p} % phone video, ${100 - p} % 3D model`} />
        <div className="cmp__handle" style={{ left: pos + '%' }} aria-hidden="true"></div>
        <span className="cmp__knob" style={{ left: `clamp(22px, ${pos}%, calc(100% - 22px))` }} aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 7l-5 5 5 5" /><path d="M15 7l5 5-5 5" /></svg>
        </span>
      </div>
      <figcaption className="cmp__q">{c.q}</figcaption>
    </figure>
  );
}

// start: the divider position at load, in % of the card from the left. In the rows view the orange row fills the left
// half and the blue row runs down the right edge, so its divider starts near the left edge and both highlighted rows show.
const PHONE_PAIRS = [
  { q: 'The two rows', start: 12, photo: 'assets/phone-rows-photo.jpg', model: 'assets/phone-rows-model.jpg',
    photoAlt: 'Frame of the phone video looking down on two plant rows along a drip line',
    modelAlt: 'The same view of the 3D model, with the two rows highlighted, each in its own colour' },
  { q: 'Every tower planter', photo: 'assets/phone-towers-photo.jpg', model: 'assets/phone-towers-model.jpg',
    photoAlt: 'Frame of the phone video of tower planters in a shade house',
    modelAlt: 'The same view of the 3D model, with every tower planter highlighted, each in its own colour' },
  { q: 'This tower planter', photo: 'assets/phone-tower-photo.jpg', model: 'assets/phone-tower-model.jpg',
    photoAlt: 'Frame of the phone video of a tower planter',
    modelAlt: 'The same view of the 3D model, with this tower planter highlighted' },
  { q: 'This plant', photo: 'assets/phone-plant-photo.jpg', model: 'assets/phone-plant-model.jpg',
    photoAlt: 'Frame of the phone video of a bush beside a ground crop',
    modelAlt: 'The same view of the 3D model, with this plant highlighted' },
];

// The four questions the compare cards answer, in card order. Each asks to be shown what its card highlights. The live
// app holds no plant registry for these plots, so the cards are the source of these questions.
const PHONE_QS = ['Show me the rows along the drip line.', 'Show me every tower planter.', 'Show me this tower planter.',
  'Show me this plant.'];

// Questions the live app answers on the second blueberry survey: the row question (the first frame below and the row
// map of that survey) and the plant count from its plant registry (question bank item B1).
const ROBOT_QS = ['Show me this row.', 'How many plants are there in this field?'];

// Under 1024 px the cards sit in a sideways snap rail with Previous and Next buttons below it
function PhoneSurveys() {
  const railRef = React.useRef(null);
  const reduced = window.useReducedMotion();
  const [ends, setEnds] = React.useState([true, false]);

  const measure = React.useCallback(() => {
    const r = railRef.current;
    if (!r) return;
    const atStart = r.scrollLeft < 4;
    const atEnd = r.scrollLeft + r.clientWidth > r.scrollWidth - 4;
    setEnds((e) => (e[0] === atStart && e[1] === atEnd ? e : [atStart, atEnd]));
  }, []);

  React.useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const step = (dir) => {
    const r = railRef.current;
    const cards = Array.from(r.children);
    const pad = parseFloat(getComputedStyle(r).scrollPaddingLeft) || 0;
    const x = r.scrollLeft + pad;
    let i = cards.findIndex((el) => el.offsetLeft >= x - 4);
    if (i < 0) i = cards.length - 1;
    const j = Math.max(0, Math.min(cards.length - 1, i + dir));
    r.scrollTo({ left: cards[j].offsetLeft - pad, behavior: reduced ? 'auto' : 'smooth' });
  };

  return (
    <section className="section phone" id="phone" data-screen-label="05 Phone surveys">
      <div className="wrap">
        <div className="feature">
          <div className="feature__text reveal">
            <div className="eyebrow">Smallholder plots in Kenya</div>
            <h2 className="title">Phone surveys of smallholder plots.</h2>
            <p className="feature__lede">
              The plots were surveyed on foot with a phone, and UJAMAA builds a 3D model of a plot from its phone video. Each card answers one of the questions below in a 3D model, with the rows along a drip line, the tower planters in a shade house, one tower planter or one plant highlighted. Drag the divider on a card to compare a frame of the phone video with the same view of the 3D model.
            </p>
            <Questions qs={PHONE_QS} />
          </div>
          <div className="panel panel--tall feature__media reveal">
            <img src="assets/phone-walk.jpg" loading="lazy"
                 alt="Frame of the phone video walking a smallholder plot in Kenya, with drip lines running through dry grass toward a line of trees" />
            <PanelTag tag="Phone video" more=" · smallholder plot, Kenya" />
          </div>
        </div>
      </div>

      <div className="bleed">
        <div className="cmp-rail reveal" ref={railRef} onScroll={measure}
             role="group" aria-label="Phone video frames and the same views of the 3D model">
          {PHONE_PAIRS.map((c) => <Compare key={c.q} c={c} />)}
        </div>
        <div className="rail-nav">
          <button type="button" aria-label="Previous card" disabled={ends[0]} onClick={() => step(-1)}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="M11 5l-7 7 7 7" /></svg>
          </button>
          <button type="button" aria-label="Next card" disabled={ends[1]} onClick={() => step(1)}>
            <window.Arrow />
          </button>
        </div>
      </div>
    </section>
  );
}

function RobotSurveys() {
  return (
    <section className="section robot" id="robot" data-screen-label="06 Robot surveys">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">Blueberry shade tunnels, Western Cape, South Africa</div>
          <h2 className="title">Robot surveys of blueberry shade tunnels.</h2>
          <p className="head__lede">
            A ground robot with a camera and LiDAR surveyed the shade tunnels twice. The blueberry bushes grow in bags along the rows, the plant registry places each grow bag in its row, and most grow bags of the first survey were found again in the second. In the 3D model of the second survey, the row an answer concerns is highlighted.
          </p>
          <Questions qs={ROBOT_QS} />
        </div>
      </div>

      <div className="bleed">
        <div className="bb-grid reveal">
          <div className="panel">
            <img src="assets/blueberry-row-lit.jpg" alt="Render of the 3D model of the second survey, with the grow bags of one row highlighted in blue" loading="lazy" />
            <PanelTag tag="Second survey · one row highlighted" />
          </div>
          <div className="panel">
            <img src="assets/blueberry-tunnel.jpg" alt="Render of the 3D model of a blueberry shade tunnel, looking down the lane between two rows of grow bags" loading="lazy" />
            <PanelTag tag="3D model · blueberry shade tunnel" />
          </div>
        </div>
      </div>
    </section>
  );
}

window.PanelTag = PanelTag;
window.Questions = Questions;
window.Loop = Loop;
window.Compare = Compare;
window.PhoneSurveys = PhoneSurveys;
window.RobotSurveys = RobotSurveys;
