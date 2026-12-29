import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

type SponsorDisclosure = { id: string; name: string; website_url: string; logo_url: string | null; disclosure_text: string; };

export function ResourceSponsorDisclosure({ resourceId }: { resourceId: string }) {
  const [sponsors, setSponsors] = useState<SponsorDisclosure[]>([]);
  useEffect(() => {
    let active = true;
    async function load() {
      if (!supabase) return;
      const { data: placements, error } = await supabase.from('resource_sponsors').select('sponsor_id,disclosure_text').eq('resource_id', resourceId).eq('placement', 'resource_detail');
      if (error || !placements?.length) return;
      const ids = [...new Set(placements.map((item) => item.sponsor_id))];
      const { data, error: sponsorError } = await supabase.from('sponsors').select('id,name,website_url,logo_url').in('id', ids);
      if (!active || sponsorError) return;
      const disclosureById = new Map(placements.map((item) => [item.sponsor_id, item.disclosure_text]));
      setSponsors((data ?? []).map((item) => ({ ...item, disclosure_text: disclosureById.get(item.id) || 'Patrocinado por' })) as SponsorDisclosure[]);
    }
    void load();
    return () => { active = false; };
  }, [resourceId]);
  if (!sponsors.length) return null;
  return (
    <aside className="sponsor-disclosure" aria-label="Contenido patrocinado">
      {sponsors.map((sponsor) => (
        <div className="sponsor-disclosure-item" key={sponsor.id}>
          {sponsor.logo_url && <img src={sponsor.logo_url} alt="" loading="lazy" />}
          <span>{sponsor.disclosure_text}</span>
          <a href={sponsor.website_url} target="_blank" rel="sponsored noopener noreferrer">{sponsor.name} ↗</a>
        </div>
      ))}
    </aside>
  );
}
