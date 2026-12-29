import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Reveal } from '../components/Reveal';
import { TiltCard } from '../components/TiltCard';
import { SupportProject } from '../components/SupportProject';
import { useAuth } from '../app/providers/AuthProvider';

const socialLinks = [
  { label: 'X', url: 'https://x.com/Ocelwave' },
  { label: 'YouTube', url: 'https://youtube.com/@ocelwave?si=mi1HpordrxK92TJ0' },
  { label: 'TikTok', url: 'https://www.tiktok.com/@ocelwave?_r=1&_t=ZS-9CaDHgq4n2d' },
  { label: 'Instagram', url: 'https://www.instagram.com/ocelwave?dmpr=MXB4dW5scXJqOWc3Nw==' },
];

export function LandingPage() {
  const { t } = useTranslation();
  const { status } = useAuth();
  const categories = t('categories', { returnObjects: true }) as string[];
  const categoryDescriptions = t('categoryDescriptions', { returnObjects: true }) as string[];
  const visualCategories = t('visual.categories', { returnObjects: true }) as string[];
  const topics = t('community.topics', { returnObjects: true }) as string[];
  const formats = t('resources.formats', { returnObjects: true }) as string[];

  return (
    <>
      <section className="hero page-shell">
        <Reveal className="hero-copy">
          <p className="eyebrow"><span className="status-dot" />{t('hero.eyebrow')}</p>
          <h1>
            {t('hero.titleA')}<br />
            <span>{t('hero.titleB')}</span><br />
            {t('hero.titleC')}
          </h1>
          <p className="hero-description">{t('hero.description')}</p>
          <div className="hero-actions">
            <Link className="button button-primary" to="/library">
              {t('hero.primary')} <span aria-hidden="true">↗</span>
            </Link>
            {(status === 'anonymous' || status === 'unconfigured') && (
              <Link className="button button-quiet" to="/register">
                {t('hero.secondary')} <span aria-hidden="true">→</span>
              </Link>
            )}
          </div>
          <p className="hero-note"><span aria-hidden="true">✳</span>{t('hero.note')}</p>
        </Reveal>

        <Reveal className="hero-art" delay={0.12}>
          <div className="hero-art-orbit orbit-one" />
          <div className="hero-art-orbit orbit-two" />
          <div className="hero-art-glow" />
          <TiltCard className="hero-card">
            <div className="hero-card-top">
              <span className="tiny-mark"><img src="/assets/ocelwave-mark.jpg" alt="" /></span>
              <span>{t('visual.label')}</span>
            </div>
            <div className="hero-card-main">
              <span className="card-eyebrow">OCELWAVE EDUCATION</span>
              <h2>{t('visual.title')}</h2>
              <p>{t('visual.description')}</p>
              <Link to="/library" className="card-link">{t('visual.browse')} <span aria-hidden="true">↗</span></Link>
            </div>
            <div className="hero-card-list">
              {visualCategories.map((category, index) => (
                <div className="hero-card-row" key={category}>
                  <span className="row-number">0{index + 1}</span>
                  <span>{category}</span>
                  <span className="row-arrow" aria-hidden="true">↗</span>
                </div>
              ))}
            </div>
          </TiltCard>
          <span className="art-caption">OCELWAVE / EDUCATION</span>
        </Reveal>

        <a className="scroll-cue" href="#disciplines"><span />{t('intro.index')}</a>
      </section>

      <section className="section disciplines page-shell" id="disciplines">
        <div className="section-heading">
          <p className="section-index">{t('intro.index')}</p>
          <Reveal>
            <h2>{t('intro.title')}</h2>
            <p>{t('intro.description')}</p>
          </Reveal>
          <Link className="text-link" to="/library">{t('intro.more')} <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <Reveal key={category} delay={(index % 3) * 0.06}>
              <TiltCard className="category-tilt">
                <Link className="category-card" to={`/library?category=${['informatica-tecnologias', 'startups-emprendimiento', 'ciencia-innovacion-matematicas', 'ciberseguridad-hacking', 'infraestructura-tecnologica', 'desarrollo-software-hardware-ia'][index]}`}>
                  <span className="category-number">0{index + 1}</span>
                  <span className="category-title">{category}</span>
                  <span className="category-description">{categoryDescriptions[index]}</span>
                  <span className="category-arrow" aria-hidden="true">↗</span>
                </Link>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="community-section" id="community">
        <div className="community-inner page-shell">
          <Reveal className="community-copy">
            <p className="section-index">{t('community.index')}</p>
            <p className="eyebrow">{t('community.eyebrow')}</p>
            <h2>{t('community.title')}</h2>
            <p className="section-description">{t('community.description')}</p>
            <p className="community-detail">{t('community.detail')}</p>
            <Link className="button button-outline" to="/community">
              {t('community.cta')} <span aria-hidden="true">↗</span>
            </Link>
          </Reveal>
          <Reveal className="community-panel-wrap" delay={0.1}>
          <TiltCard className="community-panel">
            <div className="community-panel-top">
              <span className="panel-live"><span className="status-dot" /> OCELWAVE / COMMUNITY</span>
              <span className="panel-symbol" aria-hidden="true">◌</span>
            </div>
            <div className="community-panel-center">
              <img src="/assets/ocelwave-mark.jpg" alt="" />
              <span>{t('community.panelCaption')}</span>
            </div>
            <div className="community-topics">
              <span className="topics-label">{t('community.topicsLabel')}</span>
              {topics.map((topic, index) => (
                <div className="topic-row" key={topic}>
                  <span>0{index + 1}</span><span>{topic}</span><span aria-hidden="true">↗</span>
                </div>
              ))}
            </div>
          </TiltCard>
          </Reveal>
        </div>
      </section>

      <section className="resources-section page-shell">
        <Reveal className="resources-visual" aria-hidden="true">
          <div className="resource-sheet sheet-back" />
          <div className="resource-sheet sheet-front">
            <span className="sheet-brand"><img src="/assets/ocelwave-mark.jpg" alt="" /> OCELWAVE</span>
            <span className="sheet-rule" />
            <span className="sheet-topic">
              {t('resources.coverLineOne')}<br />
              {t('resources.coverLineTwo')}<br />
              {t('resources.coverLineThree')}
            </span>
            <span className="sheet-footer">{t('resources.coverFooter')}</span>
          </div>
          <span className="resource-orbit resource-orbit-one" />
          <span className="resource-orbit resource-orbit-two" />
        </Reveal>
        <Reveal className="resources-copy" delay={0.1}>
          <p className="section-index">{t('resources.index')}</p>
          <p className="eyebrow">{t('resources.eyebrow')}</p>
          <h2>{t('resources.title')}</h2>
          <p className="section-description">{t('resources.description')}</p>
          <div className="format-list">
            {formats.map((format, index) => (
              <span key={format}><i>0{index + 1}</i>{format}</span>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="founder-section" id="founder">
        <div className="founder-inner page-shell">
          <Reveal className="founder-heading">
            <p className="section-index">{t('founder.index')}</p>
            <p className="eyebrow">{t('founder.eyebrow')}</p>
            <h2>{t('founder.title')}</h2>
          </Reveal>
          <Reveal className="founder-content" delay={0.08}>
            <p className="founder-name">Erick Eduardo Cruz Hernández</p>
            <p className="section-description">{t('founder.description')}</p>
            <a className="text-link founder-link" href="https://erickcruz.vercel.app/" target="_blank" rel="noreferrer noopener">
              {t('founder.link')} <span aria-hidden="true">↗</span>
            </a>
            <div className="founder-socials">
              <span>{t('founder.socials')}</span>
              {socialLinks.map((social) => (
                <a key={social.label} href={social.url} target="_blank" rel="noreferrer noopener">
                  {social.label}<span aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
          </Reveal>
        </div>
      </section>
      <SupportProject />
    </>
  );
}
