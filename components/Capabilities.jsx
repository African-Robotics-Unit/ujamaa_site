// The seven agents (cards with status dots) and the approach (two steps, with one frame from each kind of survey
// under step 01)

function AgentCard({ c }) {
  return (
    <article className="card reveal">
      <div className="card__top">
        <span className="card__kicker mono">{c.kicker}</span>
        {c.live
          ? <span className="status status--live">Live</span>
          : <span className="status status--design">In design</span>}
      </div>
      <h3 className="card__name">{c.name}</h3>
      <p className="card__desc">{c.desc}</p>
    </article>
  );
}

function Capabilities() {
  const caps = [
    { name: 'Tassili', live: true, kicker: '3D farm', desc: "The rock art of the Tassili n'Ajjer plateau in Algeria, painted over thousands of years, keeps a record of herds and daily life in a once-green Sahara. Tassili turns a survey into a 3D farm you can walk through and ask about." },
    { name: 'Bateleur', live: true, kicker: 'Registry', desc: "The bateleur eagle spends its day in flight over the savanna. Bateleur keeps the farm's plant registry, a map of every plant found in a survey with its place and its row." },
    { name: 'Sankofa', live: true, kicker: 'Plant history', desc: "Sankofa is the Akan bird that looks back over its shoulder. Its name means “go back and get it”. Sankofa matches the plants of a later survey to those of an earlier one and keeps the history of each matched plant. In two surveys of blueberry shade tunnels, most grow bags of the first survey were found again in the second." },
    { name: 'Adinkra', live: true, kicker: 'Language', desc: "The Adinkra symbols of the Akan people of Ghana each carry a proverb or an idea. Adinkra answers questions about the farm record in eight languages: English, Afrikaans, isiXhosa, isiZulu, Kiswahili, Hausa, Arabic and Amharic. It runs an open model on a rented cloud GPU that the UJAMAA team operates." },
    { name: 'Spoor', live: false, kicker: 'Localisation', desc: "Spoor is the tracker's trail, the footprints, hoofprints and tyre marks that a Southern African ranger learns to read. Spoor will locate each robot along the rows, including where GPS drops out." },
    { name: 'Azalai', live: false, kicker: 'Navigation', desc: "The azalai is the Tuareg salt caravan that crosses the Sahara on routes held in collective memory. Azalai will plan where a robot drives next, on routes that protect the crops and the soil and keep clear of people working nearby." },
    { name: 'Hapi', live: false, kicker: 'Inputs', desc: "Hapi is the Egyptian god of the Nile flood that carried silt and nutrients to the fields. Hapi will plan water, fertiliser and spray for each plot, setting the dose, the place and the timing in the season." },
  ];
  return (
    <section className="section" id="capabilities" data-screen-label="04 Agents">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">Agents</div>
          <h2 className="title">The seven UJAMAA agents.</h2>
          <p className="head__lede">
            Tassili, Bateleur, Sankofa and Adinkra are live in the app. Spoor, Azalai and Hapi are in design. Each agent takes its name from African history, culture or wildlife.
          </p>
        </div>

        <div className="agents">
          {caps.filter(c => c.live).map(c => <AgentCard key={c.name} c={c} />)}
        </div>
        <div className="agents agents--design">
          {caps.filter(c => !c.live).map(c => <AgentCard key={c.name} c={c} />)}
        </div>
      </div>
    </section>
  );
}

// One frame from each kind of survey, shown beside step 01. Each frame links to the section that shows that kind of
// survey.
const SURVEY_STRIP = [
  { src: 'assets/phone-walk-chillies-640.jpg', cap: 'Phone video · Kenya', to: '#phone',
    alt: 'Frame of the phone video of a chilli plot in Kenya, with a footpath through the crop and trees behind' },
  { src: 'assets/blueberry-row-early-640.jpg', cap: '3D model · Western Cape', to: '#robot',
    alt: 'Render of the 3D model of a blueberry shade tunnel, with the grow bags of one row highlighted in blue' },
  { src: 'assets/render-orchard-lane-640.jpg', cap: '3D model · CitrusFarm dataset', credit: true, to: '#orchards',
    alt: 'Render of the 3D model of an orchard in California, looking along a lane between rows of trees' },
];

function Approach() {
  return (
    <section className="section" id="approach" data-screen-label="03 Approach">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">The approach</div>
          <h2 className="title">The survey-to-3D pipeline and the farm record.</h2>
          <p className="head__lede">
            Each survey of a farm becomes a 3D record. Where the survey has a plant registry, each plant has an identity, and the next survey of the same farm is matched against that record, so plants are found again and the record keeps their history from one visit to the next.
          </p>
        </div>
      </div>

      <div className="wrap">
        <div className="steps">
          <div className="step reveal">
            <div className="step__tag mono">01</div>
            <h4 className="step__name">Surveys and their 3D models.</h4>
            <p className="step__desc">The pipeline builds a 3D model from each survey. The app holds models from three sets of surveys: smartphone surveys of smallholder plots in Kenya, made on foot; two ground-robot surveys of blueberry shade tunnels in the Western Cape, South Africa, with a camera and LiDAR; and the CitrusFarm dataset, recorded by UC Riverside in orchards in California, USA, with a ground robot carrying a camera and LiDAR.</p>
            <div className="strip">
              {SURVEY_STRIP.map((f) => (
                <figure className="strip__item" key={f.src}>
                  <a className="panel strip__media" href={f.to}><img src={f.src} alt={f.alt} loading="lazy" /></a>
                  <figcaption className="strip__cap mono">{f.credit ? <a href="#data-credits">{f.cap}</a> : f.cap}</figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className="step reveal">
            <div className="step__tag mono">02</div>
            <h4 className="step__name">Trees and rows in the 3D models.</h4>
            <p className="step__desc">In the 3D models of the citrus orchards each point records which row it belongs to, and in one of these orchards each point also records its tree, so the row or tree an answer concerns is highlighted in the model. In the 3D model of the second blueberry survey, the row an answer concerns is highlighted.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

window.Capabilities = Capabilities;
window.Approach = Approach;
