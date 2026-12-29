import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../app/providers/AuthProvider';
import { Reveal } from '../components/Reveal';
import { supabase } from '../lib/supabase';

type Community = { id: string; slug: string; name_es: string; name_en: string; description_es: string; description_en: string; category_id: string | null; member_count: number };
type Post = { id: string; community_id: string; public_author_id: string | null; title: string; body: string; is_anonymous: boolean; status: string; created_at: string };
type Comment = { id: string; post_id: string; parent_comment_id: string | null; public_author_id: string | null; body: string; is_anonymous: boolean; created_at: string };
type PostImage = { id: string; post_id: string; storage_path: string; alt_text: string };
type ReactionSummary = { post_id: string; reaction: string; reaction_count: number; current_user_reacted: boolean };
type PublicProfile = { id: string; username: string; display_name: string };
type DirectoryProfile = { id: string; username: string; display_name: string; occupation: string | null; avatar_path: string | null; avatarUrl?: string };
const imageMaxBytes = 10 * 1024 * 1024;

export function CommunitiesPage() {
  const { slug } = useParams();
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const english = i18n.language.startsWith('en');
  const [communities, setCommunities] = useState<Community[]>([]);
  const [current, setCurrent] = useState<Community | null>(null);
  const [memberships, setMemberships] = useState<Set<string>>(new Set());
  const [posts, setPosts] = useState<Post[]>([]);
  const [profiles, setProfiles] = useState<Record<string, PublicProfile>>({});
  const [images, setImages] = useState<Record<string, string[]>>({});
  const [imageDescriptions, setImageDescriptions] = useState<Record<string, string[]>>({});
  const [reactions, setReactions] = useState<Record<string, ReactionSummary>>({});
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [directoryMode, setDirectoryMode] = useState<'communities' | 'members'>('communities');
  const [memberResults, setMemberResults] = useState<DirectoryProfile[]>([]);
  const [memberSearchLoading, setMemberSearchLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [expandedPost, setExpandedPost] = useState('');
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reportPost, setReportPost] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) { setLoading(false); setError(english ? 'Supabase is not configured.' : 'Supabase no está configurado.'); return; }
      setLoading(true); setError('');
      const communityResult = await supabase.from('community_directory').select('id,slug,name_es,name_en,description_es,description_en,category_id,member_count').order(english ? 'name_en' : 'name_es');
      if (!active) return;
      if (communityResult.error) { setError(english ? 'Could not load communities.' : 'No se pudieron cargar las comunidades.'); setLoading(false); return; }
      const directory = (communityResult.data ?? []) as Community[];
      setCommunities(directory);
      const selected = directory.find((item) => item.slug === slug) ?? null;
      setCurrent(selected);
      if (!slug || !selected || !user) { setLoading(false); return; }
      const [memberResult, blockResult, postResult] = await Promise.all([
        supabase.from('community_memberships').select('community_id').eq('user_id', user.id),
        supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
        supabase.from('community_posts').select('id,community_id,public_author_id,title,body,is_anonymous,status,created_at').eq('community_id', selected.id).eq('status', 'published').order('created_at', { ascending: false }).limit(60),
      ]);
      if (!active) return;
      setMemberships(new Set((memberResult.data ?? []).map((item) => item.community_id)));
      setBlockedIds(new Set((blockResult.data ?? []).map((item) => item.blocked_id)));
      if (postResult.error) { setError(english ? 'Could not load the community feed.' : 'No se pudo cargar el feed de la comunidad.'); setLoading(false); return; }
      const postRows = (postResult.data ?? []) as Post[];
      setPosts(postRows);
      const ids = postRows.map((post) => post.id);
      const authors = [...new Set(postRows.map((post) => post.public_author_id).filter((id): id is string => Boolean(id)))];
      const [profileResult, imageResult, reactionResult] = await Promise.all([
        authors.length ? supabase.from('profiles').select('id,username,display_name').in('id', authors) : Promise.resolve({ data: [], error: null }),
        ids.length ? supabase.from('community_post_images').select('id,post_id,storage_path,alt_text').in('post_id', ids) : Promise.resolve({ data: [], error: null }),
        ids.length ? supabase.from('community_post_reaction_summaries').select('post_id,reaction,reaction_count,current_user_reacted').in('post_id', ids) : Promise.resolve({ data: [], error: null }),
      ]);
      if (!active) return;
      setProfiles(Object.fromEntries(((profileResult.data ?? []) as PublicProfile[]).map((profile) => [profile.id, profile])));
      setReactions(Object.fromEntries(((reactionResult.data ?? []) as ReactionSummary[]).filter((item) => item.reaction === 'support').map((item) => [item.post_id, item])));
      const imageRows = (imageResult.data ?? []) as PostImage[];
      const signed = await Promise.all(imageRows.map(async (image) => {
        const { data } = await supabase!.storage.from('community-images').createSignedUrl(image.storage_path, 900);
        return data ? { postId: image.post_id, url: data.signedUrl, alt: image.alt_text } : null;
      }));
      if (active) {
        setImages(Object.fromEntries(postRows.map((post) => [post.id, signed.filter((item) => item?.postId === post.id).map((item) => item!.url)])));
        setImageDescriptions(Object.fromEntries(postRows.map((post) => [post.id, signed.filter((item) => item?.postId === post.id).map((item) => item!.alt)])));
        setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [english, refreshKey, slug, user]);

  const visibleCommunities = useMemo(() => communities.filter((item) => `${item.name_es} ${item.name_en} ${item.description_es} ${item.description_en}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [communities, query]);

  useEffect(() => {
    if (slug || !user || !supabase || directoryMode !== 'members') {
      setMemberResults([]); setMemberSearchLoading(false); return;
    }
    const term = query.trim().replace(/[,%_()*]/g, '').slice(0, 40);
    if (term.length < 2) { setMemberResults([]); setMemberSearchLoading(false); return; }
    let active = true;
    setMemberSearchLoading(true);
    const timer = window.setTimeout(async () => {
      const [usernameResult, nameResult] = await Promise.all([
        supabase!.from('profiles').select('id,username,display_name,occupation,avatar_path').ilike('username', `%${term}%`).neq('id', user.id).limit(20),
        supabase!.from('profiles').select('id,username,display_name,occupation,avatar_path').ilike('display_name', `%${term}%`).neq('id', user.id).limit(20),
      ]);
      if (!active) return;
      if (usernameResult.error && nameResult.error) {
        setError(english ? 'Member search is temporarily unavailable. Check profile visibility policies and try again.' : 'La búsqueda de usuarios no está disponible temporalmente. Revisa las políticas de visibilidad de perfiles e inténtalo de nuevo.');
        setMemberResults([]); setMemberSearchLoading(false); return;
      }
      const combined = [...(usernameResult.data ?? []), ...(nameResult.data ?? [])] as DirectoryProfile[];
      const unique = [...new Map(combined.map((item) => [item.id, item])).values()].slice(0, 30);
      const withAvatars = await Promise.all(unique.map(async (item) => {
        if (!item.avatar_path) return item;
        const { data } = await supabase!.storage.from('profile-avatars').createSignedUrl(item.avatar_path, 900);
        return { ...item, avatarUrl: data?.signedUrl };
      }));
      if (active) { setMemberResults(withAvatars); setMemberSearchLoading(false); }
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [directoryMode, query, slug, user]);

  const isMember = current ? memberships.has(current.id) : false;
  const label = useCallback((item: Community) => english ? item.name_en : item.name_es, [english]);

  const joinOrLeave = async () => {
    if (!supabase || !user || !current) return;
    setBusy(true); setMessage('');
    const result = isMember
      ? await supabase.from('community_memberships').delete().eq('community_id', current.id).eq('user_id', user.id)
      : await supabase.from('community_memberships').insert({ community_id: current.id, user_id: user.id });
    setBusy(false);
    if (result.error) setMessage(english ? 'Could not update membership.' : 'No se pudo actualizar la membresía.');
    else {
      setMemberships((old) => { const next = new Set(old); if (isMember) next.delete(current.id); else next.add(current.id); return next; });
      const delta = isMember ? -1 : 1;
      setCurrent((item) => item ? { ...item, member_count: Math.max(0, item.member_count + delta) } : item);
      setCommunities((rows) => rows.map((item) => item.id === current.id ? { ...item, member_count: Math.max(0, item.member_count + delta) } : item));
    }
  };

  const publishPost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user || !current || !isMember) return;
    if (files.length > 10) { setMessage(english ? 'A post can include up to 10 images.' : 'Una publicación puede incluir hasta 10 imágenes.'); return; }
    if (files.some((file) => file.size > imageMaxBytes || !file.type.startsWith('image/'))) { setMessage(english ? 'Each image must be 10 MB or smaller.' : 'Cada imagen debe pesar 10 MB o menos.'); return; }
    setBusy(true); setMessage('');
    const { data: created, error: createError } = await supabase.from('community_posts').insert({ community_id: current.id, author_id: user.id, title: title.trim(), body: body.trim(), is_anonymous: anonymous }).select('id').single();
    if (createError || !created) { setBusy(false); setMessage(english ? 'Could not publish this post.' : 'No se pudo publicar el contenido.'); return; }
    const uploaded: { storage_path: string; alt_text: string }[] = [];
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80);
      const path = `${created.id}/${user.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from('community-images').upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) { setMessage(english ? 'The post was published, but one or more images could not be uploaded.' : 'La publicación se creó, pero no se pudieron subir todas las imágenes.'); continue; }
      uploaded.push({ storage_path: path, alt_text: file.name });
    }
    if (uploaded.length) {
      const { error: imageError } = await supabase.from('community_post_images').insert(uploaded.map((item) => ({ post_id: created.id, ...item })));
      if (imageError) setMessage(english ? 'The post was published, but its images could not be linked.' : 'La publicación se creó, pero no se pudieron vincular sus imágenes.');
    }
    setTitle(''); setBody(''); setAnonymous(false); setFiles([]); setBusy(false); setRefreshKey((value) => value + 1);
  };

  const loadComments = async (postId: string) => {
    if (!supabase) return;
    if (expandedPost === postId) { setExpandedPost(''); setReplyTo(null); return; }
    setExpandedPost(postId); setReplyTo(null);
    const { data, error: loadError } = await supabase.from('community_comments').select('id,post_id,parent_comment_id,public_author_id,body,is_anonymous,created_at').eq('post_id', postId).eq('status', 'published').order('created_at');
    if (loadError) setMessage(english ? 'Could not load comments.' : 'No se pudieron cargar los comentarios.');
    else {
      const rows = (data ?? []) as Comment[];
      setComments((old) => ({ ...old, [postId]: rows }));
      const authorIds = [...new Set(rows.map((comment) => comment.public_author_id).filter((id): id is string => Boolean(id)))];
      if (authorIds.length) {
        const { data: authorRows } = await supabase.from('profiles').select('id,username,display_name').in('id', authorIds);
        setProfiles((old) => ({ ...old, ...Object.fromEntries(((authorRows ?? []) as PublicProfile[]).map((profile) => [profile.id, profile])) }));
      }
    }
  };

  const publishComment = async (event: React.FormEvent<HTMLFormElement>, postId: string) => {
    event.preventDefault();
    if (!supabase || !user || !commentText.trim()) return;
    setBusy(true);
    const { error: createError } = await supabase.from('community_comments').insert({ post_id: postId, parent_comment_id: replyTo, author_id: user.id, body: commentText.trim(), is_anonymous: false });
    setBusy(false);
    if (createError) setMessage(english ? 'Could not publish the comment.' : 'No se pudo publicar el comentario.');
    else {
      setCommentText(''); setReplyTo(null);
      const { data } = await supabase.from('community_comments').select('id,post_id,parent_comment_id,public_author_id,body,is_anonymous,created_at').eq('post_id', postId).eq('status', 'published').order('created_at');
      setComments((old) => ({ ...old, [postId]: (data ?? []) as Comment[] }));
    }
  };

  const toggleReaction = async (postId: string) => {
    if (!supabase || !user) return;
    const currentReaction = reactions[postId];
    const result = currentReaction?.current_user_reacted
      ? await supabase.from('community_reactions').delete().eq('user_id', user.id).eq('post_id', postId).eq('reaction', 'support')
      : await supabase.from('community_reactions').insert({ user_id: user.id, post_id: postId, reaction: 'support' });
    if (result.error) setMessage(english ? 'Could not update reaction.' : 'No se pudo actualizar la reacción.');
    else setRefreshKey((value) => value + 1);
  };

  const report = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase || !user || !current || !reportPost) return;
    const [targetType, targetId] = reportPost.split(':');
    const { error: reportError } = await supabase.from('community_reports').insert({ reporter_id: user.id, target_type: targetType, target_id: targetId, community_id: current.id, reason: reportReason, details: reportDetails.trim() });
    if (reportError) setMessage(english ? 'Could not submit this report.' : 'No se pudo enviar el reporte.');
    else setMessage(english ? 'Report sent to the moderation team.' : 'Reporte enviado al equipo de moderación.');
    setReportPost(''); setReportDetails(''); setReportReason('');
  };

  if (loading) return <div className="route-status" role="status">{english ? 'Loading community…' : 'Cargando comunidad…'}</div>;
  if (slug && !current) return <div className="page-shell resource-state"><p className="section-index">{english ? 'COMMUNITY NOT FOUND' : 'COMUNIDAD NO ENCONTRADA'}</p><Link className="button button-outline" to="/community">{english ? 'Browse communities' : 'Explorar comunidades'}</Link></div>;

  return (
    <div className="community-page page-shell">
      <Reveal className="community-page-heading"><p className="eyebrow"><span className="status-dot" />OCELWAVE / {english ? 'COMMUNITY' : 'COMUNIDAD'}</p><h1>{current ? label(current) : (english ? 'Learn together.' : 'Aprendamos en comunidad.')}</h1><p>{current ? (english ? current.description_en : current.description_es) : (english ? 'Find learning spaces by the topics you care about. Join more than one community and take part in the conversation.' : 'Encuentra espacios de aprendizaje por los temas que te interesan. Únete a varias comunidades y participa en las conversaciones.')}</p></Reveal>
      {error && <p className="admin-error" role="alert">{error}</p>}
      {!slug ? <>
        <div className="community-directory-switch" role="group" aria-label={english ? 'Directory type' : 'Tipo de directorio'}>
          <button className={directoryMode === 'communities' ? 'is-active' : ''} type="button" onClick={() => { setDirectoryMode('communities'); setQuery(''); }}>{english ? 'Communities' : 'Comunidades'}</button>
          {user ? <button className={directoryMode === 'members' ? 'is-active' : ''} type="button" onClick={() => { setDirectoryMode('members'); setQuery(''); }}>{english ? 'Members' : 'Usuarios'}</button> : <Link to="/login">{english ? 'Sign in to find members' : 'Inicia sesión para buscar usuarios'} ↗</Link>}
        </div>
        <label className="community-search"><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={directoryMode === 'members' ? (english ? 'Search by name or username (2+ characters)' : 'Buscar por nombre o usuario (2+ caracteres)') : (english ? 'Search communities' : 'Buscar comunidades')} /></label>
        {directoryMode === 'communities' ? <div className="community-directory-grid">{visibleCommunities.map((community, index) => <Reveal key={community.id} delay={(index % 4) * .04}><article className="community-directory-card"><span className="section-index">{String(index + 1).padStart(2, '0')} / {english ? 'COMMUNITY' : 'COMUNIDAD'}</span><h2>{label(community)}</h2><p>{english ? community.description_en : community.description_es}</p><span className="community-member-count">{community.member_count} {english ? (community.member_count === 1 ? 'member' : 'members') : (community.member_count === 1 ? 'miembro' : 'miembros')}</span><Link className="button button-outline" to={`/community/${community.slug}`}>{english ? 'Open community' : 'Abrir comunidad'} ↗</Link></article></Reveal>)}</div> : <>
          {query.trim().length < 2 ? <p className="notifications-empty">{english ? 'Enter at least two characters to search visible member profiles.' : 'Escribe al menos dos caracteres para buscar perfiles visibles.'}</p> : memberSearchLoading ? <p className="notifications-empty">{english ? 'Searching members…' : 'Buscando usuarios…'}</p> : memberResults.length === 0 ? <p className="notifications-empty">{english ? 'No visible profiles matched your search.' : 'No se encontraron perfiles visibles.'}</p> : <div className="member-directory-grid">{memberResults.map((member) => <article className="member-directory-card" key={member.id}><span className="member-directory-avatar">{member.avatarUrl ? <img src={member.avatarUrl} alt="" /> : (member.display_name?.charAt(0).toUpperCase() || 'O')}</span><div><h2>{member.display_name || member.username}</h2><p>@{member.username}</p>{member.occupation && <small>{member.occupation}</small>}</div><Link className="button button-outline" to={`/profile/${member.username}`}>{english ? 'View profile' : 'Ver perfil'} ↗</Link></article>)}</div>}
        </>}
      </> : <>
        {!user ? <div className="community-login-panel"><h2>{english ? 'Sign in to join the conversation.' : 'Inicia sesión para participar.'}</h2><p>{english ? 'You can create a profile, join communities, post, and reply after signing in.' : 'Al iniciar sesión podrás crear tu perfil, unirte a comunidades, publicar y responder.'}</p><Link className="button button-primary" to="/login">{english ? 'Sign in' : 'Iniciar sesión'} ↗</Link></div> : <>
          <div className="community-feed-toolbar"><span>{current?.member_count} {english ? 'members' : 'miembros'}</span><button className={`button ${isMember ? 'button-outline' : 'button-primary'}`} disabled={busy} onClick={() => void joinOrLeave()} type="button">{busy ? (english ? 'Please wait…' : 'Un momento…') : isMember ? (english ? 'Leave community' : 'Salir de la comunidad') : (english ? 'Join community' : 'Unirme a la comunidad')} {isMember ? '−' : '+'}</button></div>
          {isMember && <form className="community-composer" onSubmit={(event) => void publishPost(event)}><div className="composer-heading"><span className="section-index">{english ? 'START A CONVERSATION' : 'INICIA UNA CONVERSACIÓN'}</span><label className="profile-checkbox"><input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} /><span>{english ? 'Post anonymously' : 'Publicar anónimamente'}</span></label></div><input className="composer-title" maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={english ? 'Title (optional)' : 'Título (opcional)'} /><textarea required maxLength={10000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} placeholder={english ? 'Ask a question, request a guide, share an idea…' : 'Haz una pregunta, solicita una guía o comparte una idea…'} /><div className="composer-actions"><label className="file-picker">{english ? 'Add images' : 'Añadir imágenes'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={(event) => { const selected = [...(event.target.files ?? [])]; setFiles(selected.slice(0, 10)); setMessage(selected.length > 10 ? (english ? 'Only the first 10 images were kept.' : 'Se conservaron solo las primeras 10 imágenes.') : ''); }} /></label><span>{files.length}/10 {english ? 'images · 10 MB each' : 'imágenes · 10 MB cada una'}</span><button className="button button-primary" disabled={busy} type="submit">{busy ? (english ? 'Posting…' : 'Publicando…') : (english ? 'Publish' : 'Publicar')} ↗</button></div></form>}
          {message && <p className="community-message" role="status">{message}</p>}
          {posts.length === 0 ? <div className="library-state library-empty"><h2>{english ? 'No conversations yet.' : 'Todavía no hay conversaciones.'}</h2><p>{isMember ? (english ? 'Start a conversation for this community.' : 'Inicia una conversación para esta comunidad.') : (english ? 'Join the community to start a conversation.' : 'Únete a la comunidad para iniciar una conversación.')}</p></div> : <div className="community-post-list">{posts.filter((post) => !post.public_author_id || !blockedIds.has(post.public_author_id)).map((post) => {
            const author = post.public_author_id ? profiles[post.public_author_id] : null;
            const reaction = reactions[post.id];
            return <article className="community-post-card" key={post.id}><div className="community-post-heading"><span className="post-author-mark">{post.is_anonymous ? '◌' : (author?.display_name?.[0] ?? 'O')}</span><div><strong>{post.is_anonymous ? (english ? 'Anonymous member' : 'Miembro anónimo') : (author?.display_name || (english ? 'Community member' : 'Miembro de la comunidad'))}</strong>{author && <Link to={`/profile/${author.username}`}>@{author.username}</Link>}<time>{new Date(post.created_at).toLocaleString(english ? 'en-US' : 'es-MX')}</time></div><button className="report-trigger" onClick={() => setReportPost(reportPost === `post:${post.id}` ? '' : `post:${post.id}`)} type="button">{english ? 'Report' : 'Reportar'}</button></div>{post.title && <h2>{post.title}</h2>}<p className="community-post-body">{post.body}</p>{(images[post.id]?.length ?? 0) > 0 && <div className="community-post-images">{images[post.id].map((url, index) => <img key={url} src={url} alt={imageDescriptions[post.id]?.[index] || (english ? 'Post attachment' : 'Imagen adjunta a la publicación')} loading="lazy" />)}</div>}<div className="community-post-actions"><button type="button" onClick={() => void toggleReaction(post.id)}>✦ {english ? 'Support' : 'Apoyar'} <span>{reaction?.reaction_count ?? 0}</span></button><button type="button" onClick={() => void loadComments(post.id)}>{english ? 'Replies' : 'Respuestas'} <span>{expandedPost === post.id ? (comments[post.id]?.length ?? 0) : '↗'}</span></button></div>
              {reportPost === `post:${post.id}` && <form className="post-report-form" onSubmit={(event) => void report(event)}><select required value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option value="">{english ? 'Choose a reason' : 'Elige un motivo'}</option>{['spam', 'harassment', 'impersonation', 'misinformation', 'other'].map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select><input maxLength={2000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder={english ? 'Details (optional)' : 'Detalles (opcional)'} /><button className="button button-small button-outline" type="submit">{english ? 'Send report' : 'Enviar reporte'}</button></form>}
              {expandedPost === post.id && <div className="comment-thread">{(comments[post.id] ?? []).map((comment) => { const commentAuthor = comment.public_author_id ? profiles[comment.public_author_id] : null; return <div className={`community-comment${comment.parent_comment_id ? ' is-reply' : ''}`} key={comment.id}><strong>{comment.is_anonymous ? (english ? 'Anonymous member' : 'Miembro anónimo') : commentAuthor?.display_name || (english ? 'Member' : 'Miembro')}</strong>{commentAuthor && <Link className="comment-author-link" to={`/profile/${commentAuthor.username}`}>@{commentAuthor.username}</Link>}<p>{comment.body}</p><button type="button" onClick={() => setReplyTo(comment.id)}>{english ? 'Reply' : 'Responder'}</button><button className="report-trigger" type="button" onClick={() => setReportPost(reportPost === `comment:${comment.id}` ? '' : `comment:${comment.id}`)}>{english ? 'Report' : 'Reportar'}</button>{reportPost === `comment:${comment.id}` && <form className="post-report-form" onSubmit={(event) => void report(event)}><select required value={reportReason} onChange={(event) => setReportReason(event.target.value)}><option value="">{english ? 'Choose a reason' : 'Elige un motivo'}</option>{['spam', 'harassment', 'impersonation', 'other'].map((reason) => <option key={reason} value={reason}>{reason}</option>)}</select><input maxLength={2000} value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} placeholder={english ? 'Details (optional)' : 'Detalles (opcional)'} /><button className="button button-small button-outline" type="submit">{english ? 'Send report' : 'Enviar reporte'}</button></form>}</div>; })}<form className="comment-composer" onSubmit={(event) => void publishComment(event, post.id)}>{replyTo && <span>{english ? 'Replying to a comment' : 'Respondiendo a un comentario'} <button onClick={() => setReplyTo(null)} type="button">{english ? 'Cancel' : 'Cancelar'}</button></span>}<input required maxLength={5000} value={commentText} onChange={(event) => setCommentText(event.target.value)} placeholder={english ? 'Write a reply…' : 'Escribe una respuesta…'} /><button className="button button-small button-primary" disabled={busy || !isMember} type="submit">{english ? 'Reply' : 'Responder'} ↗</button></form></div>}
            </article>;
          })}</div>}
        </>}
      </>}
    </div>
  );
}
