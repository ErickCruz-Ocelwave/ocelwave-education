import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { supabase } from '../lib/supabase';
import { AvatarCropper } from '../components/AvatarCropper';

type ProfileForm = {
  username: string;
  display_name: string;
  avatar_path: string | null;
  bio: string;
  occupation: string | null;
  interests: string[];
  contact_email_public: string | null;
  social_links: Record<string, unknown>;
  profile_visibility: 'public' | 'members' | 'private';
  show_activity: boolean;
};
type NotificationRow = { id: string; kind: string; actor_id: string | null; created_at: string; read_at: string | null };
type ActivityStats = { favorites: number; reads: number; downloads: number; communities: number; posts: number; followers: number; following: number };
type FollowedProfile = { id: string; username: string; display_name: string; avatar_path: string | null; avatarUrl?: string };
const emptyStats: ActivityStats = { favorites: 0, reads: 0, downloads: 0, communities: 0, posts: 0, followers: 0, following: 0 };
const privacyContactEmail = import.meta.env.VITE_PRIVACY_CONTACT_EMAIL?.trim() || 'erickcruz.05dev@gmail.com';

export function AccountDashboardPage() {
  const { i18n } = useTranslation();
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const english = i18n.language.startsWith('en');
  const [profile, setProfile] = useState<ProfileForm | null>(null);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [stats, setStats] = useState<ActivityStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [cropSourceFile, setCropSourceFile] = useState<File | null>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [pendingAvatarUrl, setPendingAvatarUrl] = useState('');
  const [peopleDialog, setPeopleDialog] = useState<'followers' | 'following' | null>(null);
  const [peopleItems, setPeopleItems] = useState<FollowedProfile[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [occupation, setOccupation] = useState('');
  const [interestText, setInterestText] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [showEmail, setShowEmail] = useState(false);
  const [socialText, setSocialText] = useState('');
  const [visibility, setVisibility] = useState<ProfileForm['profile_visibility']>('members');
  const [showActivity, setShowActivity] = useState(false);
  const [notifyNewResources, setNotifyNewResources] = useState(true);
  const [notificationPreferences, setNotificationPreferences] = useState<Record<string, unknown>>({});
  const unread = useMemo(() => notifications.filter((item) => !item.read_at).length, [notifications]);

  useEffect(() => {
    if (!avatarFile) { setPendingAvatarUrl(''); return; }
    const url = URL.createObjectURL(avatarFile);
    setPendingAvatarUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    const client = supabase;
    const accountUser = user;
    if (!client || !accountUser) return;
    let active = true;
    async function load(activeClient: NonNullable<typeof client>, activeUser: NonNullable<typeof accountUser>) {
      const [profileResult, notificationResult, preferencesResult, favoritesCount, readsCount, downloadsCount, communitiesCount, postsCount, followersCount, followingCount] = await Promise.all([
        activeClient.from('profiles').select('username,display_name,avatar_path,bio,occupation,interests,contact_email_public,social_links,profile_visibility,show_activity').eq('id', activeUser.id).maybeSingle(),
        activeClient.from('notifications').select('id,kind,actor_id,created_at,read_at').eq('user_id', activeUser.id).order('created_at', { ascending: false }).limit(30),
        activeClient.from('user_preferences').select('notification_preferences').eq('user_id', activeUser.id).maybeSingle(),
        activeClient.from('favorites').select('resource_id', { count: 'exact', head: true }).eq('user_id', activeUser.id),
        activeClient.from('reading_history').select('resource_id', { count: 'exact', head: true }).eq('user_id', activeUser.id),
        activeClient.from('downloads').select('id', { count: 'exact', head: true }).eq('user_id', activeUser.id),
        activeClient.from('community_memberships').select('community_id', { count: 'exact', head: true }).eq('user_id', activeUser.id),
        activeClient.from('community_posts').select('id', { count: 'exact', head: true }).eq('public_author_id', activeUser.id),
        activeClient.from('follows').select('follower_id', { count: 'exact', head: true }).eq('followed_id', activeUser.id),
        activeClient.from('follows').select('followed_id', { count: 'exact', head: true }).eq('follower_id', activeUser.id),
      ]);
      if (!active) return;
      if (profileResult.data) {
        const value = profileResult.data as ProfileForm;
        setProfile(value);
        setName(value.display_name); setUsername(value.username); setBio(value.bio ?? ''); setOccupation(value.occupation ?? '');
        if (value.avatar_path) {
          const { data: avatar } = await activeClient.storage.from('profile-avatars').createSignedUrl(value.avatar_path, 900);
          if (active && avatar) setAvatarUrl(avatar.signedUrl);
        } else setAvatarUrl('');
        setInterestText((value.interests ?? []).join(', ')); setContactEmail(value.contact_email_public ?? '');
        setShowEmail(Boolean(value.contact_email_public)); setVisibility(value.profile_visibility); setShowActivity(value.show_activity);
        setSocialText(Array.isArray(value.social_links?.links) ? (value.social_links.links as string[]).join('\n') : '');
      } else setMessage(english ? 'Could not load your profile.' : 'No se pudo cargar tu perfil.');
      if (!notificationResult.error) setNotifications((notificationResult.data ?? []) as NotificationRow[]);
      if (!preferencesResult.error && preferencesResult.data?.notification_preferences) {
        const preferences = preferencesResult.data.notification_preferences as Record<string, unknown>;
        setNotificationPreferences(preferences);
        setNotifyNewResources(preferences.new_resources !== false);
      }
      setStats({ favorites: favoritesCount.count ?? 0, reads: readsCount.count ?? 0, downloads: downloadsCount.count ?? 0, communities: communitiesCount.count ?? 0, posts: postsCount.count ?? 0, followers: followersCount.count ?? 0, following: followingCount.count ?? 0 });
      setLoading(false);
    }
    void load(client, accountUser);
    return () => { active = false; };
  }, [english, user]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user) return;
    const links = socialText.split('\n').map((value) => value.trim()).filter(Boolean).slice(0, 10);
    if (links.some((value) => !/^https:\/\//i.test(value))) {
      setMessage(english ? 'Each social link must start with https://.' : 'Cada enlace social debe comenzar con https://.');
      return;
    }
    setSaving(true); setMessage('');
    let nextAvatarPath = profile?.avatar_path ?? null;
    let uploadedAvatarPath: string | null = null;
    if (avatarFile) {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      if (!allowedTypes.includes(avatarFile.type) || avatarFile.size > 2 * 1024 * 1024) {
        setSaving(false);
        setMessage(english ? 'Choose a JPG, PNG, or WebP image up to 2 MB.' : 'Elige una imagen JPG, PNG o WebP de hasta 2 MB.');
        return;
      }
      const extension = avatarFile.type === 'image/jpeg' ? 'jpg' : avatarFile.type === 'image/png' ? 'png' : 'webp';
      uploadedAvatarPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from('profile-avatars').upload(uploadedAvatarPath, avatarFile, { contentType: avatarFile.type, upsert: false });
      if (uploadError) {
        setSaving(false);
        setMessage(english ? 'The avatar could not be uploaded. Check the platform migration and Storage permissions.' : 'No se pudo subir el avatar. Revisa la migración de plataforma y los permisos de Storage.');
        return;
      }
      nextAvatarPath = uploadedAvatarPath;
    }
    const interests = [...new Set(interestText.split(',').map((value) => value.trim()).filter(Boolean))].slice(0, 30);
    const { data, error } = await supabase.from('profiles').update({
      display_name: name.trim(), username: username.trim().toLowerCase(), avatar_path: nextAvatarPath, bio: bio.trim(), occupation: occupation.trim() || null,
      interests, contact_email_public: showEmail && contactEmail.trim() ? contactEmail.trim() : null,
      social_links: { links }, profile_visibility: visibility, show_activity: showActivity,
    }).eq('id', user.id).select('username,display_name,avatar_path,bio,occupation,interests,contact_email_public,social_links,profile_visibility,show_activity').single();
    if (error || !data) {
      if (uploadedAvatarPath) await supabase.storage.from('profile-avatars').remove([uploadedAvatarPath]);
      setSaving(false);
      setMessage(english ? 'Could not save. The username may already be taken.' : 'No se pudo guardar. Tal vez el nombre de usuario ya esté ocupado.');
      return;
    }
    if (uploadedAvatarPath && profile?.avatar_path) {
      await supabase.storage.from('profile-avatars').remove([profile.avatar_path]);
    }
    if (nextAvatarPath) {
      const { data: signedAvatar } = await supabase.storage.from('profile-avatars').createSignedUrl(nextAvatarPath, 900);
      setAvatarUrl(signedAvatar?.signedUrl ?? '');
    } else setAvatarUrl('');
    setAvatarFile(null);
    const { error: preferenceError } = await supabase.from('user_preferences').update({
      notification_preferences: { ...notificationPreferences, new_resources: notifyNewResources },
    }).eq('user_id', user.id);
    setSaving(false);
    setProfile(data as ProfileForm);
    setNotificationPreferences((current) => ({ ...current, new_resources: notifyNewResources }));
    setMessage(preferenceError
      ? (english ? 'Profile saved, but notification preferences could not be saved.' : 'El perfil se guardó, pero no se pudieron guardar las preferencias de notificación.')
      : (english ? 'Profile saved.' : 'Perfil guardado.'));
  };

  const openPeople = async (kind: 'followers' | 'following') => {
    if (!supabase || !user) return;
    setPeopleDialog(kind); setPeopleLoading(true); setPeopleItems([]);
    const relation = kind === 'followers'
      ? await supabase.from('follows').select('follower_id').eq('followed_id', user.id).order('created_at', { ascending: false }).limit(200)
      : await supabase.from('follows').select('followed_id').eq('follower_id', user.id).order('created_at', { ascending: false }).limit(200);
    if (relation.error) { setPeopleLoading(false); setMessage(english ? 'Could not load this list.' : 'No se pudo cargar esta lista.'); return; }
    const ids = [...new Set((relation.data ?? []).map((row) => 'follower_id' in row ? row.follower_id : row.followed_id))] as string[];
    if (!ids.length) { setPeopleLoading(false); return; }
    const profilesResult = await supabase.from('profiles').select('id,username,display_name,avatar_path').in('id', ids);
    const profiles = (profilesResult.data ?? []) as FollowedProfile[];
    const withAvatars = await Promise.all(profiles.map(async (item) => {
      if (!item.avatar_path) return item;
      const { data } = await supabase!.storage.from('profile-avatars').createSignedUrl(item.avatar_path, 900);
      return { ...item, avatarUrl: data?.signedUrl };
    }));
    setPeopleItems(withAvatars); setPeopleLoading(false);
  };

  const markRead = async (notification: NotificationRow) => {
    if (!supabase) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from('notifications').update({ read_at: readAt }).eq('id', notification.id);
    if (!error) setNotifications((rows) => rows.map((row) => row.id === notification.id ? { ...row, read_at: readAt } : row));
  };

  const signOutNow = async () => {
    const { error } = await signOut();
    if (!error) navigate('/', { replace: true });
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading profile…' : 'Cargando perfil…'}</div>;
  return (
    <section className="account-page page-shell account-dashboard">
      <div className="account-heading"><p className="section-index">01 / {english ? 'ACCOUNT' : 'CUENTA'}</p><p className="eyebrow">{english ? 'YOUR OCELWAVE SPACE' : 'TU ESPACIO EN OCELWAVE'}</p><h1>{english ? 'Your profile.' : 'Tu perfil.'}</h1><p className="section-description">{english ? 'Edit your profile, privacy, interests, and social links.' : 'Edita tu perfil, privacidad, intereses y redes sociales.'}</p></div>
      <div className="account-card account-profile-card">
        <div className="account-email-summary"><div><span className="account-label">{english ? 'SIGN-IN EMAIL' : 'CORREO DE ACCESO'}</span><p>{user?.email}</p><span className={`verification-state${user?.email_confirmed_at ? ' is-confirmed' : ''}`}>{user?.email_confirmed_at ? (english ? 'Email confirmed' : 'Correo confirmado') : (english ? 'Email confirmation pending' : 'Correo pendiente de confirmación')}</span></div>{profile && <Link className="button button-small button-outline" to={`/profile/${profile.username}`}>{english ? 'View profile' : 'Ver perfil'} ↗</Link>}</div>
        <form className="profile-edit-form" onSubmit={(event) => void save(event)}>
          <div className="editor-fields">
            <label className="form-field avatar-editor">{english ? 'Profile photo' : 'Foto de perfil'}<span className="avatar-editor-preview">{pendingAvatarUrl || avatarUrl ? <img src={pendingAvatarUrl || avatarUrl} alt={english ? 'Profile photo preview' : 'Vista previa de foto de perfil'} /> : <span>{name.trim().charAt(0).toUpperCase() || 'O'}</span>}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const selected = event.target.files?.[0] ?? null; event.currentTarget.value = ''; if (selected && (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type) || selected.size > 2 * 1024 * 1024)) { setMessage(english ? 'Choose a JPG, PNG, or WebP image up to 2 MB.' : 'Elige una imagen JPG, PNG o WebP de hasta 2 MB.'); setCropSourceFile(null); return; } if (selected) { setCropSourceFile(selected); setMessage(''); } }} /><small>{english ? 'JPG, PNG, or WebP · 2 MB maximum. Crop and zoom before saving.' : 'JPG, PNG o WebP · máximo 2 MB. Recorta y ajusta el zoom antes de guardar.'}</small></label>
            <label className="form-field">{english ? 'Display name' : 'Nombre visible'}<input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
            <label className="form-field">{english ? 'Username' : 'Nombre de usuario'}<input required minLength={3} maxLength={24} pattern="[a-z0-9_]{3,24}" value={username} onChange={(event) => setUsername(event.target.value.replace(/\s/g, '').toLowerCase())} /></label>
            <label className="form-field">{english ? 'Occupation (optional)' : 'Ocupación (opcional)'}<input maxLength={100} value={occupation} onChange={(event) => setOccupation(event.target.value)} /></label>
            <label className="form-field">{english ? 'Interests, separated by commas' : 'Intereses, separados por comas'}<input value={interestText} onChange={(event) => setInterestText(event.target.value)} placeholder={english ? 'Programming, science…' : 'Programación, ciencia…'} /></label>
            <label className="form-field editor-field-wide">{english ? 'Bio' : 'Biografía'}<textarea maxLength={500} rows={4} value={bio} onChange={(event) => setBio(event.target.value)} /></label>
            <label className="form-field editor-field-wide">{english ? 'Social profile URLs, one per line' : 'Enlaces a redes sociales, uno por línea'}<textarea rows={3} value={socialText} onChange={(event) => setSocialText(event.target.value)} placeholder="https://…" /></label>
            <label className="form-field">{english ? 'Profile visibility' : 'Visibilidad del perfil'}<select value={visibility} onChange={(event) => setVisibility(event.target.value as ProfileForm['profile_visibility'])}><option value="public">{english ? 'Public' : 'Público'}</option><option value="members">{english ? 'Signed-in members' : 'Usuarios con cuenta'}</option><option value="private">{english ? 'Private' : 'Privado'}</option></select></label>
            <label className="form-field">{english ? 'Public contact email (optional)' : 'Correo público de contacto (opcional)'}<input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} disabled={!showEmail} /></label>
            <label className="profile-checkbox"><input type="checkbox" checked={showEmail} onChange={(event) => setShowEmail(event.target.checked)} /><span>{english ? 'Show this contact email on my profile' : 'Mostrar este correo de contacto en mi perfil'}</span></label>
            <label className="profile-checkbox"><input type="checkbox" checked={showActivity} onChange={(event) => setShowActivity(event.target.checked)} /><span>{english ? 'Show my public activity' : 'Mostrar mi actividad pública'}</span></label>
            <label className="profile-checkbox"><input type="checkbox" checked={notifyNewResources} onChange={(event) => setNotifyNewResources(event.target.checked)} /><span>{english ? 'Notify me when new learning resources are published' : 'Notificarme cuando se publiquen nuevos recursos educativos'}</span></label>
          </div>
          {message && <p className={message.toLowerCase().includes('saved') || message.toLowerCase().includes('guardado') ? 'auth-success' : 'admin-error'} role="status">{message}</p>}
          <div className="editor-actions"><button className="button button-primary" disabled={saving} type="submit">{saving ? (english ? 'Saving…' : 'Guardando…') : (english ? 'Save profile' : 'Guardar perfil')} ↗</button></div>
        </form>
        <p className="account-next-step">{english ? 'WhatsApp verification may be added in a future update.' : 'La verificación mediante WhatsApp se incorporará en una futura actualización.'}</p>
        <p className="account-next-step">{privacyContactEmail ? (english ? <>For privacy or account deletion requests, contact <a href={`mailto:${privacyContactEmail}?subject=${encodeURIComponent('Privacy or account request')}`}>{privacyContactEmail}</a>.</> : <>Para solicitudes de privacidad o eliminación de cuenta, escribe a <a href={`mailto:${privacyContactEmail}?subject=${encodeURIComponent('Solicitud de privacidad o cuenta')}`}>{privacyContactEmail}</a>.</>) : (english ? 'The public privacy contact must be configured before account deletion requests can be processed.' : 'El contacto público de privacidad debe configurarse antes de poder tramitar solicitudes de eliminación de cuenta.')}</p>
      </div>
      <section className="account-stats-section">
        <div className="notifications-heading"><div><p className="section-index">02 / {english ? 'YOUR ACTIVITY' : 'TU ACTIVIDAD'}</p><h2>{english ? 'Activity overview.' : 'Resumen de actividad.'}</h2></div></div>
        <div className="account-stats-grid">
          {[
            [english ? 'Saved resources' : 'Recursos guardados', stats.favorites],
            [english ? 'Resources viewed' : 'Recursos consultados', stats.reads],
            [english ? 'Downloads requested' : 'Descargas solicitadas', stats.downloads],
            [english ? 'Communities joined' : 'Comunidades', stats.communities],
            [english ? 'Public posts' : 'Publicaciones públicas', stats.posts],
          ].map(([label, value]) => <article className="account-stat-card" key={String(label)}><strong>{Number(value).toLocaleString(english ? 'en-US' : 'es-MX')}</strong><span>{label}</span></article>)}
          <button className="account-stat-card account-stat-card-button" type="button" onClick={() => void openPeople('followers')}><strong>{stats.followers.toLocaleString(english ? 'en-US' : 'es-MX')}</strong><span>{english ? 'Followers · View list' : 'Seguidores · Ver lista'} ↗</span></button>
          <button className="account-stat-card account-stat-card-button" type="button" onClick={() => void openPeople('following')}><strong>{stats.following.toLocaleString(english ? 'en-US' : 'es-MX')}</strong><span>{english ? 'Following · View list' : 'Siguiendo · Ver lista'} ↗</span></button>
        </div>
        <p className="account-stats-note">{english ? 'These are activity counts, not a measure of learning progress. Anonymous posts are not included in public-post totals.' : 'Son conteos de actividad, no una medida de progreso educativo. Las publicaciones anónimas no se incluyen en el total público.'}</p>
      </section>
      <section className="notifications-section"><div className="notifications-heading"><div><p className="section-index">03 / {english ? 'NOTIFICATIONS' : 'NOTIFICACIONES'}</p><h2>{english ? 'Notifications' : 'Notificaciones'}{unread > 0 && <span className="notification-count">{unread}</span>}</h2></div><Link className="text-link" to="/community">{english ? 'Community' : 'Comunidad'} ↗</Link></div>
        {notifications.length === 0 ? <p className="notifications-empty">{english ? 'Your activity will appear here.' : 'Aquí aparecerá tu actividad.'}</p> : <div className="notification-list">{notifications.map((notification) => <button className={`notification-row${notification.read_at ? '' : ' is-unread'}`} key={notification.id} onClick={() => void markRead(notification)} type="button"><span className="notification-mark" aria-hidden="true">{notification.kind === 'follow' ? '↗' : notification.kind === 'reaction' ? '✦' : notification.kind === 'resource_rating' ? '★' : notification.kind === 'resource_published' ? '▤' : '◌'}</span><span>{notification.kind === 'resource_published' ? (english ? 'A new learning resource has been published.' : 'Se publicó un nuevo recurso educativo.') : notification.kind === 'follow' ? (english ? 'Someone followed you.' : 'Alguien comenzó a seguirte.') : notification.kind === 'comment' ? (english ? 'Someone commented on your post.' : 'Alguien comentó tu publicación.') : notification.kind === 'reply' ? (english ? 'Someone replied to your comment.' : 'Alguien respondió a tu comentario.') : notification.kind === 'resource_rating' ? (english ? 'Someone rated your resource.' : 'Alguien valoró tu recurso.') : (english ? 'Someone reacted to your post.' : 'Alguien reaccionó a tu publicación.')}<small>{new Date(notification.created_at).toLocaleString(english ? 'en-US' : 'es-MX')}</small></span><span className="notification-state">{notification.read_at ? '' : (english ? 'NEW' : 'NUEVA')}</span></button>)}</div>}
      </section>
      <button className="button button-outline account-signout" onClick={() => void signOutNow()} type="button">{english ? 'Sign out' : 'Cerrar sesión'} ↗</button>
      {peopleDialog && <div className="people-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPeopleDialog(null); }}><section className="people-dialog" role="dialog" aria-modal="true" aria-labelledby="people-dialog-title"><div className="people-dialog-heading"><div><p className="section-index">OCELWAVE / {english ? 'NETWORK' : 'RED'}</p><h2 id="people-dialog-title">{peopleDialog === 'followers' ? (english ? 'Your followers' : 'Tus seguidores') : (english ? 'Accounts you follow' : 'Personas que sigues')}</h2></div><button className="avatar-crop-close" type="button" onClick={() => setPeopleDialog(null)} aria-label={english ? 'Close' : 'Cerrar'}>×</button></div>{peopleLoading ? <p className="notifications-empty">{english ? 'Loading list…' : 'Cargando lista…'}</p> : peopleItems.length === 0 ? <p className="notifications-empty">{english ? 'No visible accounts in this list yet.' : 'Todavía no hay perfiles visibles en esta lista.'}</p> : <div className="people-dialog-list">{peopleItems.map((person) => <Link className="people-dialog-row" to={`/profile/${person.username}`} key={person.id} onClick={() => setPeopleDialog(null)}><span className="people-dialog-avatar">{person.avatarUrl ? <img src={person.avatarUrl} alt="" /> : (person.display_name?.charAt(0).toUpperCase() || 'O')}</span><span><strong>{person.display_name || person.username}</strong><small>@{person.username}</small></span><span aria-hidden="true">↗</span></Link>)}</div>}</section></div>}
      {cropSourceFile && <AvatarCropper file={cropSourceFile} english={english} onCancel={() => setCropSourceFile(null)} onConfirm={(croppedFile) => { setAvatarFile(croppedFile); setCropSourceFile(null); setMessage(english ? 'Photo cropped. Save your profile to apply it.' : 'Foto recortada. Guarda tu perfil para aplicarla.'); }} />}
    </section>
  );
}
