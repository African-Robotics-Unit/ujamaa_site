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
            <p className="card__desc">UJAMAA builds an interactive and queryable 3D model of a farm from a survey by a ground robot or a phone. Each plant, tree and row is identified in the model, and each plant is matched from one survey to the next so that its history is kept.</p>
          </article>
          <article className="card reveal">
            <div className="card__top"><span className="card__label mono">02</span></div>
            <h3 className="card__name">Agents</h3>
            <p className="card__desc">UJAMAA is built from AI agents, and each agent does one job. In the app, the agents build the 3D farm, map each plant, keep each plant's history and answer questions in eight languages. Further agents will locate robots along the rows, plan their routes, and set the water, fertiliser and spray for each plot.</p>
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
