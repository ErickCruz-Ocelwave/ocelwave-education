import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

const socialLinks = [
  { label: 'X', url: 'https://x.com/Ocelwave' },
  { label: 'YouTube', url: 'https://youtube.com/@ocelwave?si=mi1HpordrxK92TJ0' },
  { label: 'TikTok', url: 'https://www.tiktok.com/@ocelwave?_r=1&_t=ZS-9CaDHgq4n2d' },
  { label: 'Instagram', url: 'https://www.instagram.com/ocelwave?dmpr=MXB4dW5scXJqOWc3Nw==' },
];

export function SiteFooter() {
  const { t } = useTranslation();

  return (
    <footer className="site-footer">
      <div className="footer-main page-shell">
        <Link className="footer-brand" to="/">
          <img src="/assets/ocelwave-mark.jpg" alt="" />
          <span>OCELWAVE <i>EDUCATION</i></span>
        </Link>
        <p>{t('footer.line')}</p>
        <div className="footer-socials" aria-label={t('founder.socials')}>
          {socialLinks.map((social) => (
            <a key={social.label} href={social.url} target="_blank" rel="noreferrer noopener">
              {social.label}<span aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </div>
      <div className="footer-bottom page-shell">
        <span>© {new Date().getFullYear()} Ocelwave Education. {t('footer.rights')}</span>
        <div>
          <Link to="/privacy">{t('footer.privacy')}</Link>
          <Link to="/terms">{t('footer.terms')}</Link>
          <a href="https://erickcruz.vercel.app/">{t('footer.contact')}</a>
        </div>
      </div>
    </footer>
  );
}
