import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type MemberRole = 'user' | 'editor' | 'admin';
type Member = { user_id: string; username: string; display_name: string; role: MemberRole; joined_at: string };
type Community = { id: string; slug: string; name_es: string; name_en: string };
type Assignment = { community_id: string; user_id: string };

export function AdminPeoplePage() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<Member[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [selectedCommunity, setSelectedCommunity] = useState('');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  const load = async () => {
    if (!supabase || !user) { setLoading(false); return; }
    const roleResult = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
    const isAdmin = roleResult.data?.role === 'admin';
    setAllowed(isAdmin);
    if (!isAdmin) { setLoading(false); return; }
    const [memberResult, communityResult, assignmentResult] = await Promise.all([
      supabase.rpc('get_admin_people'),
      supabase.from('communities').select('id,slug,name_es,name_en').eq('is_active', true).order(english ? 'name_en' : 'name_es'),
      supabase.from('community_moderators').select('community_id,user_id'),
    ]);
    if (memberResult.error || communityResult.error || assignmentResult.error) {
      setMessage(english ? 'Could not load member management. Confirm the platform migration is applied.' : 'No se pudo cargar la gestión de miembros. Confirma que se aplicó la migración de plataforma.');
    } else {
      setMembers((memberResult.data ?? []) as Member[]);
      setCommunities((communityResult.data ?? []) as Community[]);
      setAssignments((assignmentResult.data ?? []) as Assignment[]);
      if (!selectedCommunity && communityResult.data?.[0]) setSelectedCommunity(communityResult.data[0].id);
    }
    setLoading(false);
  };

  useEffect(() => { void load(); }, [user, english]);

  const visibleMembers = useMemo(() => members.filter((member) =>
    `${member.display_name} ${member.username} ${member.role}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  ), [members, search]);

  const updateRole = async (member: Member, nextRole: MemberRole) => {
    if (!supabase || member.role === 'admin' || nextRole === 'admin' || member.role === nextRole) return;
    setBusyId(member.user_id); setMessage('');
    const { error } = await supabase.rpc('admin_update_member_role', { p_user_id: member.user_id, p_role: nextRole });
    setBusyId('');
    if (error) setMessage(`${english ? 'Role update failed:' : 'No se pudo actualizar el rol:'} ${error.message}`);
    else {
      setMembers((rows) => rows.map((item) => item.user_id === member.user_id ? { ...item, role: nextRole } : item));
      setMessage(english ? 'Member role updated.' : 'Rol del miembro actualizado.');
    }
  };

  const toggleModerator = async (member: Member) => {
    if (!supabase || !selectedCommunity) return;
    const exists = assignments.some((item) => item.community_id === selectedCommunity && item.user_id === member.user_id);
    setBusyId(member.user_id); setMessage('');
    const { error } = await supabase.rpc('admin_manage_community_moderator', {
      p_community_id: selectedCommunity,
      p_user_id: member.user_id,
      p_action: exists ? 'remove' : 'assign',
    });
    setBusyId('');
    if (error) setMessage(`${english ? 'Moderator assignment failed:' : 'No se pudo cambiar la asignación:'} ${error.message}`);
    else {
      setAssignments((rows) => exists
        ? rows.filter((item) => !(item.community_id === selectedCommunity && item.user_id === member.user_id))
        : [...rows, { community_id: selectedCommunity, user_id: member.user_id }]);
      setMessage(exists
        ? (english ? 'Community moderator assignment removed.' : 'Se retiró la asignación de moderador.')
        : (english ? 'Community moderator assigned.' : 'Moderador asignado a la comunidad.'));
    }
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading member management…' : 'Cargando gestión de miembros…'}</div>;
  if (!isSupabaseConfigured || !allowed) return <div className="page-shell admin-denied"><h1>{english ? 'Administrator access required.' : 'Se requiere acceso de administrador.'}</h1><Link className="button button-outline" to="/">{english ? 'Return home' : 'Volver al inicio'}</Link></div>;

  return (
    <div className="admin-page page-shell">
      <Link className="resource-back" to="/admin/resources">← {english ? 'Resource library' : 'Biblioteca de recursos'}</Link>
      <div className="admin-heading"><p className="eyebrow"><span className="status-dot" />OCELWAVE / ADMIN</p><h1>{english ? 'Members and roles.' : 'Miembros y roles.'}</h1><p>{english ? 'Manage member capabilities and assign moderators to individual communities. Account emails are not exposed in this panel.' : 'Gestiona las capacidades de los miembros y asigna moderadores a comunidades concretas. Este panel no expone los correos de las cuentas.'}</p></div>
      {message && <p className="community-message" role="status">{message}</p>}
      <div className="admin-people-toolbar">
        <label className="community-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={english ? 'Search by name, username, or role' : 'Buscar por nombre, usuario o rol'} /></label>
        <label className="form-field">{english ? 'Community for moderator assignment' : 'Comunidad para asignar moderadores'}<select value={selectedCommunity} onChange={(event) => setSelectedCommunity(event.target.value)}>{communities.map((community) => <option key={community.id} value={community.id}>{english ? community.name_en : community.name_es}</option>)}</select></label>
      </div>
      <div className="admin-people-list">
        {visibleMembers.length === 0 ? <p className="notifications-empty">{english ? 'No members match this search.' : 'No hay miembros que coincidan con la búsqueda.'}</p> : visibleMembers.map((member) => {
          const moderator = assignments.some((item) => item.community_id === selectedCommunity && item.user_id === member.user_id);
          return <article className="admin-people-row" key={member.user_id}>
            <div className="admin-people-identity"><Link className="admin-member-profile-link" to={`/profile/${member.username}`}><strong>{member.display_name || member.username}</strong><span>@{member.username} ↗</span></Link><small>{english ? 'Joined' : 'Se unió'} · {new Date(member.joined_at).toLocaleDateString(english ? 'en-US' : 'es-MX')}</small></div>
            <label className="form-field admin-role-field"><span>{english ? 'Role' : 'Rol'}</span><select value={member.role} disabled={member.role === 'admin' || busyId === member.user_id} onChange={(event) => void updateRole(member, event.target.value as MemberRole)}><option value="user">user</option><option value="editor">editor</option><option value="admin">admin</option></select></label>
            <button className={`button button-small ${moderator ? 'button-outline' : 'button-primary'}`} disabled={busyId === member.user_id || !selectedCommunity} onClick={() => void toggleModerator(member)} type="button">{busyId === member.user_id ? (english ? 'Saving…' : 'Guardando…') : moderator ? (english ? 'Remove moderator' : 'Quitar moderador') : (english ? 'Assign moderator' : 'Asignar moderador')}</button>
          </article>;
        })}
      </div>
      <p className="account-stats-note">{english ? 'The founder administrator account is protected from role changes. Editors do not receive library management access; editorial publishing remains restricted to admin.' : 'La cuenta administradora del fundador está protegida contra cambios de rol. Los editores no reciben acceso para administrar la biblioteca; la publicación editorial permanece reservada a admin.'}</p>
    </div>
  );
}
