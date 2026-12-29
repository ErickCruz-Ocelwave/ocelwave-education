import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { useLocation } from 'react-router-dom';
import i18n from '../i18n/config';
import { useAuth } from '../app/providers/AuthProvider';
import { supabase } from '../lib/supabase';

export function SiteHeader() {
  const { t } = useTranslation();
  const { user, status, signOut } = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [canManageResources, setCanManageResources] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadRole() {
      if (!supabase || !user) {
        setCanManageResources(false);
        return;
      }
      const { data } = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
      if (active) setCanManageResources(data?.role === 'admin');
    }
    void loadRole();
    return () => { active = false; };
  }, [user]);

  const changeLanguage = () => {
    const nextLanguage = i18n.language === 'es' ? 'en' : 'es';
    void i18n.changeLanguage(nextLanguage).then(() => {
      document.title = i18n.t('documentTitle');
    });
    window.localStorage.setItem('ocelwave-language', nextLanguage);
    document.documentElement.lang = nextLanguage;
  };

  const closeMenu = () => setMenuOpen(false);

  useEffect(() => {
    closeMenu();
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  return (
    <header className="site-header">
      <div className="header-inner page-shell">
        <Link className="brand" to="/" aria-label={t('nav.homeAria')} onClick={(event) => {
          closeMenu();
          if (location.pathname === '/') {
            event.preventDefault();
            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
          }
        }}>
          <img src="/assets/ocelwave-wordmark.jpg" alt="Ocelwave" />
          <span>EDUCATION</span>
        </Link>

        <button
          aria-label={menuOpen ? t('nav.closeMenu') : t('nav.menu')}
          aria-expanded={menuOpen}
          className="menu-toggle"
          onClick={() => setMenuOpen((open) => !open)}
          type="button"
        >
          <span />
          <span />
        </button>

        <nav aria-label={t('nav.primary')} className={`main-nav${menuOpen ? ' is-open' : ''}`}>
          <NavLink onClick={closeMenu} to="/library">{t('nav.library')}</NavLink>
          <NavLink onClick={closeMenu} to="/community">{t('nav.community')}</NavLink>
          <NavLink onClick={closeMenu} to="/about">{t('nav.about')}</NavLink>
          <div className="nav-actions">
            <button className="language-button" onClick={changeLanguage} type="button" aria-label={t('nav.language')}>
              <span className="language-icon" aria-hidden="true">◎</span>
              {i18n.language === 'es' ? 'ES' : 'EN'}
            </button>
            {user ? (
              <>
                {canManageResources && <Link className="login-link" onClick={closeMenu} to="/admin/resources">{i18n.language.startsWith('en') ? 'Manage' : 'Administrar'}</Link>}
                <Link className="login-link" onClick={closeMenu} to="/account">{t('nav.account')}</Link>
                <button className="language-button" onClick={() => { void signOut(); closeMenu(); }} type="button">{t('nav.logout')}</button>
              </>
            ) : status === 'anonymous' || status === 'unconfigured' ? (
              <>
                <Link className="login-link" onClick={closeMenu} to="/login">{t('nav.login')}</Link>
                <Link className="button button-small button-outline" onClick={closeMenu} to="/register">
                  {t('nav.register')} <span aria-hidden="true">↗</span>
                </Link>
              </>
            ) : null}
          </div>
        </nav>
      </div>
    </header>
  );
}
