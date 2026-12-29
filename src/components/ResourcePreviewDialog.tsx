import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { localizeCategory, type Category, type Resource } from '../lib/resources';
import { supabase } from '../lib/supabase';
import { ResourceRating } from './ResourceRating';

const PdfDocumentViewer = lazy(() => import('./PdfDocumentViewer').then((module) => ({ default: module.PdfDocumentViewer })));

export function ResourcePreviewDialog({
  resource,
  category,
  onClose,
}: {
  resource: Resource;
  category: Category | null;
  onClose: () => void;
}) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [fileUrl, setFileUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const hasFullAccess = Boolean(user && resource.full_file_path);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setLoading(false); return; }
      const full = Boolean(user && resource.full_file_path);
      const path = full ? resource.full_file_path : resource.preview_file_path;
      const bucket = full ? 'resource-files' : 'resource-previews';
      if (path) {
        const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 900);
        if (active && error) setMessage(english ? 'The preview could not be opened.' : 'No se pudo abrir la vista previa.');
        if (active && data) setFileUrl(data.signedUrl);
      }
      if (user) {
        const [viewResult, favoriteResult] = await Promise.all([
          supabase.rpc('record_resource_view', { p_resource_id: resource.id }),
          supabase.from('favorites').select('resource_id').eq('user_id', user.id).eq('resource_id', resource.id).maybeSingle(),
        ]);
        if (active) {
          if (viewResult.error) setMessage(english ? 'Reading history could not be updated.' : 'No se pudo actualizar el historial de lectura.');
          setFavorite(Boolean(favoriteResult.data));
        }
      }
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [english, resource, user]);

  const toggleFavorite = async () => {
    if (!supabase || !user) return;
    const response = favorite
      ? await supabase.from('favorites').delete().eq('user_id', user.id).eq('resource_id', resource.id)
      : await supabase.from('favorites').insert({ user_id: user.id, resource_id: resource.id });
    if (response.error) setMessage(english ? 'Could not update saved resources.' : 'No se pudo actualizar la lista de guardados.');
    else setFavorite((current) => !current);
  };

  const download = async () => {
    if (!supabase || !user || !resource.full_file_path) return;
    const { data, error } = await supabase.storage.from('resource-files').createSignedUrl(resource.full_file_path, 120, { download: true });
    if (error || !data) { setMessage(english ? 'Could not prepare the download.' : 'No se pudo preparar la descarga.'); return; }
    await supabase.from('downloads').insert({ user_id: user.id, resource_id: resource.id, status: 'requested' });
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const reportResource = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user) return;
    const { error } = await supabase.from('community_reports').insert({ reporter_id: user.id, target_type: 'resource', target_id: resource.id, reason: reportReason, details: reportDetails.trim() });
    setReportMessage(error ? (english ? 'Could not send the report. You may have already reported this resource.' : 'No se pudo enviar el reporte. Tal vez ya reportaste este recurso.') : (english ? 'Report sent to moderation.' : 'Reporte enviado a moderación.'));
    if (!error) { setReportOpen(false); setReportDetails(''); setReportReason(''); }
  };

  return (
    <div className="resource-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="resource-modal" role="dialog" aria-modal="true" aria-labelledby="resource-modal-title">
        <header className="resource-modal-header">
          <div><span className="section-index">{category ? localizeCategory(category, i18n.language) : (english ? 'RESOURCE' : 'RECURSO')}</span><h2 id="resource-modal-title">{resource.title}</h2></div>
          <button className="modal-close" onClick={onClose} type="button" aria-label={english ? 'Close resource details' : 'Cerrar detalle del recurso'}>×</button>
        </header>
        <div className="resource-modal-body">
          <div className="resource-modal-main">
            <p className="resource-modal-summary">{resource.summary}</p>
            <div className="resource-detail-meta">
              <span>{resource.level === 'all' ? (english ? 'All levels' : 'Todos los niveles') : resource.level}</span>
              <span>{resource.format.toUpperCase()}</span>
              <span>{new Date(resource.published_at ?? resource.created_at).toLocaleDateString(english ? 'en-US' : 'es-MX')}</span>
              {resource.author_name && <span>{resource.author_name}</span>}
              {resource.page_count && <span>{resource.page_count} {english ? 'pages' : 'páginas'}</span>}
            </div>
            {resource.description && <div className="resource-modal-description">{resource.description.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}</div>}
            <div className="resource-modal-reader">
              {loading ? <div className="pdf-stage" role="status">{english ? 'Preparing preview…' : 'Preparando vista previa…'}</div> : fileUrl ? (
                <Suspense fallback={<div className="pdf-stage" role="status">{english ? 'Opening PDF viewer…' : 'Abriendo el visor PDF…'}</div>}>
                  <PdfDocumentViewer fileUrl={fileUrl} english={english} />
                </Suspense>
              ) : resource.source_url ? <div className="resource-link-panel"><h3>{english ? 'This resource opens on its source site.' : 'Este recurso se consulta en su sitio de origen.'}</h3><a className="button button-primary" href={resource.source_url} target="_blank" rel="noopener noreferrer">{english ? 'Open source' : 'Abrir fuente'} ↗</a></div>
                : <div className="resource-link-panel"><h3>{english ? 'A preview has not been attached yet.' : 'Todavía no se ha adjuntado una vista previa.'}</h3><p>{english ? 'Sign in to access the full document when it is available.' : 'Inicia sesión para consultar el documento completo cuando esté disponible.'}</p><Link className="button button-outline" to="/login">{english ? 'Sign in' : 'Iniciar sesión'} ↗</Link></div>}
            </div>
          </div>
          <aside className="resource-modal-actions">
            <span className="section-index">{english ? 'RESOURCE ACTIONS' : 'ACCIONES DEL RECURSO'}</span>
            <ResourceRating resourceId={resource.id} userId={user?.id} english={english} />
            {user ? <button className="button button-outline" type="button" onClick={() => void toggleFavorite()}>{favorite ? (english ? 'Saved' : 'Guardado') : (english ? 'Save resource' : 'Guardar recurso')} ☆</button> : <Link className="button button-outline" to="/login">{english ? 'Sign in to save' : 'Inicia sesión para guardar'}</Link>}
            {hasFullAccess && <button className="button button-primary" type="button" onClick={() => void download()}>{english ? 'Download full PDF' : 'Descargar PDF completo'} ↓</button>}
            {user ? <button className="report-trigger" type="button" onClick={() => setReportOpen((open) => !open)}>{english ? 'Report this resource' : 'Reportar este recurso'}</button> : <Link className="rating-signin" to="/login">{english ? 'Sign in to report' : 'Inicia sesión para reportar'}</Link>}
            {reportOpen && <form className="post-report-form" onSubmit={(event) => void reportResource(event)}><select required value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option value="">{english ? 'Choose a reason' : 'Elige un motivo'}</option>{['copyright', 'incorrect-information', 'spam', 'impersonation', 'other'].map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select><textarea maxLength={2000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder={english ? 'Details (optional)' : 'Detalles (opcional)'} /><button className="button button-small button-outline" type="submit">{english ? 'Send report' : 'Enviar reporte'}</button></form>}
            {reportMessage && <p className="resource-action-message" role="status">{reportMessage}</p>}
            {resource.license_name && <p className="resource-license"><strong>{english ? 'License' : 'Licencia'}</strong><span>{resource.license_name}</span></p>}
            {!user && resource.preview_file_path && <p className="preview-access-note">{english ? 'Preview: first 15 pages. Sign in for the full resource and downloads.' : 'Vista previa: primeras 15 páginas. Inicia sesión para ver el recurso completo y descargarlo.'}</p>}
            {message && <p className="resource-action-message" role="status">{message}</p>}
          </aside>
        </div>
      </section>
    </div>
  );
}
