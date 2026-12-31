// The name (the acronym expansion and its two cards, after the survey sections) and the context (the first section
// after the hero)

function Etymology() {
  return (
    <section className="section" id="name" data-screen-label="08 Name">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">The name</div>
          <div className="name__word">
            UJAMAA
          </div>
          <h2 className="name__title">
            Unified Joint Agricultural Modelling with Artificial intelligence Agents.
          </h2>
        </div>
        <div className="pillars">
          <article className="card reveal">
            <div className="card__top"><span className="card__label mono">01</span></div>
            <h3 className="card__name">Modelling</h3>
            <p className="card__desc">A survey of a farm becomes a 3D model. In the citrus orchard models and the model of the second blueberry survey each point records its row, and in one citrus orchard each point also records its tree. The farm record keeps the history of each plant found again in a later survey.</p>
          </article>
          <article className="card reveal">
            <div className="card__top"><span className="card__label mono">02</span></div>
            <h3 className="card__name">Agents</h3>
            <p className="card__desc">UJAMAA has seven agents. Four are live in the app: the 3D farm, the plant registry, the plant history across surveys and an assistant that answers questions about the farm record in eight languages. The other three, for localisation, navigation and inputs, are in design.</p>
          </article>
        </div>
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section className="section" id="context" data-screen-label="02 Context">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">The context</div>
          <h2 className="title">
            Agriculture and food security in Africa.
          </h2>
        </div>
        <div className="figures reveal">
          <div className="figure">
            <div className="figure__num">60<span style={{fontSize: '0.55em'}}>%</span></div>
            <div className="figure__lbl mono">of the continent's workforce is employed in agriculture</div>
          </div>
          <div className="figure">
            <div className="figure__num">65<span style={{fontSize: '0.55em'}}>%</span></div>
            <div className="figure__lbl mono">of the world's uncultivated arable land is in Africa</div>
          </div>
          <div className="figures__text">
            <p>Food reserves are exposed to swings in the weather and to the effects of climate change.</p>
            <p>To meet rising food needs, the productivity of the agricultural sector must increase.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

window.Etymology = Etymology;
window.Problem = Problem;
