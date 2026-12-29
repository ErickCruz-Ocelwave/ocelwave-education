import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { Reveal } from '../components/Reveal';
import { ResourceSponsorDisclosure } from '../components/ResourceSponsorDisclosure';
import { localizeCategory, resourceSelect, type Category, type Resource } from '../lib/resources';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const PdfDocumentViewer = lazy(() => import('../components/PdfDocumentViewer').then((module) => ({ default: module.PdfDocumentViewer })));

export function ResourceDetailPage() {
  const { slug = '' } = useParams();
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [resource, setResource] = useState<Resource | null>(null);
  const [category, setCategory] = useState<Category | null>(null);
  const [pdfUrl, setPdfUrl] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      const { data, error: resourceError } = await supabase.from('resources').select(resourceSelect).eq('slug', slug).eq('status', 'published').maybeSingle();
      if (!active) return;
      if (resourceError) {
        setError(english ? 'This resource could not be loaded.' : 'No se pudo cargar este recurso.');
        setLoading(false);
        return;
      }
      if (!data) {
        setResource(null);
        setLoading(false);
        return;
      }
      const item = data as Resource;
      setResource(item);
      const categoryResult = await supabase.from('categories').select('id,slug,name_es,name_en,description_es,description_en,sort_order').eq('id', item.category_id).maybeSingle();
      if (active) setCategory((categoryResult.data as Category | null) ?? null);
      const path = user && item.full_file_path ? item.full_file_path : item.preview_file_path;
      const bucket = user && item.full_file_path ? 'resource-files' : 'resource-previews';
      if (path) {
        const { data: signed, error: signedError } = await supabase.storage.from(bucket).createSignedUrl(path, 900);
        if (active && !signedError) setPdfUrl(signed.signedUrl);
      }
      if (user) {
        const [viewResult, favoriteResult] = await Promise.all([
          supabase.rpc('record_resource_view', { p_resource_id: item.id }),
          supabase.from('favorites').select('resource_id').eq('user_id', user.id).eq('resource_id', item.id).maybeSingle(),
        ]);
        if (active) {
          if (viewResult.error) setActionMessage(english ? 'Reading history is unavailable right now.' : 'El historial de lectura no está disponible por ahora.');
          setFavorite(Boolean(favoriteResult.data));
        }
      }
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [english, slug, user]);

  const toggleFavorite = async () => {
    if (!supabase || !user || !resource) return;
    setActionMessage('');
    if (favorite) {
      const { error: deleteError } = await supabase.from('favorites').delete().eq('user_id', user.id).eq('resource_id', resource.id);
      if (deleteError) setActionMessage(english ? 'Could not remove the saved resource.' : 'No se pudo quitar el recurso guardado.');
      else setFavorite(false);
    } else {
      const { error: insertError } = await supabase.from('favorites').insert({ user_id: user.id, resource_id: resource.id });
      if (insertError) setActionMessage(english ? 'Could not save this resource.' : 'No se pudo guardar este recurso.');
      else setFavorite(true);
    }
  };

  const downloadResource = async () => {
    if (!supabase || !user || !resource?.full_file_path) return;
    const { data, error: signedError } = await supabase.storage.from('resource-files').createSignedUrl(resource.full_file_path, 120, { download: true });
    if (signedError || !data) {
      setActionMessage(english ? 'The download link could not be created.' : 'No se pudo crear el enlace de descarga.');
      return;
    }
    const { error: logError } = await supabase.from('downloads').insert({ user_id: user.id, resource_id: resource.id, status: 'requested' });
    if (logError) setActionMessage(english ? 'The file is ready, but its download could not be logged.' : 'El archivo está listo, pero no se pudo registrar la descarga.');
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading resource…' : 'Cargando recurso…'}</div>;
  if (!isSupabaseConfigured) return <div className="page-shell resource-state"><p className="section-index">OCELWAVE / {english ? 'LIBRARY' : 'BIBLIOTECA'}</p><h1>{english ? 'Connect Supabase to open resources.' : 'Conecta Supabase para abrir recursos.'}</h1><Link className="button button-outline" to="/library">{english ? 'Back to library' : 'Volver a la biblioteca'}</Link></div>;
  if (error || !resource) return <div className="page-shell resource-state"><p className="section-index">{english ? 'RESOURCE NOT FOUND' : 'RECURSO NO ENCONTRADO'}</p><h1>{error || (english ? 'This resource is not available.' : 'Este recurso no está disponible.')}</h1><Link className="button button-outline" to="/library">{english ? 'Back to library' : 'Volver a la biblioteca'}</Link></div>;

  const levelLabel = resource.level === 'all' ? (english ? 'All levels' : 'Todos los niveles') : resource.level;

  return (
    <div className="resource-detail page-shell">
      <Link className="resource-back" to="/library">← {english ? 'Library' : 'Biblioteca'}</Link>
      <Reveal className="resource-detail-heading">
        <p className="eyebrow"><span className="status-dot" />{category ? localizeCategory(category, i18n.language) : (english ? 'LEARNING RESOURCE' : 'RECURSO EDUCATIVO')}</p>
        <h1>{resource.title}</h1>
        <p className="resource-detail-summary">{resource.summary}</p>
        <div className="resource-detail-meta">
          <span>{levelLabel}</span><span>{resource.format.toUpperCase()}</span><span>{resource.language.toUpperCase()}</span>
          {resource.page_count && <span>{resource.page_count} {english ? 'pages' : 'páginas'}</span>}
          {resource.author_name && <span>{english ? 'By' : 'Por'} {resource.author_name}</span>}
        </div>
      </Reveal>

      <div className="resource-detail-layout">
        <section className="resource-reader" aria-label={english ? 'Resource reader' : 'Lector del recurso'}>
          {pdfUrl ? (
            <Suspense fallback={<div className="pdf-stage" role="status">{english ? 'Opening document viewer…' : 'Abriendo el visor…'}</div>}>
              <PdfDocumentViewer fileUrl={pdfUrl} english={english} />
            </Suspense>
          ) : resource.source_url ? (
            <div className="resource-link-panel">
              <span className="section-index">{english ? 'EXTERNAL RESOURCE' : 'RECURSO EXTERNO'}</span>
              <h2>{english ? 'Continue with the source.' : 'Continúa en la fuente original.'}</h2>
              <p>{english ? 'This resource opens on its source website.' : 'Este recurso se consulta en el sitio de su fuente.'}</p>
              <a className="button button-primary" href={resource.source_url} target="_blank" rel="noopener noreferrer">{english ? 'Open source' : 'Abrir fuente'} <span aria-hidden="true">↗</span></a>
            </div>
          ) : (
            <div className="resource-link-panel">
              <span className="section-index">{english ? 'DOCUMENT PREVIEW' : 'VISTA PREVIA DEL DOCUMENTO'}</span>
              <h2>{english ? 'Sign in to read this resource.' : 'Inicia sesión para consultar este recurso.'}</h2>
              <p>{english ? 'Full documents are available to signed-in members.' : 'Los documentos completos están disponibles para usuarios con sesión iniciada.'}</p>
              <Link className="button button-outline" to="/login">{english ? 'Sign in' : 'Iniciar sesión'} <span aria-hidden="true">↗</span></Link>
            </div>
          )}
        </section>

        <aside className="resource-side-panel">
          <p className="section-index">{english ? 'ABOUT THIS RESOURCE' : 'SOBRE ESTE RECURSO'}</p>
          <div className="resource-description">{resource.description ? resource.description.split('\n').map((line, index) => <p key={`${index}-${line}`}>{line}</p>) : <p>{resource.summary}</p>}</div>
          <div className="resource-actions">
            {user ? <button className="button button-outline" onClick={() => void toggleFavorite()} type="button">{favorite ? (english ? 'Saved ✓' : 'Guardado ✓') : (english ? 'Save resource' : 'Guardar recurso')} <span aria-hidden="true">☆</span></button> : <Link className="button button-outline" to="/login">{english ? 'Sign in to save' : 'Inicia sesión para guardar'} <span aria-hidden="true">↗</span></Link>}
            {user && resource.full_file_path && <button className="button button-primary" onClick={() => void downloadResource()} type="button">{english ? 'Download PDF' : 'Descargar PDF'} <span aria-hidden="true">↓</span></button>}
          </div>
          <ResourceSponsorDisclosure resourceId={resource.id} />
          {resource.license_name && <p className="resource-license"><strong>{english ? 'License' : 'Licencia'}</strong><span>{resource.license_name}</span></p>}
          {resource.source_url && <a className="resource-source-link" href={resource.source_url} target="_blank" rel="noopener noreferrer">{english ? 'View original source' : 'Consultar la fuente original'} <span aria-hidden="true">↗</span></a>}
          {actionMessage && <p className="resource-action-message" role="status">{actionMessage}</p>}
        </aside>
      </div>
    </div>
  );
}
