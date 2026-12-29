import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

type Section = 'library' | 'community' | 'login' | 'register' | 'privacy' | 'terms' | 'notFound';

export function ComingSoonPage({ section }: { section: Section }) {
  const { t } = useTranslation();
  const titleKey = {
    library: 'comingSoon.libraryTitle',
    community: 'comingSoon.communityTitle',
    login: 'comingSoon.loginTitle',
    register: 'comingSoon.registerTitle',
    privacy: 'comingSoon.privacyTitle',
    terms: 'comingSoon.termsTitle',
    notFound: 'comingSoon.notFoundTitle',
  }[section];
  const descriptionKey = {
    library: 'comingSoon.libraryDescription',
    community: 'comingSoon.communityDescription',
    login: 'comingSoon.loginDescription',
    register: 'comingSoon.registerDescription',
    privacy: 'comingSoon.privacyDescription',
    terms: 'comingSoon.termsDescription',
    notFound: 'comingSoon.notFoundDescription',
  }[section];

  return (
    <section className="coming-soon page-shell">
      <p className="eyebrow"><span className="status-dot" />{t('comingSoon.eyebrow')}</p>
      <h1>{t(titleKey)}</h1>
      <p>{t(descriptionKey)}</p>
      <Link className="button button-primary" to="/">{t('comingSoon.back')} <span aria-hidden="true">↗</span></Link>
    </section>
  );
}
