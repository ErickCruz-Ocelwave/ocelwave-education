import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type Sponsor = { id: string; name: string; website_url: string; logo_url: string | null; disclosure_label: string; active: boolean; start_at: string | null; end_at: string | null; };
type ResourceOption = { id: string; title: string; };
type Placement = { resource_id: string; sponsor_id: string; placement: string; disclosure_text: string; };

export function AdminSponsorsPage() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [resources, setResources] = useState<ResourceOption[]>([]);
  const [placements, setPlacements] = useState<Placement[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [logo, setLogo] = useState('');
  const [disclosure, setDisclosure] = useState('Patrocinado por');
  const [active, setActive] = useState(false);
  const [resourceId, setResourceId] = useState('');
  const [sponsorId, setSponsorId] = useState('');
  const placement = 'resource_detail' as const;

  async function load() {
    if (!supabase || !user) { setLoading(false); return; }
    const role = await supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle();
    const isAdmin = role.data?.role === 'admin';
    setAllowed(isAdmin);
    if (!isAdmin) { setLoading(false); return; }
    const [sponsorResult, resourceResult, placementResult] = await Promise.all([
      supabase.from('sponsors').select('id,name,website_url,logo_url,disclosure_label,active,start_at,end_at').order('created_at', { ascending: false }),
      supabase.from('resources').select('id,title').eq('status', 'published').order('title'),
      supabase.from('resource_sponsors').select('resource_id,sponsor_id,placement,disclosure_text'),
    ]);
    if (sponsorResult.error || resourceResult.error || placementResult.error) {
      setMessage(english ? 'Could not load sponsorship settings. Confirm the platform migration was applied.' : 'No se pudo cargar la configuración de patrocinios. Confirma que se aplicó la migración de operaciones.');
    } else {
      setSponsors((sponsorResult.data ?? []) as Sponsor[]);
      setResources((resourceResult.data ?? []) as ResourceOption[]);
      setPlacements((placementResult.data ?? []) as Placement[]);
      if (!resourceId && resourceResult.data?.[0]) setResourceId(resourceResult.data[0].id);
      if (!sponsorId && sponsorResult.data?.[0]) setSponsorId(sponsorResult.data[0].id);
    }
    setLoading(false);
  }

  useEffect(() => { void load(); }, [user]);

  const resetForm = () => {
    setEditingId(null); setName(''); setWebsite(''); setLogo(''); setDisclosure('Patrocinado por'); setActive(false);
  };

  const saveSponsor = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true); setMessage('');
    const cleanWebsite = website.trim();
    const cleanLogo = logo.trim();
    if (!/^https:\/\//i.test(cleanWebsite) || (cleanLogo && !/^https:\/\//i.test(cleanLogo))) {
      setMessage(english ? 'Sponsor and logo URLs must use HTTPS.' : 'Las direcciones del patrocinador y del logo deben utilizar HTTPS.');
      setSaving(false); return;
    }
    const values = { name: name.trim(), website_url: cleanWebsite, logo_url: cleanLogo || null, disclosure_label: disclosure.trim() || (english ? 'Sponsored by' : 'Patrocinado por'), active };
    const response = editingId
      ? await supabase.from('sponsors').update(values).eq('id', editingId)
      : await supabase.from('sponsors').insert({ ...values, created_by: user?.id });
    setSaving(false);
    if (response.error) setMessage(english ? 'Sponsor could not be saved.' : 'No se pudo guardar el patrocinador.');
    else { resetForm(); await load(); setMessage(english ? 'Sponsor saved.' : 'Patrocinador guardado.'); }
  };

  const editSponsor = (sponsor: Sponsor) => {
    setEditingId(sponsor.id); setName(sponsor.name); setWebsite(sponsor.website_url); setLogo(sponsor.logo_url ?? ''); setDisclosure(sponsor.disclosure_label); setActive(sponsor.active);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteSponsor = async (id: string) => {
    if (!supabase || !window.confirm(english ? 'Delete this sponsor and its placements?' : '¿Eliminar este patrocinador y sus ubicaciones?')) return;
    const { error } = await supabase.from('sponsors').delete().eq('id', id);
    if (error) setMessage(english ? 'Sponsor could not be deleted.' : 'No se pudo eliminar el patrocinador.');
    else { await load(); setMessage(english ? 'Sponsor deleted.' : 'Patrocinador eliminado.'); }
  };

  const addPlacement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !resourceId || !sponsorId) return;
    const selectedSponsor = sponsors.find((item) => item.id === sponsorId);
    if (!selectedSponsor?.active) {
      setMessage(english ? 'Activate the sponsor before assigning it to a resource.' : 'Activa el patrocinador antes de asociarlo a un recurso.');
      return;
    }
    const { error } = await supabase.from('resource_sponsors').upsert({ resource_id: resourceId, sponsor_id: sponsorId, placement, disclosure_text: disclosure.trim() || 'Patrocinado por' }, { onConflict: 'resource_id,sponsor_id,placement' });
    if (error) setMessage(english ? 'Could not attach the sponsor. Activate it first and check that the resource is published.' : 'No se pudo asociar el patrocinador. Actívalo primero y confirma que el recurso esté publicado.');
    else { await load(); setMessage(english ? 'Sponsor placement saved.' : 'Ubicación del patrocinio guardada.'); }
  };

  const removePlacement = async (item: Placement) => {
    if (!supabase) return;
    const { error } = await supabase.from('resource_sponsors').delete().eq('resource_id', item.resource_id).eq('sponsor_id', item.sponsor_id).eq('placement', item.placement);
    if (error) setMessage(english ? 'Could not remove the placement.' : 'No se pudo quitar la ubicación.');
    else await load();
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading sponsorship settings…' : 'Cargando patrocinios…'}</div>;
  if (!isSupabaseConfigured || !allowed) return <div className="page-shell admin-denied"><h1>{english ? 'Administrator access required.' : 'Se requiere acceso de administrador.'}</h1><Link className="button button-outline" to="/">{english ? 'Return home' : 'Volver al inicio'}</Link></div>;

  return (
    <div className="admin-page page-shell">
      <Link className="resource-back" to="/admin/resources">← {english ? 'Resource library' : 'Biblioteca de recursos'}</Link>
      <div className="admin-heading"><p className="eyebrow"><span className="status-dot" />OCELWAVE / ADMIN</p><h1>{english ? 'Sponsorships.' : 'Patrocinios.'}</h1><p>{english ? 'Identify sponsor placements clearly. Sponsors do not control editorial decisions.' : 'Identifica claramente los espacios patrocinados. Los patrocinadores no controlan las decisiones editoriales.'}</p></div>
      {message && <p className="community-message" role="status">{message}</p>}
      <form className="resource-editor-form" onSubmit={(event) => void saveSponsor(event)}>
        <div className="editor-fields">
          <label className="form-field">{english ? 'Sponsor name' : 'Nombre del patrocinador'}<input required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label className="form-field">{english ? 'Website (HTTPS)' : 'Sitio web (HTTPS)'}<input required type="url" value={website} onChange={(event) => setWebsite(event.target.value)} placeholder="https://example.com" /></label>
          <label className="form-field editor-field-wide">{english ? 'Public logo URL (optional)' : 'URL pública del logo (opcional)'}<input type="url" value={logo} onChange={(event) => setLogo(event.target.value)} placeholder="https://…" /></label>
          <label className="form-field">{english ? 'Disclosure label' : 'Etiqueta de transparencia'}<input maxLength={80} value={disclosure} onChange={(event) => setDisclosure(event.target.value)} /></label>
          <label className="profile-checkbox"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /><span>{english ? 'Active (visible on published resource details)' : 'Activo (visible en los detalles de recursos publicados)'}</span></label>
        </div>
        <div className="editor-actions"><button className="button button-primary" disabled={saving} type="submit">{saving ? (english ? 'Saving…' : 'Guardando…') : editingId ? (english ? 'Update sponsor' : 'Actualizar patrocinador') : (english ? 'Add sponsor' : 'Añadir patrocinador')}</button>{editingId && <button className="button button-outline" type="button" onClick={resetForm}>{english ? 'Cancel edit' : 'Cancelar edición'}</button>}</div>
      </form>
      <section className="sponsor-admin-list"><h2>{english ? 'Registered sponsors' : 'Patrocinadores registrados'}</h2>{sponsors.length === 0 ? <p className="notifications-empty">{english ? 'No sponsors have been added.' : 'Todavía no hay patrocinadores.'}</p> : sponsors.map((sponsor) => <article className="sponsor-admin-row" key={sponsor.id}><div><strong>{sponsor.name}</strong><a href={sponsor.website_url} target="_blank" rel="noopener noreferrer">{sponsor.website_url}</a><span>{sponsor.active ? (english ? 'Active' : 'Activo') : (english ? 'Inactive' : 'Inactivo')}</span></div><div className="moderation-actions"><button className="button button-small button-outline" onClick={() => editSponsor(sponsor)} type="button">{english ? 'Edit' : 'Editar'}</button><button className="report-trigger" onClick={() => void deleteSponsor(sponsor.id)} type="button">{english ? 'Delete' : 'Eliminar'}</button></div></article>)}</section>
      <section className="sponsor-admin-list"><h2>{english ? 'Attach sponsor to a published resource' : 'Asociar patrocinador a un recurso publicado'}</h2>{resources.length === 0 || sponsors.length === 0 ? <p className="notifications-empty">{english ? 'Add a sponsor and publish a resource first.' : 'Primero añade un patrocinador y publica un recurso.'}</p> : <form className="resource-editor-form" onSubmit={(event) => void addPlacement(event)}><div className="editor-fields"><label className="form-field">{english ? 'Resource' : 'Recurso'}<select value={resourceId} onChange={(event) => setResourceId(event.target.value)}>{resources.map((item) => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label><label className="form-field">{english ? 'Sponsor' : 'Patrocinador'}<select value={sponsorId} onChange={(event) => setSponsorId(event.target.value)}>{sponsors.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label><p className="form-field"><span>{english ? 'Placement' : 'Ubicación'}</span><strong>{english ? 'Resource detail' : 'Detalle del recurso'}</strong></p></div><button className="button button-primary" type="submit">{english ? 'Save placement' : 'Guardar ubicación'}</button></form>}</section>
      {placements.length > 0 && <section className="sponsor-admin-list"><h2>{english ? 'Current placements' : 'Ubicaciones actuales'}</h2>{placements.map((item) => <article className="sponsor-admin-row" key={`${item.resource_id}-${item.sponsor_id}-${item.placement}`}><div><strong>{resources.find((resource) => resource.id === item.resource_id)?.title ?? item.resource_id}</strong><span>{sponsors.find((sponsor) => sponsor.id === item.sponsor_id)?.name ?? item.sponsor_id} · {item.placement}</span></div><button className="report-trigger" onClick={() => void removePlacement(item)} type="button">{english ? 'Remove' : 'Quitar'}</button></article>)}</section>}
    </div>
  );
}
