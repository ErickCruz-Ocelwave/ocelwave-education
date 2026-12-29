import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { Reveal } from '../components/Reveal';
import { supabase } from '../lib/supabase';

type PublicProfile = {
  id: string; username: string; display_name: string; avatar_path: string | null; bio: string; occupation: string | null;
  interests: string[]; contact_email_public: string | null; social_links: Record<string, unknown>;
  profile_visibility: 'public' | 'members' | 'private'; show_activity: boolean;
};
type PublicPost = { id: string; community_id: string; title: string; body: string; created_at: string };

export function ProfilePage() {
  const { username = '' } = useParams();
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [followerCount, setFollowerCount] = useState<number | null>(null);
  const [following, setFollowing] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setLoading(false); return; }
      setLoading(true); setMessage('');
      const profileResult = await supabase.from('profiles').select('id,username,display_name,avatar_path,bio,occupation,interests,contact_email_public,social_links,profile_visibility,show_activity').eq('username', username).maybeSingle();
      if (!active) return;
      if (profileResult.error || !profileResult.data) { setProfile(null); setLoading(false); return; }
      const target = profileResult.data as PublicProfile;
      setProfile(target);
      if (target.avatar_path) {
        const { data: avatar } = await supabase.storage.from('profile-avatars').createSignedUrl(target.avatar_path, 900);
        if (active && avatar) setAvatarUrl(avatar.signedUrl);
      } else setAvatarUrl('');
      const [countResult, postResult, followResult, blockResult] = await Promise.all([
        supabase.from('profile_activity_counts').select('follower_count,post_count').eq('user_id', target.id).maybeSingle(),
        target.show_activity ? supabase.from('community_posts').select('id,community_id,title,body,created_at').eq('public_author_id', target.id).eq('status', 'published').order('created_at', { ascending: false }).limit(30) : Promise.resolve({ data: [], error: null }),
        user ? supabase.from('follows').select('follower_id').eq('follower_id', user.id).eq('followed_id', target.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        user ? supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id).eq('blocked_id', target.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (!active) return;
      setFollowerCount(countResult.data?.follower_count ?? null);
      setPosts((postResult.data ?? []) as PublicPost[]);
      setFollowing(Boolean(followResult.data));
      setBlocked(Boolean(blockResult.data));
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [username, user]);

  const toggleFollow = async () => {
    if (!supabase || !user || !profile) return;
    const result = following
      ? await supabase.from('follows').delete().eq('follower_id', user.id).eq('followed_id', profile.id)
      : await supabase.from('follows').insert({ follower_id: user.id, followed_id: profile.id });
    if (result.error) setMessage(english ? 'Could not update follow status.' : 'No se pudo actualizar el seguimiento.');
    else { setFollowing((value) => !value); setFollowerCount((value) => value === null ? null : Math.max(0, value + (following ? -1 : 1))); }
  };

  const toggleBlock = async () => {
    if (!supabase || !user || !profile) return;
    const result = blocked
      ? await supabase.from('user_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', profile.id)
      : await supabase.from('user_blocks').insert({ blocker_id: user.id, blocked_id: profile.id });
    if (result.error) setMessage(english ? 'Could not update block status.' : 'No se pudo actualizar el bloqueo.');
    else setBlocked((value) => !value);
  };

  const submitReport = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user || !profile) return;
    const { error } = await supabase.from('community_reports').insert({ reporter_id: user.id, target_type: 'profile', target_id: profile.id, reason: reportReason, details: reportDetails.trim() });
    setMessage(error ? (english ? 'Could not send report.' : 'No se pudo enviar el reporte.') : (english ? 'Report sent to the moderation team.' : 'Reporte enviado al equipo de moderación.'));
    if (!error) { setReportOpen(false); setReportDetails(''); }
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading profile…' : 'Cargando perfil…'}</div>;
  if (!profile) return <div className="page-shell resource-state"><p className="section-index">{english ? 'PROFILE NOT AVAILABLE' : 'PERFIL NO DISPONIBLE'}</p><h1>{english ? 'This profile could not be found or is private.' : 'No se encontró el perfil o es privado.'}</h1><Link className="button button-outline" to="/community">{english ? 'Explore community' : 'Explorar comunidad'}</Link></div>;
  const links = (Array.isArray(profile.social_links?.links) ? (profile.social_links.links as string[]) : []).filter((link) => {
    try { return new URL(link).protocol === 'https:'; } catch { return false; }
  });
  return (
    <div className="profile-page page-shell">
      <Reveal className="public-profile-card">
        <div className="public-profile-avatar">{avatarUrl ? <img src={avatarUrl} alt={english ? `${profile.display_name}'s profile photo` : `Foto de perfil de ${profile.display_name}`} /> : <span aria-hidden="true">{profile.display_name.trim().charAt(0).toUpperCase() || 'O'}</span>}</div>
        <p className="eyebrow"><span className="status-dot" />OCELWAVE / {english ? 'PROFILE' : 'PERFIL'}</p>
        <h1>{profile.display_name || profile.username}</h1>
        <p className="profile-handle-large">@{profile.username}</p>
        {profile.occupation && <p className="profile-occupation">{profile.occupation}</p>}
        {profile.bio && <p className="profile-bio">{profile.bio}</p>}
        <div className="profile-stats">{followerCount !== null && <span><strong>{followerCount}</strong> {english ? 'followers' : 'seguidores'}</span>}<span>{profile.interests.length} {english ? 'interests' : 'intereses'}</span></div>
        {profile.interests.length > 0 && <div className="profile-interest-list">{profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div>}
        {profile.contact_email_public && <a className="profile-contact" href={`mailto:${profile.contact_email_public}`}>{profile.contact_email_public}</a>}
        {links.length > 0 && <div className="profile-social-list">{links.map((link) => <a href={link} key={link} target="_blank" rel="noopener noreferrer">{new URL(link).hostname.replace(/^www\./, '')} ↗</a>)}</div>}
        {user && user.id !== profile.id && <div className="profile-actions"><button className={`button ${following ? 'button-outline' : 'button-primary'}`} onClick={() => void toggleFollow()} type="button">{following ? (english ? 'Following' : 'Siguiendo') : (english ? 'Follow' : 'Seguir')} {following ? '✓' : '+'}</button><button className="button button-outline" onClick={() => void toggleBlock()} type="button">{blocked ? (english ? 'Unblock' : 'Desbloquear') : (english ? 'Block' : 'Bloquear')}</button><button className="report-trigger" onClick={() => setReportOpen((open) => !open)} type="button">{english ? 'Report profile' : 'Reportar perfil'}</button></div>}
        {message && <p className="community-message" role="status">{message}</p>}
        {reportOpen && <form className="post-report-form" onSubmit={(event) => void submitReport(event)}><select required value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option value="">{english ? 'Choose a reason' : 'Elige un motivo'}</option>{['impersonation', 'harassment', 'spam', 'other'].map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select><textarea maxLength={2000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder={english ? 'Details (optional)' : 'Detalles (opcional)'} /><button className="button button-small button-outline" type="submit">{english ? 'Send report' : 'Enviar reporte'}</button></form>}
      </Reveal>
      {profile.show_activity && <section className="profile-post-section"><div className="notifications-heading"><div><p className="section-index">02 / {english ? 'PUBLIC ACTIVITY' : 'ACTIVIDAD PÚBLICA'}</p><h2>{english ? 'Community posts' : 'Publicaciones en comunidad'}</h2></div></div>{posts.length === 0 ? <p className="notifications-empty">{english ? 'No public posts yet.' : 'Todavía no hay publicaciones públicas.'}</p> : <div className="community-post-list">{posts.map((post) => <article className="community-post-card" key={post.id}>{post.title && <h3>{post.title}</h3>}<p className="community-post-body">{post.body}</p><time>{new Date(post.created_at).toLocaleDateString(english ? 'en-US' : 'es-MX')}</time><Link className="text-link" to={`/community`}>{english ? 'Community' : 'Comunidad'} ↗</Link></article>)}</div>}</section>}
    </div>
  );
}
