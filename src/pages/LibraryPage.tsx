import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../app/providers/AuthProvider';
import { Reveal } from '../components/Reveal';
import { ResourcePreviewDialog } from '../components/ResourcePreviewDialog';
import { TiltCard } from '../components/TiltCard';
import { localizeCategory, localizeCategoryDescription, resourceSelect, type Category, type Resource } from '../lib/resources';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const PAGE_SIZE = 72;

function normalizeInterest(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
}

function resourceRecommendationScore(resource: Resource, categories: Category[], interests: string[], viewedCategoryCounts: Record<string, number>) {
  const category = categories.find((item) => item.id === resource.category_id);
  if (!category) return 0;
  const categoryText = normalizeInterest(`${category.slug} ${category.name_es} ${category.name_en} ${category.description_es} ${category.description_en}`);
  const resourceText = normalizeInterest(`${resource.title} ${resource.summary}`);
  const interestScore = interests.reduce((total, interest) => {
    const token = normalizeInterest(interest);
    return token.length >= 3 && (categoryText.includes(token) || token.includes(normalizeInterest(category.name_es)) || resourceText.includes(token)) ? total + 5 : total;
  }, 0);
  return interestScore + (viewedCategoryCounts[category.id] ?? 0) * 0.2;
}

export function LibraryPage() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [publishedCount, setPublishedCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const [coverUrls, setCoverUrls] = useState<Record<string, string>>({});
  const [selectedResource, setSelectedResource] = useState<Resource | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [viewedCategoryCounts, setViewedCategoryCounts] = useState<Record<string, number>>({});
  const english = i18n.language.startsWith('en');
  const selectedCategory = searchParams.get('category') ?? '';

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      const [categoryResult, resourceResult, profileResult, historyResult] = await Promise.all([
        supabase.from('categories').select('id,slug,name_es,name_en,description_es,description_en,sort_order').eq('is_active', true).order('sort_order'),
        supabase.from('resources').select(resourceSelect, { count: 'exact' }).eq('status', 'published').order('published_at', { ascending: false, nullsFirst: false }).range(0, PAGE_SIZE - 1),
        user ? supabase.from('profiles').select('interests').eq('id', user.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
        user ? supabase.from('reading_history').select('resource_id,view_count').eq('user_id', user.id).order('last_viewed_at', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
      ]);
      if (!active) return;
      if (categoryResult.error || resourceResult.error) {
        setError(english ? 'The library could not be loaded. Please try again.' : 'No se pudo cargar la biblioteca. Inténtalo de nuevo.');
      } else {
        const categoryRows = (categoryResult.data ?? []) as Category[];
        const resourceRows = (resourceResult.data ?? []) as Resource[];
        setCategories(categoryRows);
        setResources(resourceRows);
        setPublishedCount(resourceResult.count ?? resourceResult.data?.length ?? 0);
        setInterests(((profileResult.data as { interests?: string[] } | null)?.interests ?? []).filter(Boolean));
        const categoryByResource = new Map(resourceRows.map((resource) => [resource.id, resource.category_id]));
        const counts: Record<string, number> = {};
        for (const item of (historyResult.data ?? []) as { resource_id: string; view_count: number }[]) {
          const categoryId = categoryByResource.get(item.resource_id);
          if (categoryId) counts[categoryId] = (counts[categoryId] ?? 0) + Math.min(Number(item.view_count) || 1, 8);
        }
        setViewedCategoryCounts(counts);
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [english, user]);

  useEffect(() => {
    if (!supabase || resources.length === 0) return;
    let active = true;
    async function loadCovers() {
      const entries = await Promise.all(resources.filter((resource) => resource.cover_path).map(async (resource) => {
        const { data } = await supabase!.storage.from('resource-covers').createSignedUrl(resource.cover_path!, 900);
        return data ? [resource.id, data.signedUrl] as const : null;
      }));
      if (active) setCoverUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null)));
    }
    void loadCovers();
    return () => { active = false; };
  }, [resources]);

  const visibleResources = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const matches = resources.filter((resource) => {
      const matchesCategory = !selectedCategory || categories.find((category) => category.id === resource.category_id)?.slug === selectedCategory;
      const matchesText = !needle || `${resource.title} ${resource.summary} ${resource.author_name ?? ''}`.toLocaleLowerCase().includes(needle);
      return matchesCategory && matchesText;
    });
    if (!user || (!interests.length && !Object.keys(viewedCategoryCounts).length)) return matches;
    return matches.sort((first, second) => resourceRecommendationScore(second, categories, interests, viewedCategoryCounts) - resourceRecommendationScore(first, categories, interests, viewedCategoryCounts));
  }, [categories, interests, query, resources, selectedCategory, user, viewedCategoryCounts]);

  const loadMoreResources = async () => {
    if (!supabase || loadingMore || resources.length >= publishedCount) return;
    setLoadingMore(true);
    setLoadMoreError('');
    const { data, error: pageError } = await supabase
      .from('resources')
      .select(resourceSelect)
      .eq('status', 'published')
      .order('published_at', { ascending: false, nullsFirst: false })
      .range(resources.length, resources.length + PAGE_SIZE - 1);
    if (pageError) {
      setLoadMoreError(english ? 'More resources could not be loaded. Please try again.' : 'No se pudieron cargar más recursos. Inténtalo de nuevo.');
    } else if (data) {
      setResources((current) => {
        const known = new Set(current.map((resource) => resource.id));
        return [...current, ...(data as Resource[]).filter((resource) => !known.has(resource.id))];
      });
    }
    setLoadingMore(false);
  };

  const setCategory = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setSearchParams(next, { replace: true });
  };
  const closePreview = useCallback(() => setSelectedResource(null), []);

  return (
    <div className="library-page page-shell">
      <Reveal className="library-intro">
        <p className="eyebrow"><span className="status-dot" />{english ? 'OCELWAVE / KNOWLEDGE LIBRARY' : 'OCELWAVE / BIBLIOTECA DE CONOCIMIENTO'}</p>
        <h1>{english ? 'A library built for learning.' : 'Una biblioteca para aprender.'}</h1>
        <p>{english ? 'Guides, manuals, and documentation selected by discipline. Open a resource to read it and keep track of your learning.' : 'Guías, manuales y documentación organizados por disciplina. Abre un recurso para consultarlo y continuar tu aprendizaje.'}</p>
      </Reveal>

      <Reveal className="library-toolbar" delay={0.08}>
        <label className="library-search">
          <span aria-hidden="true">⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={english ? 'Search resources' : 'Buscar recursos'} aria-label={english ? 'Search resources' : 'Buscar recursos'} />
        </label>
        <div className="library-filter" aria-label={english ? 'Filter by discipline' : 'Filtrar por disciplina'}>
          <button className={!selectedCategory ? 'is-selected' : ''} onClick={() => setCategory('')} type="button">{english ? 'All' : 'Todo'}</button>
          {categories.map((category) => (
            <button key={category.id} className={selectedCategory === category.slug ? 'is-selected' : ''} onClick={() => setCategory(category.slug)} type="button">
              {localizeCategory(category, i18n.language)}
            </button>
          ))}
        </div>
      </Reveal>

      {!loading && !error && isSupabaseConfigured && <p className="library-result-count">{english ? `${publishedCount} published resources` : `${publishedCount} recursos publicados`}{user && (interests.length > 0 || Object.keys(viewedCategoryCounts).length > 0) && <span className="personalization-note"> · {english ? 'Ordered using your interests and reading history' : 'Ordenados según tus intereses e historial de lectura'}</span>}</p>}

      {loading ? (
        <div className="library-state" role="status">{english ? 'Loading the library…' : 'Cargando la biblioteca…'}</div>
      ) : error ? (
        <div className="library-state library-error" role="alert">{error}</div>
      ) : !isSupabaseConfigured ? (
        <div className="library-state library-empty">
          <span className="section-index">{english ? 'SUPABASE CONNECTION REQUIRED' : 'FALTA CONECTAR SUPABASE'}</span>
          <h2>{english ? 'Connect the project to load published resources.' : 'Conecta el proyecto para cargar los recursos publicados.'}</h2>
          <p>{english ? 'The interface is ready. Add your Supabase project URL and publishable key to the local environment, then apply the provided migrations.' : 'La interfaz está preparada. Añade la URL del proyecto Supabase y su clave publicable al entorno local y aplica las migraciones indicadas.'}</p>
        </div>
      ) : visibleResources.length === 0 ? (
        <div className="library-state library-empty">
          <span className="section-index">{english ? 'NO PUBLISHED RESOURCES' : 'SIN RECURSOS PUBLICADOS'}</span>
          <h2>{query || selectedCategory ? (english ? 'No resources match this search.' : 'No encontramos recursos con esos filtros.') : (english ? 'The first guides will appear here.' : 'Aquí aparecerán las primeras guías.')}</h2>
          <p>{english ? 'Published resources will be listed here as they are added to the library.' : 'Los recursos aparecerán aquí cuando se añadan y publiquen en la biblioteca.'}</p>
        </div>
      ) : (
        <div className="resource-grid">
          {visibleResources.map((resource, index) => {
            const category = categories.find((item) => item.id === resource.category_id);
            return (
              <Reveal key={resource.id} delay={(index % 6) * 0.045}>
                <TiltCard className="resource-card-tilt">
                <button className="resource-card" type="button" onClick={() => setSelectedResource(resource)}>
                  <span className="resource-card-top"><span>{category ? localizeCategory(category, i18n.language) : (english ? 'Resource' : 'Recurso')}</span><span aria-hidden="true">↗</span></span>
                  {user && resourceRecommendationScore(resource, categories, interests, viewedCategoryCounts) > 0 && <span className="recommendation-chip">{english ? 'RECOMMENDED' : 'RECOMENDADO'}</span>}
                  <span className={`resource-card-art${coverUrls[resource.id] ? ' has-cover' : ''}`} style={coverUrls[resource.id] ? { backgroundImage: `linear-gradient(180deg, transparent, rgba(0,0,0,.55)), url("${coverUrls[resource.id]}")` } : undefined} aria-hidden="true"><i /><b /><em>OW / {String(index + 1).padStart(2, '0')}</em></span>
                  <span className="resource-card-title">{resource.title}</span>
                  <span className="resource-card-summary">{resource.summary}</span>
                  <span className="resource-card-meta">
                    <span>{resource.level === 'all' ? (english ? 'All levels' : 'Todos los niveles') : resource.level}</span>
                    <span>{resource.format.toUpperCase()}</span>
                    <span>{new Date(resource.published_at ?? resource.created_at).toLocaleDateString(english ? 'en-US' : 'es-MX')}</span>
                  </span>
                  <span className="resource-card-more">{english ? 'View details' : 'Ver más'} <span aria-hidden="true">↗</span></span>
                </button>
                </TiltCard>
              </Reveal>
            );
          })}
        </div>
      )}

      {!loading && !error && resources.length < publishedCount && (
        <div className="library-load-more">
          {loadMoreError && <p role="alert">{loadMoreError}</p>}
          <button className="button button-outline" type="button" disabled={loadingMore} onClick={() => void loadMoreResources()}>
            {loadingMore ? (english ? 'Loading…' : 'Cargando…') : (english ? 'Load more resources' : 'Cargar más recursos')}
          </button>
          <span>{english ? `${resources.length} of ${publishedCount} loaded` : `${resources.length} de ${publishedCount} cargados`}</span>
        </div>
      )}

      {!loading && categories.length > 0 && (
        <section className="library-disciplines" aria-labelledby="library-disciplines-title">
          <div className="section-heading">
            <p className="section-index">{english ? 'DISCIPLINES' : 'DISCIPLINAS'}</p>
            <div>
              <h2 id="library-disciplines-title">{english ? 'Choose a direction.' : 'Elige por dónde empezar.'}</h2>
              <p>{english ? 'Explore the library by the field you want to learn.' : 'Explora la biblioteca según el área que te interesa aprender.'}</p>
            </div>
          </div>
          <div className="library-category-grid">
            {categories.map((category, index) => (
              <button key={category.id} className="library-category-card" onClick={() => setCategory(category.slug)} type="button">
                <span className="category-number">{String(index + 1).padStart(2, '0')}</span>
                <strong>{localizeCategory(category, i18n.language)}</strong>
                <span>{localizeCategoryDescription(category, i18n.language)}</span>
                <i aria-hidden="true">↗</i>
              </button>
            ))}
          </div>
        </section>
      )}
      {selectedResource && <ResourcePreviewDialog resource={selectedResource} category={categories.find((item) => item.id === selectedResource.category_id) ?? null} onClose={closePreview} />}
    </div>
  );
}
