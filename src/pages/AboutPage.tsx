import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Reveal } from '../components/Reveal';
import { SupportProject } from '../components/SupportProject';

const socials = [
  { name: 'X', href: 'https://x.com/Ocelwave' },
  { name: 'YouTube', href: 'https://youtube.com/@ocelwave?si=mi1HpordrxK92TJ0' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@ocelwave?_r=1&_t=ZS-9CaDHgq4n2d' },
  { name: 'Instagram', href: 'https://www.instagram.com/ocelwave?dmpr=MXB4dW5scXJqOWc3Nw==' },
];

export function AboutPage() {
  const { i18n } = useTranslation();
  const english = i18n.language.startsWith('en');
  return (
    <div className="about-page page-shell">
      <Reveal className="about-hero">
        <p className="eyebrow"><span className="status-dot" />OCELWAVE / EDUCATION</p>
        <h1>{english ? <>Technology learning, <span>with room to grow.</span></> : <>Aprendizaje tecnológico <span>con espacio para crecer.</span></>}</h1>
        <p>{english ? 'Ocelwave Education brings an organized resource library and learning focused communities together in one place.' : 'Ocelwave Education reúne una biblioteca organizada de recursos y comunidades enfocadas en aprender, en un mismo espacio.'}</p>
      </Reveal>
      <div className="about-overview-grid">
        <Reveal className="about-overview-card">
          <span className="section-index">01 / {english ? 'LIBRARY' : 'BIBLIOTECA'}</span>
          <h2>{english ? 'Find a place to begin.' : 'Encuentra por dónde empezar.'}</h2>
          <p>{english ? 'Guides, manuals, and documentation grouped by discipline and level, with a reading view for available documents.' : 'Guías, manuales y documentación agrupados por disciplina y nivel, con un visor para los documentos disponibles.'}</p>
          <Link className="text-link" to="/library">{english ? 'Explore the library' : 'Explorar la biblioteca'} <span aria-hidden="true">↗</span></Link>
        </Reveal>
        <Reveal className="about-overview-card" delay={0.08}>
          <span className="section-index">02 / {english ? 'COMMUNITY' : 'COMUNIDAD'}</span>
          <h2>{english ? 'Learn alongside others.' : 'Aprende junto a otras personas.'}</h2>
          <p>{english ? 'A space for conversations, questions, and suggestions organized around shared learning interests.' : 'Un espacio de conversaciones, dudas y sugerencias organizado alrededor de intereses de aprendizaje compartidos.'}</p>
          <Link className="text-link" to="/community">{english ? 'Visit the community' : 'Visitar la comunidad'} <span aria-hidden="true">↗</span></Link>
        </Reveal>
      </div>
      <Reveal className="about-principle">
        <span className="section-index">03 / {english ? 'PURPOSE' : 'ENFOQUE'}</span>
        <h2>{english ? 'A complementary place for learning.' : 'Un espacio complementario para aprender.'}</h2>
        <p>{english ? 'The project is focused on educational resources and the conversations that grow from using them. It is intended to complement the platforms people already use.' : 'El proyecto se enfoca en recursos educativos y en las conversaciones que nacen al utilizarlos. Su propósito es complementar las plataformas que las personas ya usan.'}</p>
      </Reveal>
      <section className="about-founder">
        <div className="about-founder-mark"><img src="/assets/ocelwave-mark.jpg" alt="Ocelwave" /></div>
        <div>
          <span className="section-index">04 / {english ? 'FOUNDER' : 'FUNDADOR'}</span>
          <h2>Erick Eduardo Cruz Hernández</h2>
          <p>{english ? 'Founder of Ocelwave Education.' : 'Fundador de Ocelwave Education.'}</p>
          <div className="about-links">
            <a className="button button-outline" href="https://erickcruz.vercel.app/" target="_blank" rel="noopener noreferrer">{english ? 'Personal website' : 'Sitio personal'} <span aria-hidden="true">↗</span></a>
            {socials.map((social) => <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer">{social.name} ↗</a>)}
          </div>
        </div>
      </section>
      <SupportProject />
    </div>
  );
}
