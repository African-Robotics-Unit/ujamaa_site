// Team (host, affiliations and publications), call to action and footer

// One paper in the Team section's publication list: the title links to the paper's DOI and opens in a new tab, then
// the authors, then the venue and year in mono.
function Publication({ href, title, authors, venue }) {
  return (
    <li className="pub">
      <a className="pub__title" href={href} target="_blank" rel="noopener noreferrer">
        {title}{' '}<span className="affil__go" aria-hidden="true">↗</span>
      </a>
      <div className="pub__authors">{authors}</div>
      <div className="pub__venue mono">{venue}</div>
    </li>
  );
}

function Team() {
  return (
    <section className="section" id="team" data-screen-label="09 Team">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">The team</div>
          <h2 className="title">Researchers and engineers at the African Robotics Unit.</h2>
          <p className="head__lede">
            UJAMAA is hosted by the African Robotics Unit at the University of Cape Town.
          </p>
        </div>

        <div className="affil-row reveal">
          <div className="affil">
            <div className="affil__name">UCT</div>
            <div className="affil__sub mono">University of Cape Town · host</div>
          </div>
          <a className="affil affil--link" href="https://www.aicfoodsecurity.org" target="_blank" rel="noopener noreferrer">
            <div className="affil__name">AI Collaborative <span className="affil__go" aria-hidden="true">↗</span></div>
            <div className="affil__sub mono">Food Security · member</div>
          </a>
        </div>

        <div className="pubs reveal" id="publications">
          <h3 className="pubs__head mono">Publications</h3>
          {/* The team's published papers, newest first, with titles as published. The IEEE and Frontiers DOIs open the
              publisher's page. SATNAC 2026 has no online proceedings, so the SATNAC paper links its arXiv DOI. */}
          <ol className="pubs__list">
            <Publication
              href="https://doi.org/10.48550/arXiv.2612.11650"
              title="From Words to Rows: Prompt-Conditioned Real-Time Semantic Mapping for Agricultural Robots"
              authors="Travimadox Webb, Paul Amayo and Talifhani Nemaangani"
              venue="Southern Africa Telecommunication Networks and Applications Conference (SATNAC) · 2026"
            />
            <Publication
              href="https://doi.org/10.1109/ICRA57385.2026.11695996"
              title="Language Enabled Hierarchical Scene Graphs For Precision Agriculture Autonomy"
              authors="Adam Mukuddem, Adam Speed-Andrews and Paul Amayo"
              venue="IEEE International Conference on Robotics and Automation (ICRA) · 2026"
            />
            <Publication
              href="https://doi.org/10.3389/frobt.2026.1732004"
              title="Osiris++: hierarchical representations for robotic-enabled precision agriculture"
              authors="Adam Mukuddem, Adam Speed-Andrews, Thabisa Maweni, Imannuel Nanyaro, Ritvik Sojen, Venny Hsiao and Paul Amayo"
              venue="Frontiers in Robotics and AI · 2026"
            />
            <Publication
              href="https://doi.org/10.1109/ICRA57147.2024.10610723"
              title="Osiris: Building Hierarchical Representations for Agricultural Environments"
              authors="Adam Mukuddem and Paul Amayo"
              venue="IEEE International Conference on Robotics and Automation (ICRA) · 2024"
            />
          </ol>
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="section cta" id="contact" data-screen-label="10 CTA">
      <div className="wrap">
        <div className="head reveal">
          <div className="eyebrow">Explore the work</div>
          <h2 className="title">
            3D farms and an assistant in eight languages.
          </h2>
          <p className="cta__body">
            The live app holds the 3D farms, the plant registry, the plant histories and the assistant. The code for the survey-to-3D pipeline, the app and the language assistant will be released as open source with a quickstart guide, and this page will link it on release.
          </p>
        </div>
        {/* The team's contact link goes in this row and in the footer's People column once the contact address is set. */}
        <div className="cta__row reveal">
          <a className="btn btn--primary" href="https://live.ujamaa.ai/app/">
            Open the live app
            <span className="btn__sq"><window.Arrow /></span>
          </a>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer" data-screen-label="Footer">
      <div className="wrap">
        <div className="footer__top">
          <div>
            <div className="footer__brand">UJAMAA</div>
            <div className="footer__tag">A research programme of the African Robotics Unit, University of Cape Town.</div>
          </div>
          <div className="footer__cols">
            <div>
              <h5>Project</h5>
              <ul>
                <li><a href="#context">Context</a></li>
                <li><a href="#approach">Approach</a></li>
                <li><a href="#capabilities">Agents</a></li>
                <li><a href="#phone">Surveys</a></li>
                <li><a href="#orchards">Orchards</a></li>
              </ul>
            </div>
            <div>
              <h5>People</h5>
              <ul>
                <li><a href="#team">Team</a></li>
                <li><a href="#team">Affiliations</a></li>
              </ul>
            </div>
            <div>
              <h5>Links</h5>
              <ul>
                <li><a href="https://live.ujamaa.ai/app/">Live app</a></li>
              </ul>
            </div>
          </div>
        </div>
        {/* The CitrusFarm and Fuji-SfM licences each ask for a credit that names the dataset, its citation and licence,
            and states the changes. The Fuji-SfM readme asks that both of its papers are cited. */}
        <div className="credits" id="data-credits">
          <h5 className="mono">Data credits</h5>
          <p>
            The citrus surveys come from the CitrusFarm dataset of the University of California, Riverside (UCR): Teng et al. 2023, "Multimodal Dataset for Localization, Mapping and Crop Monitoring in Citrus Tree Farms", International Symposium on Visual Computing (<a href="https://github.com/UCR-Robotics/Citrus-Farm-Dataset">github.com/UCR-Robotics/Citrus-Farm-Dataset</a>), licensed under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Changes: UJAMAA built 3D models from the dataset and rendered the citrus views on this page. The models and views are shared under the same licence.
          </p>
          <p style={{ marginTop: '12px' }}>
            The apple orchard row comes from the Fuji-SfM dataset of the Universitat de Lleida and the Universitat Politècnica de Catalunya: Gené-Mola, Sanz-Cortiella, Rosell-Polo, Morros, Ruiz-Hidalgo, Vilaplana and Gregorio 2020, Computers and Electronics in Agriculture 169, 105165, and Gené-Mola et al. 2020, Data in Brief 30, 105591 (<a href="https://doi.org/10.5281/zenodo.3712808">doi.org/10.5281/zenodo.3712808</a>), licensed under <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a> for research and educational use. Changes: UJAMAA built 3D models from the photographs, rendered the apple views on this page and highlighted counted apples in them. These views are shared under the same licence.
          </p>
        </div>
        <div className="footer__meta mono">
          <span>© 2026 UJAMAA · University of Cape Town</span>
          <span>Rondebosch · Western Cape · South Africa</span>
        </div>
      </div>
    </footer>
  );
}

window.Team = Team;
window.CTA = CTA;
window.Footer = Footer;
