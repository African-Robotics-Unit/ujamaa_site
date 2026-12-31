// The agents (cards with a kicker, the live agents in the first grid and the agents in design in the second) and the
// approach (two steps, with one frame from each kind of survey under step 01)

function AgentCard({ c }) {
  return (
    <article className="card reveal">
      <div className="card__top">
        <span className="card__kicker mono">{c.kicker}</span>
      </div>
      <h3 className="card__name">{c.name}</h3>
      <p className="card__desc">{c.desc}</p>
    </article>
  );
}

function Capabilities() {
  const caps = [
    { name: 'Tassili', live: true, kicker: '3D farm', desc: "The rock art of the Tassili n'Ajjer plateau in Algeria, painted over thousands of years, keeps a record of herds and daily life in a once-green Sahara. Tassili turns a survey into a 3D farm you can walk through and ask about." },
    { name: 'Bateleur', live: true, kicker: 'Plant map', desc: "The bateleur eagle spends its day in flight over the savanna. Bateleur maps every plant found in a survey, with its place and its row." },
    { name: 'Sankofa', live: true, kicker: 'Plant history', desc: "Sankofa is the Akan bird that looks back over its shoulder. Its name means “go back and get it”. Sankofa matches the plants of a later survey to those of an earlier one and keeps the history of each plant. In the blueberry shade tunnels it matches the bushes in their grow bags from one survey to the next." },
    { name: 'Adinkra', live: true, kicker: 'Language', desc: "The Adinkra symbols of the Akan people of Ghana each carry a proverb or an idea. Adinkra answers questions about the farm asked in English, Afrikaans, isiXhosa, isiZulu, Kiswahili, Hausa, Arabic or Amharic. The answer comes in the language of the question and in the 3D model, where the plants, trees or rows it concerns are highlighted." },
    { name: 'Spoor', live: false, kicker: 'Localisation', desc: "Spoor is the tracker's trail, the footprints, hoofprints and tyre marks that a Southern African ranger learns to read. Spoor will locate each robot along the rows, including where GPS drops out." },
    { name: 'Azalai', live: false, kicker: 'Navigation', desc: "The azalai is the Tuareg salt caravan that crosses the Sahara on routes held in collective memory. Azalai will plan where a robot drives next, on routes that protect the crops and the soil and keep clear of people working nearby." },
    { name: 'Hapi', live: false, kicker: 'Inputs', desc: "Hapi is the Egyptian god of the Nile flood that carried silt and nutrients to the fields. Hapi will plan water, fertiliser and spray for each plot, setting the dose, the place and the timing in the season." },
  ];
  return (
    <section className="section" id="capabilities" data-screen-label="04 Agents">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">Agents</div>
          <h2 className="title">The UJAMAA agents.</h2>
          <p className="head__lede">
            Each agent does one job on the farm and takes its name from African history, culture or wildlife. In the live app, Tassili builds the 3D farm, Bateleur maps each plant, Sankofa keeps each plant's history and Adinkra answers questions in eight languages. Spoor, Azalai and Hapi will locate robots along the rows, plan their routes, and set the water, fertiliser and spray for each plot.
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
          <h2 className="title">3D models of the farm and the history of each plant.</h2>
          <p className="head__lede">
            UJAMAA turns each survey of a farm into a 3D model in which every plant is identified. A later survey of the farm is matched to the earlier ones, so the history of each plant is kept from one survey to the next.
          </p>
        </div>
      </div>

      <div className="wrap">
        <div className="steps">
          <div className="step reveal">
            <div className="step__tag mono">01</div>
            <h4 className="step__name">Surveys and their 3D models.</h4>
            <p className="step__desc">UJAMAA builds a 3D model of a farm from a phone video taken on a walk through it, or from a ground robot that drives along the rows with a camera and LiDAR. The frames below come from smallholder plots in Kenya, blueberry shade tunnels in the Western Cape, South Africa, and citrus orchards in California recorded by UC Riverside for its CitrusFarm dataset.</p>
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
            <p className="step__desc">Each row and each tree is identified in the 3D model, so the row or tree a question asks about is highlighted in it. In the citrus orchard, a question about the tree in front of the viewer highlights that tree, and a request to group the trees by row highlights each row in its own colour.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

window.Capabilities = Capabilities;
window.Approach = Approach;
