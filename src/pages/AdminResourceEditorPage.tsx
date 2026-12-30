import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { resourceSelect, type Category, type Resource } from '../lib/resources';
import { makeFirstPagesPreview, readPdfMetadata } from '../lib/pdfTools';

type SourceType = Resource['source_type'];
type ResourceKind = Resource['resource_type'];

export function AdminResourceEditorPage() {
  const { resourceId } = useParams();
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const english = i18n.language.startsWith('en');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<{ id: string; category_id: string; name_es: string; name_en: string; sort_order: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [author, setAuthor] = useState('');
  const [language, setLanguage] = useState('es');
  const [level, setLevel] = useState<Resource['level']>('all');
  const [format, setFormat] = useState<Resource['format']>('pdf');
  const [kind, setKind] = useState<ResourceKind>('guide');
  const [sourceType, setSourceType] = useState<SourceType>('original');
  const [sourceUrl, setSourceUrl] = useState('');
  const [license, setLicense] = useState('');
  const [pageCount, setPageCount] = useState('');
  const [fullPdf, setFullPdf] = useState<File | null>(null);
  const [previewPdf, setPreviewPdf] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [existing, setExisting] = useState<Resource | null>(null);
  const [metadataMessage, setMetadataMessage] = useState('');
  const [readingMetadata, setReadingMetadata] = useState(false);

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
      if (!canManage) {
        setLoading(false);
        return;
      }
      const categoryResult = await supabase.from('categories').select('id,slug,name_es,name_en,description_es,description_en,sort_order').order('sort_order');
      const subcategoryResult = await supabase.from('subcategories').select('id,category_id,name_es,name_en,sort_order').eq('is_active', true).order('sort_order');
      if (!active) return;
      setCategories((categoryResult.data ?? []) as Category[]);
      setSubcategories((subcategoryResult.data ?? []) as { id: string; category_id: string; name_es: string; name_en: string; sort_order: number }[]);
      if (!resourceId && categoryResult.data?.[0]) setCategoryId(categoryResult.data[0].id);
      if (resourceId) {
        const resourceResult = await supabase.from('resources').select(resourceSelect).eq('id', resourceId).maybeSingle();
        if (!active) return;
        if (resourceResult.error || !resourceResult.data) setMessage(english ? 'Could not load this resource.' : 'No se pudo cargar este recurso.');
        else {
          const item = resourceResult.data as Resource;
          setExisting(item);
          setTitle(item.title); setSlug(item.slug); setSummary(item.summary); setDescription(item.description);
          setCategoryId(item.category_id); setSubcategoryId(item.subcategory_id ?? ''); setAuthor(item.author_name ?? ''); setLanguage(item.language); setLevel(item.level);
          setFormat(item.format); setKind(item.resource_type); setSourceType(item.source_type); setSourceUrl(item.source_url ?? '');
          setLicense(item.license_name ?? ''); setPageCount(item.page_count?.toString() ?? '');
        }
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [english, resourceId, user]);

  const makeSlug = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const extractPdfMetadata = async (selectedFile: File | null = fullPdf) => {
    if (!selectedFile) {
      setMetadataMessage(english ? 'Choose the full PDF first.' : 'Primero selecciona el PDF completo.');
      return;
    }
    setReadingMetadata(true);
    setMetadataMessage('');
    try {
      const metadata = await readPdfMetadata(selectedFile);
      const resolvedTitle = metadata.title || selectedFile.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      setTitle((current) => current || resolvedTitle);
      setSlug((current) => current || makeSlug(resolvedTitle));
      setSummary((current) => current || metadata.summary);
      setAuthor((current) => current || metadata.author);
      setPageCount(String(metadata.pageCount));
      setFormat('pdf');
      setMetadataMessage(english ? `Read metadata and ${metadata.pageCount} pages from the PDF.` : `Metadatos leídos; el PDF tiene ${metadata.pageCount} páginas.`);
    } catch {
      setMetadataMessage(english ? 'Could not read metadata from this PDF. You can enter the fields manually.' : 'No se pudieron leer los metadatos de este PDF. Puedes completar los campos manualmente.');
    } finally {
      setReadingMetadata(false);
    }
  };

  const saveResource = async (publish: boolean) => {
    const client = supabase;
    if (!client || !user) return;
    setMessage('');
    if ((sourceType === 'official_link' || sourceType === 'external_resource') && !sourceUrl.trim()) {
      setMessage(english ? 'Add the source URL before saving.' : 'Añade la URL de la fuente antes de guardar.');
      return;
    }
    if (sourceType === 'licensed' && !license.trim()) {
      setMessage(english ? 'Add the license name before saving.' : 'Añade el nombre de la licencia antes de guardar.');
      return;
    }
    if (publish && !fullPdf && !existing?.full_file_path && !['official_link', 'external_resource'].includes(sourceType)) {
      setMessage(english ? 'Add the full PDF before publishing this resource.' : 'Añade el PDF completo antes de publicar este recurso.');
      return;
    }
    if (fullPdf && (fullPdf.type !== 'application/pdf' || fullPdf.size > 50 * 1024 * 1024)) {
      setMessage(english ? 'The PDF must be a valid PDF file no larger than 50 MB.' : 'El PDF debe ser válido y no superar 50 MB.');
      return;
    }
    if (previewPdf && (previewPdf.type !== 'application/pdf' || previewPdf.size > 50 * 1024 * 1024)) {
      setMessage(english ? 'The preview PDF must be valid and no larger than 50 MB.' : 'El PDF de vista previa debe ser válido y no superar 50 MB.');
      return;
    }
    if (coverFile && (!['image/jpeg', 'image/png', 'image/webp'].includes(coverFile.type) || coverFile.size > 5 * 1024 * 1024)) {
      setMessage(english ? 'The cover must be JPG, PNG, or WebP and no larger than 5 MB.' : 'La portada debe ser JPG, PNG o WebP y no superar 5 MB.');
      return;
    }
    setSaving(true);
    let saveStage = 'preparing resource data';
    try {
      const baseValues = {
        title: title.trim(), slug: slug.trim() || makeSlug(title), summary: summary.trim(), description: description.trim(),
        category_id: categoryId, subcategory_id: subcategoryId || null, author_name: author.trim() || null, author_profile_id: null,
        language: language.trim() || 'es', level, format, page_count: pageCount ? Number(pageCount) : null,
        resource_type: kind, source_type: sourceType, source_url: sourceUrl.trim() || null,
        license_name: license.trim() || null, updated_by: user.id,
      };
      let currentId = resourceId;
      if (!currentId) {
        saveStage = 'creating resource record in public.resources';
        const { data, error: createError } = await client.from('resources').insert({ ...baseValues, status: 'draft', created_by: user.id }).select('id').single();
        if (createError || !data) throw createError ?? new Error('Could not create resource');
        currentId = data.id;
      }

      const upload = async (bucket: string, file: File | null, oldPath: string | null, fileName: string) => {
        if (!file || !currentId) return oldPath;
        saveStage = `uploading ${fileName} to Storage bucket ${bucket}`;
        const path = `${user.id}/${currentId}/${fileName}`;
        const { error: uploadError } = await client.storage.from(bucket).upload(path, file, { upsert: true, contentType: file.type });
        if (uploadError) throw uploadError;
        return path;
      };
      const fullPath = ['original', 'licensed'].includes(sourceType)
        ? await upload('resource-files', fullPdf, existing?.full_file_path ?? null, 'document.pdf')
        : null;
      const previewSource = previewPdf ?? fullPdf;
      const previewFile = previewSource ? await makeFirstPagesPreview(previewSource, 15) : null;
      const previewPath = await upload('resource-previews', previewFile, existing?.preview_file_path ?? null, 'preview.pdf');
      const coverPath = await upload('resource-covers', coverFile, existing?.cover_path ?? null, `cover${coverFile ? `.${coverFile.name.split('.').pop()?.toLowerCase() || 'webp'}` : ''}`);
      const nextStatus = publish ? 'published' : 'draft';
      saveStage = `updating resource record in public.resources (${nextStatus})`;
      const { error: updateError } = await client.from('resources').update({
        ...baseValues, full_file_path: fullPath, preview_file_path: previewPath, cover_path: coverPath,
        status: nextStatus, published_at: publish ? new Date().toISOString() : null,
      }).eq('id', currentId);
      if (updateError) throw updateError;
      navigate('/admin/resources', { replace: true });
    } catch (caught) {
      const error = caught as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown; error?: unknown };
      const parts = [
        typeof error?.message === 'string' ? error.message : '',
        typeof error?.details === 'string' ? `Details: ${error.details}` : '',
        typeof error?.hint === 'string' ? `Hint: ${error.hint}` : '',
        typeof error?.code === 'string' ? `Code: ${error.code}` : '',
        typeof error?.error === 'string' ? error.error : '',
      ].filter(Boolean);
      const detail = parts.length ? parts.join(' | ') : caught instanceof Error ? caught.message : JSON.stringify(caught);
      setMessage(`${english ? 'Save failed' : 'No se pudo guardar'} [${saveStage}]: ${detail || 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading editor…' : 'Cargando editor…'}</div>;
  if (!isSupabaseConfigured || !allowed) return <div className="page-shell admin-denied"><h1>{english ? 'You do not have access to the editor.' : 'No tienes acceso al editor.'}</h1><Link className="button button-outline" to="/">{english ? 'Return home' : 'Volver al inicio'}</Link></div>;

  return (
    <div className="admin-page page-shell">
      <Link className="resource-back" to="/admin/resources">← {english ? 'Resource library' : 'Biblioteca de recursos'}</Link>
      <div className="admin-heading compact"><p className="eyebrow"><span className="status-dot" />OCELWAVE / ADMIN</p><h1>{resourceId ? (english ? 'Edit resource.' : 'Editar recurso.') : (english ? 'Add a resource.' : 'Añadir un recurso.')}</h1><p>{english ? 'Drafts stay private until published.' : 'Los borradores permanecen privados hasta que se publiquen.'}</p></div>
      <form className="resource-editor-form" onSubmit={(event) => { event.preventDefault(); void saveResource(false); }}>
        <div className="editor-fields">
          <label className="form-field">{english ? 'Title' : 'Título'}<input required minLength={2} maxLength={180} value={title} onChange={(event) => { setTitle(event.target.value); if (!resourceId) setSlug(makeSlug(event.target.value)); }} /></label>
          <label className="form-field">Slug<input required value={slug} onChange={(event) => setSlug(makeSlug(event.target.value))} /></label>
          <label className="form-field editor-field-wide">{english ? 'Short description' : 'Resumen'}<textarea required minLength={5} maxLength={360} rows={3} value={summary} onChange={(event) => setSummary(event.target.value)} /></label>
          <label className="form-field editor-field-wide">{english ? 'Description' : 'Descripción'}<textarea rows={7} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          <label className="form-field">{english ? 'Discipline' : 'Disciplina'}<select required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>{categories.map((item) => <option key={item.id} value={item.id}>{english ? item.name_en : item.name_es}</option>)}</select></label>
          <label className="form-field">{english ? 'Subcategory (optional)' : 'Subcategoría (opcional)'}<select value={subcategoryId} onChange={(event) => setSubcategoryId(event.target.value)}><option value="">{english ? 'No subcategory' : 'Sin subcategoría'}</option>{subcategories.filter((item) => item.category_id === categoryId).map((item) => <option key={item.id} value={item.id}>{english ? item.name_en : item.name_es}</option>)}</select></label>
          <label className="form-field">{english ? 'Author (optional)' : 'Autor (opcional)'}<input value={author} onChange={(event) => setAuthor(event.target.value)} /></label>
          <label className="form-field">{english ? 'Language' : 'Idioma'}<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="es">Español</option><option value="en">English</option></select></label>
          <label className="form-field">{english ? 'Level' : 'Nivel'}<select value={level} onChange={(event) => setLevel(event.target.value as Resource['level'])}><option value="all">{english ? 'All levels' : 'Todos'}</option><option value="beginner">{english ? 'Beginner' : 'Inicial'}</option><option value="intermediate">{english ? 'Intermediate' : 'Intermedio'}</option><option value="advanced">{english ? 'Advanced' : 'Avanzado'}</option></select></label>
          <label className="form-field">{english ? 'Format' : 'Formato'}<select value={format} onChange={(event) => setFormat(event.target.value as Resource['format'])}><option value="pdf">PDF</option><option value="epub">EPUB</option><option value="web">Web</option><option value="other">{english ? 'Other' : 'Otro'}</option></select></label>
          <label className="form-field">{english ? 'Resource type' : 'Tipo de recurso'}<select value={kind} onChange={(event) => setKind(event.target.value as ResourceKind)}><option value="guide">{english ? 'Guide' : 'Guía'}</option><option value="manual">{english ? 'Manual' : 'Manual'}</option><option value="ebook">Ebook</option><option value="documentation">{english ? 'Documentation' : 'Documentación'}</option><option value="external">{english ? 'External resource' : 'Recurso externo'}</option></select></label>
          <label className="form-field">{english ? 'Source type' : 'Tipo de fuente'}<select value={sourceType} onChange={(event) => setSourceType(event.target.value as SourceType)}><option value="original">{english ? 'Original' : 'Original'}</option><option value="official_link">{english ? 'Official link' : 'Enlace oficial'}</option><option value="licensed">{english ? 'Licensed' : 'Con licencia'}</option><option value="external_resource">{english ? 'External resource' : 'Recurso externo'}</option></select></label>
          <label className="form-field">{english ? 'Source URL' : 'URL de la fuente'}<input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} /></label>
          <label className="form-field">{english ? 'License name' : 'Nombre de licencia'}<input value={license} onChange={(event) => setLicense(event.target.value)} /></label>
          <label className="form-field">{english ? 'Page count' : 'Número de páginas'}<input type="number" min="1" value={pageCount} onChange={(event) => setPageCount(event.target.value)} /></label>
          <label className="form-field editor-field-wide">{english ? 'Full PDF (private)' : 'PDF completo (privado)'}<input type="file" accept="application/pdf,.pdf" onChange={(event) => { const selected = event.target.files?.[0] ?? null; setFullPdf(selected); setMetadataMessage(''); if (selected) void extractPdfMetadata(selected); }} /><small>{existing?.full_file_path && !fullPdf ? (english ? 'A PDF is already attached.' : 'Ya hay un PDF adjunto.') : (english ? 'Metadata is read automatically when selected. A 15-page preview is generated automatically. Only attach material you can distribute.' : 'Los metadatos se leen al seleccionar el archivo. Se genera una vista previa de 15 páginas. Adjunta solo material que tengas permiso para distribuir.')}</small><button className="button button-small button-outline metadata-button" disabled={!fullPdf || readingMetadata} onClick={() => void extractPdfMetadata()} type="button">{readingMetadata ? (english ? 'Reading…' : 'Leyendo…') : (english ? 'Read metadata again' : 'Volver a leer metadatos')}</button>{metadataMessage && <small role="status">{metadataMessage}</small>}</label>
          <label className="form-field editor-field-wide">{english ? 'Custom PDF preview (optional)' : 'Vista previa PDF personalizada (opcional)'}<input type="file" accept="application/pdf,.pdf" onChange={(event) => setPreviewPdf(event.target.files?.[0] ?? null)} /><small>{english ? 'If provided, it is limited to its first 15 pages.' : 'Si la adjuntas, se limita automáticamente a sus primeras 15 páginas.'}</small></label>
          <label className="form-field">{english ? 'Cover image (optional)' : 'Imagen de portada (opcional)'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)} /></label>
        </div>
        {message && <p className="admin-error" role="alert">{message}</p>}
        <div className="editor-actions">
          <button className="button button-outline" disabled={saving} type="submit">{saving ? (english ? 'Saving…' : 'Guardando…') : (english ? 'Save draft' : 'Guardar borrador')}</button>
          <button className="button button-primary" disabled={saving} type="button" onClick={(event) => {
            const form = event.currentTarget.form;
            if (form?.reportValidity()) void saveResource(true);
          }}>{saving ? (english ? 'Saving…' : 'Guardando…') : (english ? 'Publish resource' : 'Publicar recurso')} <span aria-hidden="true">↗</span></button>
        </div>
      </form>
    </div>
  );
}
