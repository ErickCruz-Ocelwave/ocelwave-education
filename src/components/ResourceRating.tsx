import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';

type RatingSummary = { average_rating: number | string; rating_count: number | string };

export function ResourceRating({ resourceId, userId, english }: { resourceId: string; userId?: string; english: boolean }) {
  const [summary, setSummary] = useState<RatingSummary>({ average_rating: 0, rating_count: 0 });
  const [ownRating, setOwnRating] = useState(0);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    async function load() {
      const [summaryResult, ownResult] = await Promise.all([
        supabase!.from('resource_rating_summaries').select('average_rating,rating_count').eq('resource_id', resourceId).maybeSingle(),
        userId ? supabase!.from('resource_ratings').select('rating').eq('resource_id', resourceId).eq('user_id', userId).maybeSingle() : Promise.resolve({ data: null, error: null }),
      ]);
      if (!active) return;
      if (summaryResult.data) setSummary(summaryResult.data as RatingSummary);
      if (ownResult.data) setOwnRating(Number((ownResult.data as { rating: number }).rating));
    }
    void load();
    return () => { active = false; };
  }, [resourceId, userId]);

  const rate = async (rating: number) => {
    if (!supabase || !userId) return;
    setSaving(true); setMessage('');
    const { error } = await supabase.from('resource_ratings').upsert({ user_id: userId, resource_id: resourceId, rating }, { onConflict: 'user_id,resource_id' });
    setSaving(false);
    if (error) { setMessage(english ? 'Could not save your rating.' : 'No se pudo guardar tu valoración.'); return; }
    setOwnRating(rating);
    const { data } = await supabase.from('resource_rating_summaries').select('average_rating,rating_count').eq('resource_id', resourceId).maybeSingle();
    if (data) setSummary(data as RatingSummary);
    setMessage(english ? 'Rating saved.' : 'Valoración guardada.');
  };

  const average = Number(summary.average_rating) || 0;
  const count = Number(summary.rating_count) || 0;
  return (
    <section className="resource-rating" aria-label={english ? 'Resource rating' : 'Valoración del recurso'}>
      <div className="resource-rating-summary"><span aria-hidden="true">★</span><strong>{count ? average.toFixed(1) : '—'}</strong><small>{count} {english ? (count === 1 ? 'rating' : 'ratings') : (count === 1 ? 'valoración' : 'valoraciones')}</small></div>
      {userId ? <div className="resource-rating-input" role="group" aria-label={english ? 'Rate this resource from 1 to 5 stars' : 'Valora este recurso de 1 a 5 estrellas'}>
        <span>{english ? 'Your rating' : 'Tu valoración'}</span>
        <div>{[1, 2, 3, 4, 5].map((rating) => <button key={rating} className={rating <= ownRating ? 'is-selected' : ''} type="button" disabled={saving} onClick={() => void rate(rating)} aria-label={english ? `${rating} ${rating === 1 ? 'star' : 'stars'}` : `${rating} ${rating === 1 ? 'estrella' : 'estrellas'}`} aria-pressed={ownRating === rating}>★</button>)}</div>
      </div> : <Link className="rating-signin" to="/login">{english ? 'Sign in to rate' : 'Inicia sesión para valorar'} ↗</Link>}
      {message && <small className="rating-message" role="status">{message}</small>}
    </section>
  );
}
