-- Keep the original no-argument RPC for shipped clients. The city editor can
-- request the chooser and one full record without transferring every outline.
create function public.admin_builder_cities(p_region text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  can_edit boolean;
begin
  if not private.admin_can('read') then
    raise exception 'forbidden';
  end if;
  can_edit := private.admin_can('edit');

  return jsonb_build_object(
    'cities', (
      select jsonb_agg(jsonb_build_object(
        'id', coverage.id,
        'configured', region.id is not null,
        'name_en', coalesce(region.name_en, coverage.name),
        'name_zh', region.name_zh
      ) order by coverage.name)
      from private.game_map_coverage coverage
      left join private.game_regions region on region.coverage_id = coverage.id
    ),
    'city', (
      select jsonb_build_object(
        'id', coverage.id,
        'name', coverage.name,
        'outline', extensions.st_asgeojson(coverage.outline)::jsonb,
        'settings', case when region.id is not null then private.city_settings(region) end,
        'checks', case when region.id is not null then private.city_checks(region) end,
        'suggestions', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', suggestion.id,
            'item', case when can_edit then suggestion.item
              else suggestion.item - array['answer', 'typed_aliases', 'local_amount']
            end
          ))
          from private.city_suggestions suggestion
          where suggestion.region = region.id and suggestion.status = 'pending'
        ), '[]'::jsonb)
      )
      from private.game_map_coverage coverage
      left join private.game_regions region on region.coverage_id = coverage.id
      where coverage.id = p_region
    )
  );
end
$$;

revoke all on function public.admin_builder_cities(text) from public, anon, authenticated, service_role;
grant execute on function public.admin_builder_cities(text) to authenticated;
