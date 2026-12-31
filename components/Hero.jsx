// Top nav, hero, and the small pieces shared by every section (arrow icon, divider, fade-up on scroll)

function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="M13 5l7 7-7 7" /></svg>
  );
}

// Two hairlines with a centred mark of 3 x 3 dots
function Divider() {
  const dots = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) dots.push(<circle key={r * 3 + c} cx={2.5 + c * 5} cy={2.5 + r * 5} r="1.15" />);
  return (
    <div className="divider" aria-hidden="true">
      <span className="divider__mark"><svg viewBox="0 0 15 15" fill="#6f6a62">{dots}</svg></span>
    </div>
  );
}

// Fade-up on scroll: each .reveal element below the first screen gets .is-in when it scrolls into view. Elements on
// the first screen at load show at once with no fade, and under reduced motion the CSS shows every element at once.
function useReveal() {
  React.useLayoutEffect(() => {
    const els = Array.from(document.querySelectorAll('.reveal'));
    const shown = (el) => el.classList.add('is-in', 'is-instant');
    if (!('IntersectionObserver' in window)) { els.forEach(shown); return; }
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const later = els.filter(el => { if (el.getBoundingClientRect().top < vh) { shown(el); return false; } return true; });
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    later.forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);
}

function Nav() {
  return (
    <header className="nav" data-screen-label="Nav">
      <div className="nav__inner">
        <a href="#top" className="nav__brand">
          <span>UJAMAA</span>
          <span className="lock">UCT · AFRICAN ROBOTICS UNIT</span>
        </a>
        <nav className="nav__links">
          <a href="#approach">Approach</a>
          <a href="#capabilities">Agents</a>
          <a href="#phone">Surveys</a>
          <a href="#orchards">Orchards</a>
          <a href="#team">Team</a>
        </nav>
        <a href="https://live.ujamaa.ai/app/" className="nav__cta btn btn--primary btn--sm">
          Open the live app
          <span className="btn__sq"><Arrow /></span>
        </a>
      </div>
    </header>);
}

// Hero: the fly-through of the 3D model of a citrus orchard (CitrusFarm dataset) opens the page at the top, then the
// eyebrow, headline, lede and the live-app button, then two phone loops beside the robot loop, then the meta
// grid. Under 760 px the loops move up to sit under the headline (site.css). The headline and the lede are set word
// for word as Paul approved them.
function Hero() {
  return (
    <section className="hero" id="top" data-screen-label="01 Hero">
      <div className="hero__stage">
        <window.PointField />
      </div>

      <div className="hero__head">
        <h1 className="hero__headline reveal">
          Interactive and queryable 3D models of farms that answer in local languages.
        </h1>
      </div>

      <div className="hero__copy">
        <p className="hero__lede reveal">
          UJAMAA (Unified Joint Agricultural Modelling with Artificial intelligence Agents) aims to help African farmers make decisions about their farms, with a digital twin built from a survey by a ground robot or a phone in which every plant is identified and matched from one survey to the next. A question about the farm in English, Afrikaans, isiXhosa, isiZulu, Kiswahili, Hausa, Arabic or Amharic is answered in that language and in the 3D model itself, which the farmer can explore to see the visual evidence and the comparisons across plants, rows and surveys.
        </p>
      </div>
      <div className="hero__cta reveal">
        <a className="btn btn--primary" href="https://live.ujamaa.ai/app/">
          Open the live app
          <span className="btn__sq"><Arrow /></span>
        </a>
      </div>

      <div className="hero__media reveal">
        <window.Loop className="hero__tall hero__tall--a panel--tall" src="assets/hero-chillies.mp4" poster="assets/hero-chillies-poster.jpg"
                     tag="3D model · phone" tagMore=" · Kenya" note="Where are the red chillies? Show me." />
        <window.Loop className="hero__wide" src="assets/blueberry-row.mp4" poster="assets/blueberry-row-poster.jpg"
                     tag="3D model · ground robot · Western Cape" />
        <window.Loop className="hero__tall hero__tall--b panel--tall" src="assets/phone-rows.mp4" poster="assets/phone-rows-poster.jpg"
                     tag="3D model · phone" tagMore=" · Kenya" />
      </div>

      <div className="hero__meta reveal">
        <div className="mono">Host lab<span>UCT African Robotics Unit</span></div>
        <div className="mono">Member of<span><a href="https://www.aicfoodsecurity.org" target="_blank" rel="noopener noreferrer">AI Collaborative: Food Security</a></span></div>
        <div className="mono">Surveys<span>Smallholder plots in Kenya · Blueberry shade tunnels, Western Cape, South Africa · Citrus orchards, California, USA, recorded by UC Riverside (<a href="#data-credits">CitrusFarm dataset</a>) · Apple orchard row (<a href="#data-credits">Fuji-SfM dataset</a>)</span></div>
        <div className="mono">Live app<span><a href="https://live.ujamaa.ai/app/">live.ujamaa.ai</a></span></div>
      </div>
    </section>);
}

window.Arrow = Arrow;
window.Divider = Divider;
window.useReveal = useReveal;
window.Nav = Nav;
window.Hero = Hero;
