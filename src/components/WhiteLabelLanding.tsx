import { ArrowRight, ArrowUpRight, BadgeCheck, Building2, Check, Layers3, Mail, MessageCircle, MonitorSmartphone, Palette, ShieldCheck, Users, Workflow } from 'lucide-react';
import { BRAND_CONFIG } from '../brand.config';
import { BrandMark } from './AuthScreen';
import '../styles/white-label-landing.css';

type Props = { onEnter: () => void };

const demoSubject = 'OrbitMc white-label demo request';
const demoBody = [
  'Hello OrbitMc team,',
  '',
  'I would like to learn more about a branded OrbitMc deployment.',
  '',
  'Organization:',
  'Website:',
  'Approximate number of students / members:',
  'Preferred deployment: Dedicated / Shared (future):',
  '',
  'Thank you.',
].join('\n');

const demoHref = 'mailto:' + BRAND_CONFIG.supportEmail
  + '?subject=' + encodeURIComponent(demoSubject)
  + '&body=' + encodeURIComponent(demoBody);

const capabilities = [
  {
    icon: Users,
    title: 'Cohorts that feel organized',
    description: 'Create Hubs and Rooms for courses, classes, teams and shared interests. Give each group a clear place to communicate.',
  },
  {
    icon: MessageCircle,
    title: 'Conversations in one workspace',
    description: 'Direct messages, replies, reactions, polls and voice messages help students and mentors stay connected.',
  },
  {
    icon: BadgeCheck,
    title: 'Recognition built into the experience',
    description: 'Use profile badges, XP milestones and community-created profile items to celebrate participation.',
  },
  {
    icon: Palette,
    title: 'A platform configured around your brand',
    description: 'Central branding settings cover your organization name, tagline, support contact, website, accent colour and plan settings.',
  },
  {
    icon: ShieldCheck,
    title: 'Tools for day-to-day moderation',
    description: 'Admin controls help platform operators review members, Hubs and community activity.',
  },
  {
    icon: MonitorSmartphone,
    title: 'Web and desktop experiences',
    description: 'Launch as a web app and installable PWA, with Electron desktop builds available for supported platforms.',
  },
];

const steps = [
  ['01', 'Discovery', 'We review your academy, member groups, branding and operational needs.'],
  ['02', 'Brand & configure', 'We apply your brand settings and configure the deployment and connected services.'],
  ['03', 'Launch & onboard', 'Your team receives an admin walkthrough and a clear handover checklist.'],
];

export function WhiteLabelLanding({ onEnter }: Props) {
  return (
    <main className="wl-page">
      <header className="wl-nav">
        <a className="wl-brand" href="#top" aria-label="OrbitMc home">
          <BrandMark />
          <span>ORBITMC</span>
        </a>
        <nav className="wl-nav-links" aria-label="Main navigation">
          <a href="#platform">Platform</a>
          <a href="#solutions">Solutions</a>
          <a href="#deployment">Deployment</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="wl-nav-actions">
          <button className="wl-signin" type="button" onClick={onEnter}>Sign in</button>
          <a className="wl-button wl-button-small" href={demoHref}>Request a demo <ArrowUpRight size={15} /></a>
        </div>
      </header>

      <section className="wl-hero" id="top">
        <div className="wl-hero-copy">
          <span className="wl-eyebrow"><span /> WHITE-LABEL COMMUNITY PLATFORM</span>
          <h1>Your academy.<br /><em>Your community.</em><br />Your brand.</h1>
          <p className="wl-hero-lead">
            Bring students, mentors and conversations into one branded workspace — without building a community platform from scratch.
          </p>
          <div className="wl-hero-actions">
            <a className="wl-button" href={demoHref}>Request a demo <ArrowUpRight size={17} /></a>
            <a className="wl-text-button" href="#platform">Explore the platform <ArrowRight size={16} /></a>
          </div>
          <div className="wl-hero-note">
            <Check size={15} />
            <span>Designed for IT academies, learning centres and training teams.</span>
          </div>
        </div>

        <div className="wl-preview-wrap" aria-label="Illustrative OrbitMc workspace preview">
          <div className="wl-preview-glow" />
          <div className="wl-preview-window">
            <div className="wl-preview-topbar">
              <div className="wl-window-dots"><i /><i /><i /></div>
              <span>YOUR ACADEMY WORKSPACE</span>
              <span className="wl-preview-status"><i /> Workspace preview</span>
            </div>
            <div className="wl-preview-app">
              <aside className="wl-preview-rail">
                <span className="wl-preview-logo"><BrandMark /></span>
                <i className="active"><MessageCircle size={16} /></i>
                <i><Users size={16} /></i>
                <i><Layers3 size={16} /></i>
              </aside>
              <aside className="wl-preview-sidebar">
                <b>Learning Hub</b>
                <small>YOUR COMMUNITY</small>
                <div className="wl-preview-search">⌕ &nbsp; Search people and rooms</div>
                <small>YOUR COHORTS</small>
                <span className="wl-preview-room active"># &nbsp; frontend-class</span>
                <span className="wl-preview-room"># &nbsp; announcements</span>
                <span className="wl-preview-room"># &nbsp; mentor-lounge</span>
                <small>DIRECT MESSAGES</small>
                <span className="wl-preview-person"><i /> Alex Morgan</span>
                <span className="wl-preview-person"><i /> Sam Lee</span>
              </aside>
              <section className="wl-preview-chat">
                <div className="wl-preview-chat-head">
                  <div><b># frontend-class</b><small>Frontend development · 24 members</small></div>
                  <span>•••</span>
                </div>
                <div className="wl-preview-day">TODAY</div>
                <div className="wl-preview-message">
                  <span className="wl-avatar avatar-one">AM</span>
                  <div><b>Alex Morgan <small>09:41</small></b><p>Welcome to this week's frontend cohort. Share your questions here.</p></div>
                </div>
                <div className="wl-preview-message">
                  <span className="wl-avatar avatar-two">SL</span>
                  <div><b>Sam Lee <small>09:43</small></b><p>Thanks! I've posted my project update in the room.</p><span className="wl-reaction">✦ &nbsp; 3</span></div>
                </div>
                <div className="wl-preview-message">
                  <span className="wl-avatar avatar-three">MK</span>
                  <div><b>Mentor <small>09:46</small></b><p>Great progress. Keep the momentum going!</p></div>
                </div>
                <div className="wl-preview-composer">Message #frontend-class <span>＋　☺　➤</span></div>
              </section>
            </div>
          </div>
          <div className="wl-preview-caption"><span /> Illustrative interface preview — your workspace is branded during setup.</div>
        </div>
      </section>

      <section className="wl-trust-strip" aria-label="Platform highlights">
        <div><b>Hubs & Rooms</b><span>Organize cohorts</span></div>
        <div><b>Direct messaging</b><span>Keep people connected</span></div>
        <div><b>Brand configuration</b><span>Make it recognizable</span></div>
        <div><b>Web + desktop</b><span>Flexible access</span></div>
      </section>

      <section className="wl-section" id="platform">
        <div className="wl-section-heading">
          <span className="wl-section-kicker">THE PLATFORM</span>
          <h2>Everything your community needs to stay connected.</h2>
          <p>OrbitMc combines the everyday tools of a community workspace with recognition and creator features that make participation feel rewarding.</p>
        </div>
        <div className="wl-capability-grid">
          {capabilities.map(({ icon: Icon, title, description }) => (
            <article className="wl-capability-card" key={title}>
              <span className="wl-capability-icon"><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wl-solution-band" id="solutions">
        <div className="wl-solution-copy">
          <span className="wl-section-kicker">BUILT FOR LEARNING COMMUNITIES</span>
          <h2>Keep the learning community together — beyond the classroom.</h2>
          <p>Give every cohort its own rooms, let mentors communicate directly with students and create a consistent home for announcements, questions and community recognition.</p>
          <a className="wl-text-button" href={demoHref}>Talk about your academy <ArrowRight size={16} /></a>
        </div>
        <div className="wl-solution-points">
          <div><span>01</span><b>Separate spaces for courses and cohorts</b></div>
          <div><span>02</span><b>Direct communication between members</b></div>
          <div><span>03</span><b>Recognition through badges and milestones</b></div>
          <div><span>04</span><b>Admin tools for everyday community operations</b></div>
        </div>
      </section>

      <section className="wl-section wl-brand-section">
        <div className="wl-brand-card">
          <div className="wl-brand-card-copy">
            <span className="wl-section-kicker">YOUR IDENTITY, NOT A GENERIC TEMPLATE</span>
            <h2>A community space that feels like part of your academy.</h2>
            <p>OrbitMc's central brand configuration lets a deployment be tailored with your organization name, tagline, accent colour, support email, website and plan settings.</p>
            <ul>
              <li><Check size={16} /> Brand name and tagline</li>
              <li><Check size={16} /> Accent colour and website details</li>
              <li><Check size={16} /> Support contact and plan configuration</li>
            </ul>
          </div>
          <div className="wl-brand-preview">
            <div className="wl-brand-preview-bar"><span /><span /><span /></div>
            <div className="wl-brand-preview-logo"><span className="wl-brand-preview-mark"><Building2 size={22} /></span><div><b>YOUR ACADEMY</b><small>COMMUNITY SPACE</small></div></div>
            <div className="wl-brand-preview-pill">YOUR BRAND COLOUR</div>
            <div className="wl-brand-preview-line" />
            <div className="wl-brand-preview-row"><span /><span /><span /></div>
            <div className="wl-brand-preview-row short"><span /><span /><span /></div>
            <div className="wl-brand-preview-foot"><Check size={14} /> Brand settings applied during deployment</div>
          </div>
        </div>
      </section>

      <section className="wl-section" id="deployment">
        <div className="wl-section-heading">
          <span className="wl-section-kicker">DEPLOYMENT OPTIONS</span>
          <h2>Start with a dedicated instance. Design the next step around your growth.</h2>
          <p>We keep the current offer clear and make the future shared-platform direction transparent.</p>
        </div>
        <div className="wl-deployment-grid">
          <article className="wl-deployment-card wl-deployment-current">
            <div className="wl-deployment-label"><span /> AVAILABLE DEPLOYMENT MODEL</div>
            <h3>Dedicated deployment</h3>
            <p>A separately configured OrbitMc instance for your organization, with its own frontend deployment and Supabase project.</p>
            <ul>
              <li><Check size={15} /> Separate project configuration</li>
              <li><Check size={15} /> Dedicated data environment</li>
              <li><Check size={15} /> Brand and service configuration</li>
              <li><Check size={15} /> Guided setup and handover</li>
            </ul>
            <a className="wl-text-button" href={demoHref}>Discuss a dedicated setup <ArrowRight size={16} /></a>
          </article>
          <article className="wl-deployment-card wl-deployment-roadmap">
            <div className="wl-deployment-label"><span /> PRODUCT ROADMAP</div>
            <h3>Shared multi-tenant platform</h3>
            <p>A future managed edition where multiple organizations use one service with strictly separated workspaces and tenant-aware controls.</p>
            <ul>
              <li><Workflow size={15} /> Organization workspaces</li>
              <li><Workflow size={15} /> Tenant-scoped data and storage</li>
              <li><Workflow size={15} /> Centralized platform operations</li>
            </ul>
            <span className="wl-roadmap-note">Roadmap item — not currently offered as a production option.</span>
          </article>
        </div>
      </section>

      <section className="wl-process">
        <div className="wl-section-heading">
          <span className="wl-section-kicker">HOW IT WORKS</span>
          <h2>From first conversation to your own community.</h2>
        </div>
        <div className="wl-process-grid">
          {steps.map(([number, title, description]) => (
            <article key={number}>
              <span>{number}</span>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="wl-section wl-pricing-section">
        <div className="wl-pricing-card">
          <div>
            <span className="wl-section-kicker">PRICING</span>
            <h2>A setup that matches your organization.</h2>
            <p>Each project is scoped around the number of members, branding, deployment requirements, integrations and support expectations.</p>
          </div>
          <div className="wl-pricing-side">
            <b>Custom proposal</b>
            <span>One-time setup, with optional ongoing maintenance and support.</span>
            <a className="wl-button" href={demoHref}>Request a quote <ArrowUpRight size={17} /></a>
          </div>
        </div>
      </section>

      <section className="wl-section wl-faq-section" id="faq">
        <div className="wl-section-heading">
          <span className="wl-section-kicker">FAQ</span>
          <h2>Good questions before you launch.</h2>
        </div>
        <div className="wl-faq-list">
          <details>
            <summary>Is OrbitMc a fully shared SaaS platform today?</summary>
            <p>No. The current commercial setup is a dedicated deployment per organization. A shared multi-tenant edition is a future architecture phase and is not being sold as production-ready today.</p>
          </details>
          <details>
            <summary>What can be customized for our brand?</summary>
            <p>The current central configuration supports the organization name, tagline, support email, website URL, accent colour, subscription pricing and payment-provider settings. Additional visual customization can be scoped separately.</p>
          </details>
          <details>
            <summary>Who manages hosting and the database?</summary>
            <p>A dedicated setup uses a separate frontend deployment and Supabase project. Hosting ownership, credentials, backups and ongoing operations are agreed during project scoping.</p>
          </details>
          <details>
            <summary>Are messages end-to-end encrypted?</summary>
            <p>No. OrbitMc messages are not currently end-to-end encrypted. Do not use it for sensitive or regulated information unless your organization has completed its own technical, privacy and legal review.</p>
          </details>
          <details>
            <summary>Can you add features for our organization?</summary>
            <p>Custom integrations and product changes can be reviewed as separate scoped work. They are not automatically included in the base setup.</p>
          </details>
        </div>
      </section>

      <section className="wl-final-cta">
        <div>
          <span className="wl-section-kicker">LET'S BUILD YOUR COMMUNITY</span>
          <h2>Give your members a place that belongs to your brand.</h2>
          <p>Tell us about your academy and we'll discuss whether a dedicated OrbitMc deployment is the right fit.</p>
        </div>
        <a className="wl-button wl-button-light" href={demoHref}><Mail size={17} /> Request a demo <ArrowUpRight size={17} /></a>
      </section>

      <footer className="wl-footer">
        <a className="wl-brand" href="#top"><BrandMark /><span>ORBITMC</span></a>
        <span>White-label community software for learning teams.</span>
        <div><a href={demoHref}>Contact</a><button type="button" onClick={onEnter}>Sign in</button></div>
      </footer>
      <div className="wl-disclaimer">OrbitMc is a community and messaging product. The workspace illustration is a concept preview, not a live customer deployment. Deployment scope and availability are confirmed per project.</div>
    </main>
  );
}
