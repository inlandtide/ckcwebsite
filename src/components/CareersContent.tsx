import { type ReactNode } from "react";
import { Link } from "wouter";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

const plantForemanEmail = "mailto:info@ckcwoodworks.com?subject=Plant%20Foreman";

export default function CareersContent({ shopImage }: { shopImage: ReactNode }) {
  return (
    <>
      <section className="page-hero page-hero--careers careers-feature">
        <div className="page-hero__copy">
          <p className="careers-hiring-label">Careers at CKC <span>Now hiring</span></p>
          <h1>Plant<br /><em>Foreman.</em></h1>
          <p>Lead the floor. Set the standard. We’re seeking a hands-on leader to run daily production at our St. Louis commercial woodshop.</p>
          <div className="careers-feature__actions">
            <a href={plantForemanEmail} className="button button--olive">Apply for this role <ArrowUpRight aria-hidden="true" /></a>
            <a href="#plant-foreman" className="text-link">Explore the role <ArrowDownRight aria-hidden="true" /></a>
          </div>
        </div>
        <figure className="page-hero__image">{shopImage}<figcaption>Inside the CKC shop / St. Louis</figcaption></figure>
      </section>
      <div className="section-rule" aria-hidden="true" />

      <dl className="careers-role-facts">
        <div><dt>Position</dt><dd>Full-time · On-site</dd></div>
        <div><dt>Schedule</dt><dd>Monday–Thursday<br />Four 10-hour shifts</dd></div>
        <div><dt>Location</dt><dd>St. Louis, Missouri</dd></div>
        <div><dt>Reports to</dt><dd>President</dd></div>
      </dl>
      <div className="section-rule" aria-hidden="true" />

      <section id="plant-foreman" className="careers-role section-shell" aria-labelledby="plant-foreman-heading">
        <div className="careers-role__body">
          <p className="eyebrow">Featured opportunity</p>
          <h2 id="plant-foreman-heading">Lead daily<br /><em>production.</em></h2>
          <p className="careers-role__intro">Since 1978, CKC has built commercial millwork, custom cabinetry, casework, and architectural woodwork. As Plant Foreman, you’ll lead our cabinet makers and shop personnel, oversee the facility and equipment, and keep every job built to standard and on schedule.</p>

          <section className="careers-role__section" aria-labelledby="foreman-responsibilities">
            <h3 id="foreman-responsibilities">What you’ll oversee</h3>
            <div className="careers-duty">
              <h4>Production & crew leadership</h4>
              <ul>
                <li>Assign daily work around project schedules, crew skills, and shipping deadlines. Keep jobs moving from machining through assembly, finishing, and staging.</li>
                <li>Review blueprints, shop drawings, cut lists, and work orders. Resolve buildability questions before work reaches the benches.</li>
                <li>Coordinate with the President, project managers, and CNC programming. Track labor progress and job readiness while mentoring newer cabinet makers.</li>
                <li>Inspect work against AWI and QCP standards, including joinery, tolerances, veneers, laminates, solid-surface work, and finishes.</li>
              </ul>
            </div>
            <div className="careers-duty">
              <h4>Equipment & facility</h4>
              <ul>
                <li>Oversee CNC panel-processing machines, saws, edgebanders, sanders, dust collection, compressors, and finishing systems.</li>
                <li>Manage preventive maintenance, tooling and blade wear, and outside repairs to limit downtime.</li>
                <li>Coordinate materials and consumables with purchasing. Oversee receiving, staging, packaging, and loading to prevent transit damage.</li>
              </ul>
            </div>
            <div className="careers-duty">
              <h4>Safety & shop standards</h4>
              <p>Maintain a respectful, productive union shop floor. Enforce OSHA and shop-safety practices for PPE, machine guarding, lockout/tagout, forklifts, dust, and finishing. Take ownership of daily facility checks and opening or closing routines.</p>
            </div>
          </section>

          <section className="careers-role__section" aria-labelledby="foreman-experience">
            <h3 id="foreman-experience">What you’ll bring</h3>
            <ul className="careers-qualifications">
              <li>Five or more years in commercial architectural millwork, custom cabinetry, or casework fabrication, including at least two years leading a shop crew or serving as a foreman.</li>
              <li>Strong ability to read architectural drawings, shop drawings, and cut lists, and work to AWI and QCP quality standards.</li>
              <li>Practical knowledge of woodworking machinery, CNC workflows, laminating, veneering, solid surface, and finishing.</li>
              <li>Experience managing equipment maintenance, facility upkeep, and OSHA safety practices in a production shop.</li>
              <li>Familiarity with union shops and Mid-America Carpenters standards is a strong plus.</li>
            </ul>
          </section>
        </div>

        <aside id="apply-plant-foreman" className="careers-apply" aria-labelledby="foreman-apply-heading">
          <p className="eyebrow">Plant Foreman</p>
          <h2 id="foreman-apply-heading">Join the<br /><em>CKC shop.</em></h2>
          <p>Send your resume or a short summary of your commercial woodworking and leadership experience.</p>
          <div className="careers-apply__subject"><span>Email subject</span><strong>Plant Foreman</strong></div>
          <a href={plantForemanEmail} className="button button--bone">Apply by email <ArrowUpRight aria-hidden="true" /></a>
          <a className="careers-apply__email" href={plantForemanEmail}>info@ckcwoodworks.com</a>
          <address>1750 Salzman Ave<br />St. Louis, Missouri 63133</address>
          <Link className="careers-apply__contact" href="/contact">Questions about the role? <ArrowUpRight aria-hidden="true" /></Link>
        </aside>
      </section>
      <div className="section-rule" aria-hidden="true" />

      <section className="careers-workweek section-shell" aria-labelledby="foreman-workweek-heading">
        <div><p className="eyebrow">Life in the shop</p><h2 id="foreman-workweek-heading">Four days.<br /><em>Quality work.</em></h2></div>
        <div className="careers-workweek__details">
          <article><h3>A four-day workweek</h3><p>Four 10-hour shifts, Monday through Thursday. Most Fridays are off for a regular three-day weekend. Occasional Friday shifts are scheduled when project deadlines require them.</p></article>
          <article><h3>An established union shop</h3><p>Join a Mid-America Carpenters union shop with more than 40 years in St. Louis and steady commercial work for healthcare, education, retail, and institutional clients.</p></article>
          <article><h3>Everyday extras</h3><p>Complimentary drinks and snacks are stocked for all employees.</p></article>
        </div>
      </section>
      <div className="section-rule" aria-hidden="true" />

      <section className="careers-other section-shell" aria-labelledby="other-careers-heading">
        <div><p className="eyebrow">Also at CKC</p><h2 id="other-careers-heading">More opportunities.</h2></div>
        <article><h3>Bench Hand / Cabinet Maker</h3><p>Help produce custom commercial cabinetry, casework, and architectural woodwork in our St. Louis shop.</p><a href="mailto:info@ckcwoodworks.com?subject=Bench%20Hand%20Cabinet%20Maker%20Inquiry" className="text-link">Inquire about this role <ArrowUpRight aria-hidden="true" /></a></article>
      </section>
    </>
  );
}
