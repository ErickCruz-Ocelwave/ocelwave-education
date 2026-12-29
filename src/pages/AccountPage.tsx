import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { supabase } from '../lib/supabase';

type ProfileSummary = {
  username: string;
  display_name: string;
  profile_visibility: 'public' | 'members' | 'private';
};

export function AccountPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    void supabase
      .from('profiles')
      .select('username, display_name, profile_visibility')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setProfileLoadFailed(true);
        else setProfile(data as ProfileSummary | null);
      });
    return () => { active = false; };
  }, [user]);

  async function handleSignOut() {
    const { error } = await signOut();
    if (!error) navigate('/', { replace: true });
  }

  return (
    <section className="account-page page-shell">
      <div className="account-heading">
        <p className="section-index">{t('account.index')}</p>
        <p className="eyebrow">{t('account.eyebrow')}</p>
        <h1>{t('account.title')}</h1>
        <p className="section-description">{t('account.description')}</p>
      </div>
      <div className="account-card">
        <div>
          <span className="account-label">{t('account.email')}</span>
          <p>{user?.email}</p>
          <span className={`verification-state${user?.email_confirmed_at ? ' is-confirmed' : ''}`}>
            {user?.email_confirmed_at ? t('account.emailConfirmed') : t('account.emailPending')}
          </span>
        </div>
        <div>
          <span className="account-label">{t('account.profile')}</span>
          {profile ? (
            <p>{profile.display_name} <span className="profile-handle">@{profile.username}</span></p>
          ) : (
            <p>{profileLoadFailed ? t('account.profileUnavailable') : t('account.profileLoading')}</p>
          )}
        </div>
        <p className="account-next-step">{t('account.profileComingNext')}</p>
        <button className="button button-outline" onClick={() => void handleSignOut()} type="button">
          {t('account.signOut')} <span aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
  );
}
