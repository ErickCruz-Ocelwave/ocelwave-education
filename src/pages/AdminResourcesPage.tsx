import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { Reveal } from '../components/Reveal';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type AdminResourceRow = { id: string; title: string; slug: string; status: string; updated_at: string };
type AdminStats = { total_accounts: number; published_resources: number; active_communities: number; published_posts: number; open_reports: number };
const emptyStats: AdminStats = { total_accounts: 0, published_resources: 0, active_communities: 0, published_posts: 0, open_reports: 0 };

export function AdminResourcesPage() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const english = i18n.language.startsWith('en');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rows, setRows] = useState<AdminResourceRow[]>([]);
  const [stats, setStats] = useState<AdminStats>(emptyStats);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user) {
        setAllowed(false);
        setLoading(false);
        return;
      }
      const roleResult = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
      const canManage = roleResult.data?.role === 'admin';
      if (!active) return;
      setAllowed(canManage);
      setIsAdmin(roleResult.data?.role === 'admin');
      if (canManage) {
        const [listResult, statsResult] = await Promise.all([
          supabase.from('resources').select('id,title,slug,status,updated_at').order('updated_at', { ascending: false }),
          supabase.rpc('get_admin_platform_stats').single(),
        ]);
        if (!active) return;
        if (listResult.error) setError(listResult.error.message);
        else setRows((listResult.data ?? []) as AdminResourceRow[]);
        if (statsResult.error) setError((current) => current || (english ? 'Could not load platform statistics.' : 'No se pudieron cargar las estadísticas generales.'));
        else setStats(statsResult.data as AdminStats);
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [user]);

  if (loading) return <div className="route-status" role="status">{english ? 'Checking permissions…' : 'Comprobando permisos…'}</div>;
  if (!isSupabaseConfigured || !allowed) return <div className="page-shell admin-denied"><p className="section-index">OCELWAVE / ADMIN</p><h1>{english ? 'You do not have access to this area.' : 'No tienes acceso a esta área.'}</h1><p>{english ? 'Only the founder administrator can access editorial management.' : 'Solo la cuenta de administración del fundador puede gestionar la biblioteca.'}</p></div>;

  return (
    <div className="admin-page page-shell">
      <Reveal className="admin-heading">
        <p className="eyebrow"><span className="status-dot" />OCELWAVE / ADMIN</p>
        <h1>{english ? 'Resource library.' : 'Biblioteca de recursos.'}</h1>
        <p>{english ? 'Add, edit, and publish the learning material shown in the public library.' : 'Añade, edita y publica el material educativo que aparece en la biblioteca pública.'}</p>
        <Link className="button button-primary" to="/admin/resources/new">{english ? 'Add resource' : 'Añadir recurso'} <span aria-hidden="true">＋</span></Link>
        {isAdmin && <div className="admin-shortcuts"><Link className="button button-outline admin-moderation-link" to="/admin/community">{english ? 'Community moderation' : 'Moderación de comunidad'} ↗</Link><Link className="button button-outline" to="/admin/sponsors">{english ? 'Sponsorships' : 'Patrocinios'} ↗</Link><Link className="button button-outline" to="/admin/users">{english ? 'Members and roles' : 'Miembros y roles'} ↗</Link></div>}
      </Reveal>
      <section className="admin-platform-stats" aria-label={english ? 'Platform overview' : 'Resumen de la plataforma'}>
        {[
          [english ? 'Accounts' : 'Cuentas', stats.total_accounts],
          [english ? 'Published resources' : 'Recursos publicados', stats.published_resources],
          [english ? 'Active communities' : 'Comunidades activas', stats.active_communities],
          [english ? 'Published posts' : 'Publicaciones visibles', stats.published_posts],
          [english ? 'Open reports' : 'Reportes abiertos', stats.open_reports],
        ].map(([label, value]) => <article className="admin-platform-stat" key={String(label)}><strong>{Number(value).toLocaleString(english ? 'en-US' : 'es-MX')}</strong><span>{label}</span></article>)}
      </section>
      {error && <p className="admin-error" role="alert">{english ? 'Could not load resources.' : 'No se pudieron cargar los recursos.'} {error}</p>}
      <div className="admin-resource-list">
        {rows.length === 0 ? <div className="library-state library-empty"><h2>{english ? 'No resources yet.' : 'Todavía no hay recursos.'}</h2><p>{english ? 'New drafts will appear here.' : 'Los borradores nuevos aparecerán aquí.'}</p></div> : rows.map((row) => (
          <Link className="admin-resource-row" key={row.id} to={`/admin/resources/${row.id}/edit`}>
            <span><strong>{row.title}</strong><small>/{row.slug}</small></span>
            <span className={`admin-status status-${row.status}`}>{row.status}</span>
            <span>{new Date(row.updated_at).toLocaleDateString(english ? 'en-US' : 'es-MX')}</span>
            <span aria-hidden="true">↗</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
