import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { supabase } from '../lib/supabase';

type Report = { id: string; reporter_id: string; target_type: string; target_id: string; community_id: string | null; reason: string; details: string; status: string; created_at: string };
type CommunityName = { id: string; slug: string; name_es: string; name_en: string };
type AuditAction = { id: string; moderator_id: string; community_id: string | null; target_type: string; target_id: string; action: string; reason: string; created_at: string };

export function CommunityModerationPage() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [auditActions, setAuditActions] = useState<AuditAction[]>([]);
  const [communities, setCommunities] = useState<Record<string, CommunityName>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase || !user) { setAllowed(false); setLoading(false); return; }
      const [roleResult, assignmentResult] = await Promise.all([
        supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
        supabase.from('community_moderators').select('community_id').eq('user_id', user.id),
      ]);
      const admin = roleResult.data?.role === 'admin';
      const canModerate = admin || Boolean(assignmentResult.data?.length);
      if (!active) return;
      setAllowed(canModerate);
      setIsAdmin(admin);
      if (!canModerate) { setLoading(false); return; }
      const [reportResult, communityResult, auditResult] = await Promise.all([
        supabase.from('community_reports').select('id,reporter_id,target_type,target_id,community_id,reason,details,status,created_at').in('status', ['open', 'under_review']).order('created_at', { ascending: true }).limit(100),
        supabase.from('communities').select('id,slug,name_es,name_en').eq('is_active', true),
        supabase.from('moderation_actions').select('id,moderator_id,community_id,target_type,target_id,action,reason,created_at').order('created_at', { ascending: false }).limit(50),
      ]);
      if (!active) return;
      if (reportResult.error) setMessage(english ? 'Could not load reports.' : 'No se pudieron cargar los reportes.');
      else setReports((reportResult.data ?? []) as Report[]);
      setCommunities(Object.fromEntries(((communityResult.data ?? []) as CommunityName[]).map((item) => [item.id, item])));
      if (!auditResult.error) setAuditActions((auditResult.data ?? []) as AuditAction[]);
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [english, user]);

  const act = async (report: Report, action: string, targetType = report.target_type, targetId = report.target_id) => {
    if (!supabase) return;
    const reason = reasons[report.id]?.trim();
    if (!reason) { setMessage(english ? 'Add an audit reason before taking action.' : 'Escribe un motivo para la auditoría antes de actuar.'); return; }
    setBusyId(report.id); setMessage('');
    const { error } = await supabase.rpc('moderate_community_item', {
      p_target_type: targetType,
      p_target_id: targetId,
      p_action: action,
      p_reason: reason,
      p_community_id: report.community_id,
      p_suspend_until: null,
    });
    setBusyId('');
    if (error) setMessage(`${english ? 'Moderation action failed:' : 'No se pudo completar la acción:'} ${error.message}`);
    else {
      if (targetType === 'report') setReports((rows) => rows.filter((item) => item.id !== report.id));
      else {
        const { error: resolveError } = await supabase.rpc('moderate_community_item', {
          p_target_type: 'report', p_target_id: report.id, p_action: 'resolve', p_reason: reason,
          p_community_id: report.community_id, p_suspend_until: null,
        });
        if (!resolveError) setReports((rows) => rows.filter((item) => item.id !== report.id));
      }
    }
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading reports…' : 'Cargando reportes…'}</div>;
  if (!allowed) return <div className="page-shell admin-denied"><h1>{english ? 'You do not have moderation access.' : 'No tienes acceso a moderación.'}</h1><Link className="button button-outline" to="/community">{english ? 'Return to community' : 'Volver a comunidad'}</Link></div>;
  return (
    <div className="moderation-page page-shell"><div className="admin-heading"><p className="eyebrow"><span className="status-dot" />OCELWAVE / MODERATION</p><h1>{english ? 'Community reports.' : 'Reportes de comunidad.'}</h1><p>{english ? 'Review reports and record every moderation action with a reason.' : 'Revisa reportes y registra cada acción de moderación con su motivo.'}</p></div>{message && <p className="admin-error" role="alert">{message}</p>}{reports.length === 0 ? <div className="library-state library-empty"><h2>{english ? 'No open reports.' : 'No hay reportes pendientes.'}</h2><p>{english ? 'New reports will appear here.' : 'Los nuevos reportes aparecerán aquí.'}</p></div> : <div className="moderation-list">{reports.map((report) => <article className="moderation-card" key={report.id}><div className="moderation-meta"><span>{report.target_type}</span><span>{report.reason}</span><time>{new Date(report.created_at).toLocaleString(english ? 'en-US' : 'es-MX')}</time>{report.community_id && communities[report.community_id] && <Link to={`/community/${communities[report.community_id].slug}`}>{english ? communities[report.community_id].name_en : communities[report.community_id].name_es}</Link>}</div><p>{report.details || (english ? 'No additional details were submitted.' : 'No se añadieron detalles.')}</p><small>{english ? 'Target ID' : 'ID del elemento'}: {report.target_id}</small><label className="form-field">{english ? 'Moderation reason (audit log)' : 'Motivo de moderación (registro de auditoría)'}<textarea required minLength={3} maxLength={1000} rows={2} value={reasons[report.id] ?? ''} onChange={(event) => setReasons((items) => ({ ...items, [report.id]: event.target.value }))} /></label><div className="moderation-actions">{(report.target_type === 'post' || report.target_type === 'comment') && <button className="button button-outline" disabled={busyId === report.id} onClick={() => void act(report, 'hide')} type="button">{english ? 'Hide content' : 'Ocultar contenido'}</button>}{report.target_type === 'profile' && isAdmin && <button className="button button-outline" disabled={busyId === report.id} onClick={() => void act(report, 'suspend')} type="button">{english ? 'Suspend account' : 'Suspender cuenta'}</button>}<button className="button button-primary" disabled={busyId === report.id} onClick={() => void act(report, 'resolve', 'report', report.id)} type="button">{english ? 'Resolve report' : 'Resolver reporte'} ✓</button><button className="report-trigger" disabled={busyId === report.id} onClick={() => void act(report, 'dismiss', 'report', report.id)} type="button">{english ? 'Dismiss' : 'Descartar'}</button></div></article>)}</div>}
      <section className="moderation-audit"><div className="notifications-heading"><div><p className="section-index">02 / AUDIT LOG</p><h2>{english ? 'Recent actions' : 'Acciones recientes'}</h2></div></div>{auditActions.length === 0 ? <p className="notifications-empty">{english ? 'Moderation actions will be recorded here.' : 'Las acciones de moderación aparecerán aquí.'}</p> : <div className="moderation-list">{auditActions.map((action) => <article className="moderation-audit-row" key={action.id}><div className="moderation-meta"><span>{action.action}</span><span>{action.target_type}</span><time>{new Date(action.created_at).toLocaleString(english ? 'en-US' : 'es-MX')}</time></div><p>{action.reason}</p><small>{english ? 'Target ID' : 'ID del elemento'}: {action.target_id}</small></article>)}</div>}</section>
    </div>
  );
}
