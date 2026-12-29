-- Optional demo content for the first library check.
-- Replace the email before running this file in Supabase SQL Editor.
-- These two records are intentionally labeled as test cards and contain no invented PDF.

do $$
declare
  founder_id uuid;
  cybersecurity_id uuid;
  programming_id uuid;
begin
  select id into founder_id
  from auth.users
  where lower(trim(email)) = lower(trim('erickcruz.05dev@gmail.com'));

  if founder_id is null then
    raise exception 'No se encontró una cuenta con ese correo en auth.users. Comprueba el correo real en Authentication > Users.';
  end if;

  select id into cybersecurity_id from public.categories where slug in ('ciberseguridad-hacking', 'ciberseguridad') order by (slug = 'ciberseguridad-hacking') desc limit 1;
  select id into programming_id from public.categories where slug in ('desarrollo-software-hardware-ia', 'programacion-desarrollo') order by (slug = 'desarrollo-software-hardware-ia') desc limit 1;

  insert into public.resources (
    title, slug, summary, description, category_id, author_name, language, level,
    format, resource_type, source_type, status, published_at, created_by, updated_by
  ) values
  (
    'Tarjeta de prueba 01',
    'tarjeta-de-prueba-01',
    'Recurso temporal para comprobar la tarjeta y el visor de la biblioteca.',
    'Contenido temporal. Sustituye esta información por los datos reales de tu guía.',
    cybersecurity_id, 'Ocelwave Education', 'es', 'all', 'pdf', 'guide', 'original',
    'published', now(), founder_id, founder_id
  ),
  (
    'Tarjeta de prueba 02',
    'tarjeta-de-prueba-02',
    'Segundo recurso temporal para comprobar filtros, detalle y carga de archivos.',
    'Contenido temporal. Sustituye esta información por los datos reales de tu guía.',
    programming_id, 'Ocelwave Education', 'es', 'all', 'pdf', 'guide', 'original',
    'published', now(), founder_id, founder_id
  )
  on conflict (slug) do update set
    title = excluded.title,
    summary = excluded.summary,
    description = excluded.description,
    category_id = excluded.category_id,
    updated_by = excluded.updated_by,
    status = 'published',
    published_at = coalesce(public.resources.published_at, excluded.published_at);
end;
$$;

select id, title, slug, status
from public.resources
where slug in ('tarjeta-de-prueba-01', 'tarjeta-de-prueba-02')
order by slug;
