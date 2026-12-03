-- Held R4. OSM administrative relations clipped to the verified pilot tile coverage.
alter table private.game_map_coverage add column outline extensions.geometry(MultiPolygon,4326);
-- https://www.openstreetmap.org/relation/1293250
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[121.536582,24.9894095],[121.5371425,24.9917834],[121.5368734,24.9927672],[121.5362299,24.9941215],[121.5351682,24.9951405],[121.5349599,24.9950329],[121.5341045,24.9929415],[121.5317011,24.9905022],[121.5317434,24.9916441],[121.5313792,24.9925629],[121.5317944,24.9933064],[121.5316543,24.9947062],[121.530556,24.9979126],[121.5313733,25.0010125],[121.5342222,25.0031352],[121.5336787,25.0038007],[121.5325098,25.0062801],[121.5323706,25.0078221],[121.5314287,25.0092561],[121.5300914,25.0098877],[121.5283945,25.0101575],[121.5271964,25.0107238],[121.5258042,25.0116805],[121.5210712,25.0182553],[121.5190794,25.0197808],[121.5155541,25.0212315],[121.5128927,25.0217157],[121.5105516,25.0218104],[121.509943189,25.021617923],[121.509943189,25.08448],[121.615805811,25.08448],[121.615805811,25.019640773],[121.6134167,25.0191177],[121.6130412,25.0192586],[121.6127323,25.0196219],[121.612097,25.0195309],[121.6113646,25.0198738],[121.6101873,25.0199343],[121.6092533,25.0209555],[121.6087318,25.0205524],[121.6081942,25.0194263],[121.6041559,25.0191056],[121.6030657,25.0168696],[121.6029181,25.0155721],[121.6027028,25.0151646],[121.6023054,25.0149976],[121.6014374,25.0151762],[121.600685,25.0147962],[121.5999229,25.0149662],[121.5989608,25.0147778],[121.5975712,25.014814],[121.5973717,25.0146649],[121.5972335,25.0143871],[121.5975884,25.0133673],[121.5972752,25.0127847],[121.5966591,25.0123076],[121.5964182,25.0117008],[121.5963417,25.0105449],[121.5958697,25.0092153],[121.5956331,25.0070623],[121.5959194,25.0065783],[121.5959038,25.0045087],[121.5961982,25.0042942],[121.5971498,25.0045622],[121.5977041,25.0042839],[121.5994407,25.0028298],[121.6004145,25.0011868],[121.6005451,25.0007472],[121.6005515,24.998429],[121.5996909,24.9976115],[121.5995759,24.996375],[121.5988023,24.995947],[121.5981397,24.9945419],[121.5985377,24.9935219],[121.5994045,24.9929549],[121.5990722,24.9916739],[121.5998552,24.9911023],[121.6019517,24.9903742],[121.6017437,24.9891602],[121.6017973,24.9888344],[121.6020403,24.9885988],[121.602003071,24.988493],[121.537028658,24.988493],[121.536582,24.9894095]]]]}') where id='taipei';
-- https://www.openstreetmap.org/relation/1867188
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[113.5495556,22.1453611],[113.54525,22.1507778],[113.5395278,22.157],[113.5321389,22.1720833],[113.5319722,22.1733056],[113.5294167,22.177],[113.5281667,22.1821667],[113.5283611,22.1845],[113.5291667,22.1865556],[113.5301944,22.1879167],[113.5292222,22.1885278],[113.5336111,22.1945],[113.5356389,22.2023056],[113.5353889,22.2066944],[113.5346528,22.2073667],[113.5330833,22.2123056],[113.5349444,22.213525],[113.5381417,22.2136417],[113.5409,22.2130333],[113.5413306,22.2130861],[113.5415333,22.213325],[113.5417167,22.2132333],[113.5424083,22.2142861],[113.5433917,22.2163139],[113.5443556,22.2169528],[113.5470389,22.2167806],[113.5476278,22.2165583],[113.5483361,22.2167333],[113.5492,22.2166139],[113.5500028,22.2169333],[113.5508472,22.2170361],[113.5507591,22.2161037],[113.5516156,22.2157881],[113.5520278,22.216],[113.5622778,22.2122222],[113.5689722,22.2090833],[113.5710556,22.2040278],[113.603347247,22.204106465],[113.603347247,22.142088],[113.549418203,22.142088],[113.5495556,22.1453611]]],[[[113.5449119,22.1429475],[113.5450096,22.1433858],[113.5462488,22.1434954],[113.5466464,22.1433007],[113.546749,22.1423949],[113.5465883,22.1423993],[113.5466122,22.1430445],[113.5464605,22.1432832],[113.5455554,22.143344],[113.545624415,22.142088],[113.545018922,22.142088],[113.5449119,22.1429475]]]]}') where id='macau';
-- https://www.openstreetmap.org/relation/913110
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[114.105918834,22.35],[114.28,22.35],[114.28,22.250837],[114.105918834,22.250837],[114.105918834,22.35]]]]}') where id='hong-kong';
-- https://www.openstreetmap.org/relation/536780
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[103.806473647,1.337778],[103.905524353,1.337778],[103.905524353,1.235271],[103.806473647,1.235271],[103.806473647,1.337778]]]]}') where id='singapore';
-- https://www.openstreetmap.org/relation/1543125
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[139.734508355,35.763669],[139.858566645,35.763669],[139.858566645,35.663861],[139.734508355,35.663861],[139.734508355,35.763669]]]]}') where id='tokyo';
-- https://www.openstreetmap.org/relation/357794
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[135.714785,34.922066],[135.714981,34.922066],[135.7149858,34.923128],[135.7168808,34.9250646],[135.7144833,34.9251077],[135.7143683,34.9270307],[135.7144874,34.929332],[135.7140775,34.9301282],[135.7140712,34.9307246],[135.7134215,34.9312347],[135.714439,34.9314156],[135.7144304,34.9358127],[135.7155597,34.9358224],[135.7155807,34.9368254],[135.7168486,34.9367853],[135.7168955,34.9389664],[135.7166116,34.9391249],[135.7166961,34.9395133],[135.7169008,34.9397827],[135.7181117,34.9397917],[135.7183011,34.9437886],[135.7181462,34.9437805],[135.7181811,34.9447368],[135.7168934,34.9447445],[135.7168693,34.9477797],[135.7165522,34.9477873],[135.7165567,34.9480159],[135.7168301,34.9480338],[135.7168292,34.9487161],[135.7171287,34.948825],[135.7169561,34.9491701],[135.7173855,34.9493528],[135.7173783,34.9505381],[135.7169032,34.9505437],[135.7168815,34.9507339],[135.7158046,34.9507138],[135.7157567,34.9517158],[135.7146464,34.9518487],[135.7138323,34.9517634],[135.7136277,34.9519938],[135.7132939,34.9520264],[135.7132669,34.9527886],[135.7121497,34.9527818],[135.7120929,34.9537795],[135.7108997,34.9538015],[135.7108519,34.9553926],[135.7095738,34.9553909],[135.7097002,34.9578747],[135.7095846,34.9578749],[135.7096167,34.9626558],[135.7060848,34.9626129],[135.7060025,34.9636185],[135.705974313,34.963618751],[135.705974313,35.017886],[135.824775687,35.017886],[135.824775687,35.012475095],[135.824478,35.012692],[135.824388,35.013136],[135.824189,35.013236],[135.823089,35.013499],[135.822119,35.013464],[135.82127,35.013813],[135.820949,35.014716],[135.820958,35.015689],[135.820542,35.015682],[135.820239,35.015194],[135.820457,35.014529],[135.820239,35.012962],[135.821157,35.012819],[135.822457,35.011936],[135.823178,35.010516],[135.823681,35.010166],[135.824097,35.008824],[135.824279,35.008717],[135.824775687,35.008584426],[135.824775687,34.92747835],[135.820752,34.926749],[135.818137,34.926648],[135.817756,34.927516],[135.817096,34.927476],[135.816234,34.928801],[135.815577,34.929421],[135.815229,34.929501],[135.814313,34.929254],[135.812773,34.930362],[135.813014,34.931427],[135.812787,34.932868],[135.812349,34.934559],[135.811537,34.935278],[135.811189,34.936579],[135.810175,34.936406],[135.8096,34.936859],[135.807496,34.937588],[135.806272,34.936273],[135.806191,34.935329],[135.803889,34.935869],[135.803634,34.935518],[135.803448,34.935618],[135.803772,34.936032],[135.803204,34.936432],[135.7999216,34.9343009],[135.7997571,34.9346058],[135.799109,34.934358],[135.79867,34.934426],[135.798119,34.934146],[135.797689,34.934513],[135.799251,34.936172],[135.798919,34.936385],[135.797063,34.936272],[135.797265,34.937584],[135.796887,34.937877],[135.79468,34.931674],[135.794159,34.931089],[135.793409,34.930697],[135.792209,34.930377],[135.7919,34.929869],[135.793202,34.929196],[135.792973,34.928884],[135.791702,34.929131],[135.791606,34.927635],[135.791843,34.926672],[135.791516,34.926032],[135.79081,34.925212],[135.791154,34.922905],[135.790528,34.922767],[135.79043226,34.921695],[135.714809315,34.921695],[135.714785,34.922066]]]]}') where id='kyoto';
-- https://www.openstreetmap.org/relation/2297418
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[126.919158921,37.62178],[127.041998079,37.62178],[127.041998079,37.520641],[126.919158921,37.520641],[126.919158921,37.62178]]]]}') where id='seoul';
-- https://www.openstreetmap.org/relation/92277
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[100.458854,13.7982595],[100.4640039,13.797215],[100.4699096,13.7946891],[100.4695468,13.7938959],[100.4682462,13.7921594],[100.4677339,13.7912135],[100.4676147,13.7912642],[100.4673515,13.7903883],[100.4670207,13.7900488],[100.4669336,13.7896715],[100.4666992,13.7896767],[100.4664722,13.789068],[100.4721727,13.7903775],[100.4751875,13.7912581],[100.5001481,13.8003105],[100.5011544,13.8008026],[100.5022635,13.8016172],[100.51048161,13.809074],[100.54887373,13.809074],[100.54887373,13.693973],[100.44359127,13.693973],[100.44359127,13.799272594],[100.458854,13.7982595]]]]}') where id='bangkok';
-- https://www.openstreetmap.org/relation/912940
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[116.323792857,39.972534],[116.458742143,39.972534],[116.458742143,39.848787],[116.323792857,39.848787],[116.323792857,39.972534]]]]}') where id='beijing';
-- https://www.openstreetmap.org/relation/2939672
update private.game_map_coverage set outline=extensions.st_geomfromgeojson('{"type":"MultiPolygon","coordinates":[[[[101.6589288,3.0955806],[101.6596091,3.0956773],[101.6597344,3.098647],[101.6594779,3.0990823],[101.6603742,3.0998839],[101.658876,3.109377],[101.6575695,3.1095992],[101.659074,3.1129477],[101.6585467,3.1134432],[101.6526097,3.1098055],[101.652123637,3.111122531],[101.652123637,3.222825],[101.701774092,3.222825],[101.7017373,3.2183668],[101.7022226,3.218182],[101.7022123,3.2169148],[101.7024577,3.216689],[101.7033409,3.2161826],[101.7037581,3.2165405],[101.7043852,3.2162399],[101.7065654,3.2164409],[101.7078209,3.2157797],[101.7081007,3.215773],[101.708661,3.2151644],[101.7099409,3.2163881],[101.7110336,3.215409],[101.7127371,3.2149643],[101.7148052,3.2129052],[101.7172289,3.2153306],[101.7156711,3.2153067],[101.7156655,3.2146045],[101.7149468,3.2146019],[101.7149251,3.2168217],[101.7156072,3.2167885],[101.7156087,3.2182517],[101.7183664,3.2182452],[101.718456,3.2215641],[101.7189966,3.222774],[101.719061835,3.222825],[101.739795818,3.222825],[101.7395364,3.2223502],[101.7393597,3.2208609],[101.7395021,3.2187995],[101.7398385,3.2178521],[101.7395783,3.2169489],[101.738618,3.215961],[101.7392092,3.2156298],[101.7407821,3.2154353],[101.7413074,3.2151089],[101.7434666,3.2129092],[101.7449723,3.2103232],[101.7453761,3.2098727],[101.7459924,3.2095301],[101.7475325,3.2027403],[101.7480109,3.2023814],[101.7498861,3.2021928],[101.750662,3.201603],[101.7507662,3.2003301],[101.7538342,3.2004647],[101.7564321,3.1971518],[101.7569258,3.1924393],[101.7578386,3.1925766],[101.7579336,3.1906716],[101.758344,3.1894493],[101.7579864,3.1882565],[101.7584948,3.1873651],[101.7580126,3.1852461],[101.7574091,3.1852101],[101.7563928,3.1824807],[101.7562857,3.1817384],[101.7552833,3.1800695],[101.7534377,3.1789678],[101.7530387,3.1783951],[101.7519017,3.1774155],[101.7519936,3.1768081],[101.7501024,3.1762696],[101.7501529,3.1757933],[101.746788,3.1752533],[101.7464613,3.1758598],[101.7435528,3.1757384],[101.7434571,3.1763511],[101.7404436,3.1769319],[101.740475,3.1774321],[101.7340272,3.1781798],[101.7333627,3.178059],[101.7328341,3.1777641],[101.7337709,3.1761947],[101.7332946,3.1754292],[101.7323786,3.1754277],[101.7310515,3.1735554],[101.7318108,3.1728687],[101.7334517,3.172995],[101.7334845,3.1721313],[101.7352506,3.1720417],[101.7353198,3.1691166],[101.7351255,3.1644175],[101.7358505,3.1647982],[101.7395343,3.1647623],[101.7396223,3.1624852],[101.7399846,3.1622078],[101.7419973,3.1623857],[101.7465216,3.1622639],[101.7482058,3.1617969],[101.748382,3.1621387],[101.7497845,3.1605981],[101.7509306,3.160447],[101.7490594,3.1586144],[101.7491344,3.1582818],[101.7503547,3.1576062],[101.7481613,3.1534381],[101.7471591,3.1536608],[101.746851,3.1520785],[101.746776,3.1495765],[101.7423093,3.1504017],[101.7422171,3.1506534],[101.7406818,3.1508684],[101.7406038,3.1485841],[101.7416514,3.1483974],[101.738896,3.1445305],[101.7403967,3.1435492],[101.7395615,3.1417915],[101.7362727,3.1388676],[101.7350286,3.1355895],[101.7353533,3.1354422],[101.7355851,3.1344547],[101.7355088,3.1341891],[101.7364952,3.1339906],[101.7408887,3.1241308],[101.7404309,3.1226279],[101.7405256,3.1214633],[101.7392446,3.1196381],[101.7393669,3.1187356],[101.7388319,3.1178836],[101.7375649,3.1176323],[101.7377953,3.1173338],[101.7383078,3.1173712],[101.7385822,3.1165794],[101.7376582,3.1163492],[101.7374762,3.1159919],[101.7385261,3.1149018],[101.7380669,3.1136041],[101.7399498,3.1112603],[101.7400976,3.1113987],[101.7411484,3.1099424],[101.7426609,3.1100479],[101.7440701,3.1096973],[101.744796,3.1115044],[101.7455893,3.1112262],[101.7452829,3.1103632],[101.7456639,3.1102521],[101.747671,3.1110792],[101.7468555,3.109938],[101.7492693,3.1091215],[101.7517079,3.1075397],[101.7535099,3.1044496],[101.753181,3.104139],[101.7536132,3.1033333],[101.750647,3.101532],[101.7526307,3.0973011],[101.7517312,3.096358],[101.751562619,3.095159],[101.65891836,3.095159],[101.6589288,3.0955806]]]]}') where id='kuala-lumpur';

alter table private.game_regions
  add column city_status text not null default 'draft' check(city_status in ('draft','staff','live')),
  add column currency text check(currency ~ '^[A-Z]{3}$'),
  add column usd_rate numeric check(usd_rate>0 and usd_rate<'Infinity'),
  add column start_lat double precision, add column start_lng double precision,
  add column start_zoom numeric not null default 15 check(start_zoom between 1 and 20);
update private.game_regions r set city_status='live',border=c.outline,start_zoom=15.2,
  start_lat=case r.id when 'taipei' then 25.033667 when 'hong-kong' then 22.3374255 when 'macau' then 22.193683 else 1.2868 end,
  start_lng=case r.id when 'taipei' then 121.56481 when 'hong-kong' then 114.2629606 when 'macau' then 113.53989 else 103.8545 end,
  currency=case r.id when 'taipei' then 'TWD' when 'macau' then 'MOP' when 'hong-kong' then 'HKD' else 'SGD' end,
  usd_rate=case r.id when 'taipei' then 32 when 'macau' then 8 when 'hong-kong' then 7.8 else 1.3 end
from private.game_map_coverage c where r.coverage_id=c.id;
create table private.city_suggestions(
 id uuid primary key default gen_random_uuid(), region text not null references private.game_regions(id),
 child_actions bigint[] not null default array[]::bigint[], item jsonb not null, status text not null default 'pending' check(status in ('pending','accepted','removed')),
 unique(region,item)
);
alter table private.city_suggestions enable row level security;
revoke all on private.city_suggestions from public,anon,authenticated,service_role;
alter table private.question_pool drop constraint question_pool_city_check;
alter table private.question_pool add constraint question_pool_city_check check(city in
 ('taipei','hongkong','macau','singapore','tokyo','kyoto','seoul','bangkok','beijing','kualalumpur'));
create function private.city_key(region text) returns text language sql immutable set search_path='' as $$
 select replace(region,'-','')
$$;
create or replace function private.todays_hunt_center(p_city text) returns table(lat double precision,lng double precision)
language sql stable set search_path='' as $$
 select s.lat,s.lng from public.public_capsule_spots s join private.game_regions r on r.city=s.city_en
 where private.city_key(r.id)=p_city and s.kind='landmark' and s.status='live' and s.game_enabled
 order by case when s.place in ('taipei101','hkust','senado','merlion') then 0 else 1 end,s.id limit 1
$$;
create or replace function private.todays_hunt_date(p_city text,p_at timestamptz) returns date language plpgsql stable set search_path='' as $$
declare result date;
begin
 select (p_at at time zone timezone)::date into result from private.game_regions r
 where private.city_key(r.id)=p_city and r.coverage_id is not null and
 (r.city_status='live' or private.admin_can('read'));
 if result is null then raise exception 'bad_city'; end if;
 return result;
end $$;
create function private.city_checks(r private.game_regions) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
 'border',coalesce(extensions.st_coveredby(r.border,extensions.st_buffer(c.outline,0.000000001)),false),
 'wayposts',(select count(*)>=20 from public.public_capsule_spots w where w.city_en=r.city and w.kind='common' and w.status='live'),
 'landmark',exists(select from public.public_capsule_spots w where w.city_en=r.city and w.kind='landmark' and w.status='live' and w.monument is not null and w.landmark_vessel is not null and w.landmark_stamp is not null),
 'spawns',exists(select from public.corrupted_spots s where s.city=r.city and s.status='live') and
 (select count(distinct v.rarity)=3 from private.vessel_spawn_places p join private.vessel_spawn_rules v using(vessel) where p.region_id in(r.id,r.parent_id)),
 'pool',(select count(*) filter(where type='question')>=14 and count(*) filter(where type='price')>=14 from private.todays_hunt_pool(private.city_key(r.id))),
 'calendar',(select count(*)=42 from private.todays_hunt_schedule s where s.city=private.city_key(r.id)
 and s.hunt_date between (now() at time zone r.timezone)::date and (now() at time zone r.timezone)::date+13))
 from private.game_map_coverage c where c.id=r.coverage_id
$$;
create function private.city_settings(r private.game_regions) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',r.id,'name_en',r.name_en,'name_zh',r.name_zh,'timezone',r.timezone,
 'center_lat',r.start_lat,'center_lng',r.start_lng,'start_zoom',r.start_zoom,'currency',r.currency,
 'usd_rate',r.usd_rate,'city_status',r.city_status,'border',extensions.st_asgeojson(r.border,15)::jsonb)
$$;
create function public.admin_builder_cities() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not private.admin_can('read') then raise exception 'forbidden'; end if;
 return (select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'outline',extensions.st_asgeojson(c.outline)::jsonb,
 'settings',case when r.id is not null then private.city_settings(r) end,
 'checks',case when r.id is not null then private.city_checks(r) end,
 'suggestions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'item',case when private.admin_can('edit') then s.item else s.item-array['answer','typed_aliases','local_amount'] end)) from private.city_suggestions s where s.region=r.id and s.status='pending'),'[]'::jsonb)) order by c.name)
 from private.game_map_coverage c left join private.game_regions r on r.coverage_id=c.id);
end $$;
create function public.journey_builder_cities() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',private.city_key(c.id),'name_zh',r.name_zh,'name_en',r.name_en,
 'lat',r.start_lat,'lng',r.start_lng,'zoom',r.start_zoom,'state',coalesce(r.city_status,'tiles'))),'[]')
 from private.game_map_coverage c left join private.game_regions r on r.coverage_id=c.id
 where r.id is null or r.city_status='live' or (r.city_status='staff' and private.admin_can('read'))
$$;
create function public.admin_builder_city_save(p_region text,p_data jsonb) returns void language plpgsql security definer set search_path='' as $$
declare r private.game_regions; prior jsonb; c private.game_map_coverage; geometry extensions.geometry;
begin
 perform private.require_game_editor();
 select * into strict c from private.game_map_coverage where id=p_region for update;
 select * into r from private.game_regions where id=p_region for update;
 if found then prior:=private.city_settings(r); end if;
 geometry:=coalesce(extensions.st_multi(extensions.st_geomfromgeojson(p_data->>'border')),r.border,c.outline);
 if not extensions.st_isvalid(geometry) or extensions.st_isempty(geometry) or
 not extensions.st_coveredby(geometry,extensions.st_buffer(c.outline,0.000000001)) then raise exception 'outside_border'; end if;
 if not exists(select from pg_timezone_names where name=p_data->>'timezone') or
 nullif(trim(p_data->>'name_en'),'') is null or nullif(trim(p_data->>'name_zh'),'') is null or
 num_nonnulls(p_data->>'currency',p_data->>'usd_rate',p_data->>'center_lat',p_data->>'center_lng')<>4 or
 not extensions.st_covers(geometry,extensions.st_setsrid(extensions.st_makepoint((p_data->>'center_lng')::float8,(p_data->>'center_lat')::float8),4326))
 then raise exception 'bad_settings'; end if;
 insert into private.game_regions(id,country_zh,country_en,city,name_en,name_zh,timezone,coverage_id,center_lat,center_lng,border,currency,usd_rate,start_zoom,start_lat,start_lng)
 values(c.id,case c.id when 'tokyo' then '日本' when 'kyoto' then '日本' when 'seoul' then '韓國' when 'bangkok' then '泰國' when 'beijing' then '中國' else '馬來西亞' end,
 case c.id when 'tokyo' then 'Japan' when 'kyoto' then 'Japan' when 'seoul' then 'South Korea' when 'bangkok' then 'Thailand' when 'beijing' then 'China' else 'Malaysia' end,
 c.name,p_data->>'name_en',p_data->>'name_zh',p_data->>'timezone',c.id,(p_data->>'center_lat')::float8,(p_data->>'center_lng')::float8,geometry,p_data->>'currency',(p_data->>'usd_rate')::numeric,coalesce((p_data->>'start_zoom')::numeric,15),(p_data->>'center_lat')::float8,(p_data->>'center_lng')::float8)
 on conflict(id) do update set name_en=excluded.name_en,name_zh=excluded.name_zh,timezone=excluded.timezone,
 start_lat=excluded.start_lat,start_lng=excluded.start_lng,border=excluded.border,currency=excluded.currency,usd_rate=excluded.usd_rate,start_zoom=excluded.start_zoom returning * into r;
 perform private.admin_log('city.save','builder_city',r.id,r.name_en,prior,private.city_settings(r));
end $$;
create function public.admin_builder_city_status(p_region text,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare r private.game_regions; prior jsonb;
begin
 perform private.require_game_editor();
 select * into strict r from private.game_regions where id=p_region and coverage_id is not null for update;
 if p_status='live' and not private.admin_can('members') then raise exception 'forbidden'; end if;
 if not ((r.city_status in ('draft','live') and p_status='staff') or (r.city_status='staff' and p_status='live')) or p_status is null then raise exception 'bad_status'; end if;
 if r.city_status<>'live' and exists(select from jsonb_each(private.city_checks(r)) where value<>'true') then raise exception 'checklist_incomplete'; end if;
 prior:=private.city_settings(r);
 update private.game_regions set city_status=p_status where id=p_region returning * into r;
 perform private.admin_log('city.status','builder_city',r.id,r.name_en,prior,private.city_settings(r));
end $$;
create function public.admin_starter_import(p_region text,p_pack jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; added uuid; n integer:=0;
begin
 perform private.require_game_editor();
 perform 1 from private.game_regions where id=p_region and coverage_id is not null for share;
 if not found or p_pack->>'city' is distinct from p_region or jsonb_typeof(p_pack->'items') is distinct from 'array' or
 jsonb_array_length(p_pack->'items') not between 1 and 500 then raise exception 'bad_pack'; end if;
 for item in select value from jsonb_array_elements(p_pack->'items') loop
 if coalesce(item->>'type','') not in ('waypost','spot','landmark','question','price','vessel') or
 nullif(trim(item->>'name_en'),'') is null or nullif(trim(item->>'name_zh'),'') is null or
 not coalesce(private.admin_inside_border(p_region,(item->>'lat')::float8,(item->>'lng')::float8),false)
 then raise exception 'bad_item'; end if;
 insert into private.city_suggestions(region,item) values(p_region,item) on conflict do nothing returning id into added;
 if added is not null then
 perform private.admin_log('starter.import','city_suggestion',added::text,item->>'name_en',null,'"pending"'); n:=n+1;
 end if;
 end loop;
 return n;
end $$;
create function public.admin_starter_review(p_ids uuid[],p_accept boolean) returns void language plpgsql security definer set search_path='' as $$
declare s private.city_suggestions; post public.public_capsule_spots; result jsonb; item jsonb; first_action bigint;
begin
 perform private.require_game_editor();
 if cardinality(p_ids) not between 1 and 500 or p_accept is null then raise exception 'bad_item'; end if;
 for s in select * from private.city_suggestions where id=any(p_ids) and status='pending' order by id for update loop
 item:=s.item; select coalesce(max(id),0) into first_action from private.admin_actions;
 if p_accept then
 if not private.admin_inside_border(s.region,(item->>'lat')::float8,(item->>'lng')::float8) then raise exception 'outside_border'; end if;
 case item->>'type' when 'waypost' then
 result:=public.admin_waypost_add_batch(s.region,jsonb_build_array(item),null,'draft',null);
 if jsonb_array_length(result->'added')<>1 then raise exception 'place_refused'; end if;
 when 'landmark' then
 perform private.lock_game_edits();
 post:=private.create_map_waypost(s.region,(item->>'lat')::float8,(item->>'lng')::float8,item->>'name_zh',item->>'name_en',item->>'scene',null,null,'draft');
 post:=private.save_landmark(post,'{"monument":{"model":{"kind":"column","size":"m","color":"landmark","rotate":0}},"vessel":"landmark-keepsake","stamp":"landmark-default","fight_health":40,"fight_seconds":150}');
 -- A single creation snapshot lets Activity undo the entire accepted Landmark and release its cell.
 perform private.admin_log('waypost.add_batch','waypost_batch',post.id::text,post.name_en,null,
 jsonb_build_object('count',1,'rows',jsonb_build_object(post.id::text,to_jsonb(post)),'batch',null));
 when 'spot' then result:=public.admin_spot_add_batch(s.region,jsonb_build_array(item),null,'draft',null);
 if jsonb_array_length(result->'added')<>1 then raise exception 'place_refused'; end if;
 when 'question','price' then perform public.admin_question_pool_save((item-array['id','status','legacy_price_id'])||
 jsonb_build_object('city',private.city_key(s.region),'location_lat',item->'lat','location_lng',item->'lng','place_zh',item->'name_zh','place_en',item->'name_en'));
 else null; -- Accepted vessel ideas stay here for the R5 idea list.
 end case;
 end if;
 update private.city_suggestions set child_actions=array(select id from private.admin_actions where id>first_action and xmin=pg_current_xact_id()::text::xid),status=case when p_accept then 'accepted' else 'removed' end where id=s.id;
 perform private.admin_log('starter.review','city_suggestion',s.id::text,item->>'name_en','"pending"',to_jsonb(case when p_accept then 'accepted'::text else 'removed' end));
 end loop;
end $$;


create function private.builder_city_visible(p_name text) returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select from private.game_regions r where r.city=p_name and r.coverage_id is not null
 and not (r.city_status='live' or (r.city_status='staff' and private.admin_can('read'))))
$$;
create or replace function public.city_landmarks(p_city text) returns table(id uuid,lat double precision,lng double precision,monument jsonb)
language sql stable security definer set search_path='' as $$
 select w.id,w.lat,w.lng,w.monument from private.game_regions r join public.public_capsule_spots w on w.city_en=r.city
 where auth.uid() is not null and private.city_key(r.id)=p_city and private.builder_city_visible(r.city)
 and w.kind='landmark' and w.status='live' and w.game_enabled and w.hidden_at is null order by w.id
$$;
create or replace function private.city_hunt_visible(h public.hunts,p_user uuid) returns boolean language sql stable set search_path='' as $$
 select h.kind='system' and h.hidden_at is null and private.builder_city_visible(h.city_en) and
 (h.status='live' or (h.status='staff' and exists(select from private.admin_members where user_id=p_user)))
$$;
alter function public.admin_undo(bigint,text) rename to admin_undo_before_builder_cities;
alter function public.admin_undo_before_builder_cities(bigint,text) set schema private;
revoke all on function private.admin_undo_before_builder_cities(bigint,text) from public,anon,authenticated,service_role;
create function public.admin_undo(p_action_id bigint,p_note text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare event private.admin_actions; r private.game_regions; s private.city_suggestions; child bigint;
begin
 select * into event from private.admin_actions where id=p_action_id;
 if event.target_type is null or event.target_type not in ('builder_city','city_suggestion') then return private.admin_undo_before_builder_cities(p_action_id,p_note); end if;
 perform private.require_game_editor();
 if event.action='undo' then raise exception 'stale'; end if;
 if event.target_type='builder_city' then
 select * into strict r from private.game_regions where id=event.target_id for update;
 if private.city_settings(r) is distinct from event.after then raise exception 'stale'; end if;
 if event.action='city.status' and 'live' in (event.before->>'city_status',event.after->>'city_status') and not private.admin_can('members') then raise exception 'forbidden'; end if;
 if event.before is null then
 if exists(select from public.public_capsule_spots where city_en=r.city) or exists(select from public.corrupted_spots where city=r.city) or exists(select from private.question_pool where city=private.city_key(r.id)) then raise exception 'city_in_use'; end if;
 delete from private.game_regions where id=r.id;
 else
 update private.game_regions set name_zh=event.before->>'name_zh',name_en=event.before->>'name_en',
 timezone=event.before->>'timezone',currency=event.before->>'currency',usd_rate=(event.before->>'usd_rate')::numeric,
 start_zoom=(event.before->>'start_zoom')::numeric,start_lat=(event.before->>'center_lat')::float8,
 start_lng=(event.before->>'center_lng')::float8,border=extensions.st_geomfromgeojson(event.before->>'border'),city_status=event.before->>'city_status' where id=r.id;
 end if;
 else
 select * into strict s from private.city_suggestions where id=event.target_id::uuid for update;
 if to_jsonb(s.status) is distinct from event.after then raise exception 'stale'; end if;
 if event.before is null then delete from private.city_suggestions where id=s.id;
 else
 for child in select unnest(s.child_actions) order by 1 desc loop perform private.admin_undo_before_builder_cities(child,p_note); end loop;
 update private.city_suggestions set status=event.before#>>'{}',child_actions='{}' where id=s.id;
 end if;
 end if;
 if exists(select from private.admin_actions a where a.target_type=event.target_type and a.target_id=event.target_id and a.id>event.id) then raise exception 'stale'; end if;
 perform private.admin_log('undo',event.target_type,event.target_id,event.target_label,event.after,jsonb_build_object('undo_of',event.id,'restored',event.before),p_note);
 return event.before;
end $$;
revoke all on function private.city_key(text),private.city_checks(private.game_regions),private.city_settings(private.game_regions),private.builder_city_visible(text) from public,anon,authenticated,service_role;


CREATE OR REPLACE FUNCTION public.game_nearby(p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg private.game_config; result_spawns jsonb; result_wayposts jsonb; wave bigint; wave_start timestamptz; nearby_target integer; candidate jsonb; pass integer; spawn_candidates jsonb; attempt_spawns jsonb;
begin
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into cfg from private.game_config where singleton;
  select w.wave, w.starts_at into wave, wave_start from private.game_wave_at(now()) w;
  nearby_target := ((private.game_spawn_at(wave_start)).config).nearby_spawn_target;
  -- Eligible positions are static public paths; releases are derived only for this request.
  select coalesce(jsonb_agg(jsonb_build_object(
      'spawn_id',s.spawn_id,'vessel',s.vessel,'rarity',s.rarity,
      'lat',p.lat,'lng',p.lng,'expires_at',s.expires_at,
      'attempts_left',greatest(0,cfg.max_attempts-coalesce(c.attempts,0)),
      'already_caught',coalesce(c.result='caught',false))),'[]'::jsonb) into spawn_candidates
    from public.corrupted_spots p
    cross join lateral private.resolve_spawn(p.id,wave) s
    left join public.corrupted_catches c on c.user_id=auth.uid() and c.spawn_id=s.spawn_id
    where p.lat between p_lat-cfg.action_radius_m/110000.0 and p_lat+cfg.action_radius_m/110000.0
      and p.lng between p_lng-cfg.action_radius_m/(110000.0*cos(radians(p_lat))) and p_lng+cfg.action_radius_m/(110000.0*cos(radians(p_lat)))
      and public.distance_m(p_lat,p_lng,p.lat,p.lng)<=cfg.action_radius_m
      and p.hidden_at is null and private.builder_city_visible(p.city)
      and p.source_ref not like 'qa:roy-taipei-game:%'
      and s.expires_at>now()
;
  result_spawns := '[]'::jsonb;
  -- Stable wave-specific shuffles avoid a ring/grid. Retry spacing so one unlucky
  -- early pick does not unnecessarily reduce the count in a narrow public corridor.
  for pass in 0..7 loop
    attempt_spawns := '[]'::jsonb;
    for candidate in select value from jsonb_array_elements(spawn_candidates)
      order by case when pass=7 then (value->>'lat')::double precision
        else private.game_roll((value->>'spawn_id')||':nearby:'||pass) end,value->>'spawn_id'
    loop
      if exists(select 1 from jsonb_array_elements(attempt_spawns) chosen
        where public.distance_m((candidate->>'lat')::double precision,(candidate->>'lng')::double precision,
          (chosen->>'lat')::double precision,(chosen->>'lng')::double precision)<28) then continue;end if;
      attempt_spawns := attempt_spawns || jsonb_build_array(candidate);
      exit when jsonb_array_length(attempt_spawns)>=nearby_target;
    end loop;
    if jsonb_array_length(attempt_spawns)>jsonb_array_length(result_spawns) then result_spawns:=attempt_spawns;end if;
    exit when jsonb_array_length(result_spawns)>=nearby_target;
  end loop;
  -- Choose the wave's batch before hiding caught/exhausted releases.
  -- Removing one must leave a vacancy until the next wave, rather than refill it.
  select coalesce(jsonb_agg(value),'[]'::jsonb) into result_spawns
  from jsonb_array_elements(result_spawns)
  where not (value->>'already_caught')::boolean and (value->>'attempts_left')::integer>0;
  -- Use a conservative longitude bound at the poleward edge of the search.
  -- Shift the bound by a full turn for positions near the antimeridian.
  with bounds as (
    select 5000 / 110000.0 as lat_delta,
      case when abs(p_lat) + 5000 / 110000.0 >= 90 then 180
        else least(180, 5000 / (110000.0 * cos(radians(abs(p_lat) + 5000 / 110000.0))))
      end as lng_delta
  ), nearby as (
    select s.*, public.distance_m(p_lat,p_lng,s.lat,s.lng) as distance
    from public.public_capsule_spots s cross join bounds b
    where s.game_enabled and s.hidden_at is null and private.builder_city_visible(s.city_en)
      and s.lat between p_lat-b.lat_delta and p_lat+b.lat_delta
      and (s.lng between p_lng-b.lng_delta and p_lng+b.lng_delta
        or s.lng between p_lng-b.lng_delta+360 and p_lng+b.lng_delta+360
        or s.lng between p_lng-b.lng_delta-360 and p_lng+b.lng_delta-360)
      and public.distance_m(p_lat,p_lng,s.lat,s.lng)<=5000
  ), shown as (
    select * from nearby where kind='landmark'
    union all
    (select * from nearby where kind='common' order by distance,id limit 200)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'kind',s.kind,'name_zh',s.name_zh,'name_en',s.name_en,
    'city_zh',s.city_zh,'city_en',s.city_en,'place',s.place,
    'lat',s.lat,'lng',s.lng,'scene',s.scene,'photo',s.photo,
    'cooldown_end',case when s.kind='common'
      then (select max(spun_at)+make_interval(secs=>cfg.spin_cooldown_seconds)
        from public.waypost_spins x where x.user_id=auth.uid() and x.waypost_id=s.id)
      else null end)
    || case when s.kind = 'landmark'
      then jsonb_build_object('monument',s.monument,'vessel',s.landmark_vessel,'stamp',s.landmark_stamp)
      else '{}'::jsonb end
    order by s.distance,s.id),'[]'::jsonb) into result_wayposts
  from shown s;
  return jsonb_build_object('spawns',result_spawns || private.quest_spawn_markers(p_lat,p_lng,cfg.action_radius_m),'wayposts',result_wayposts);
end $function$;
revoke all on function public.admin_builder_cities() from public,anon,authenticated,service_role;
grant execute on function public.admin_builder_cities() to authenticated;
revoke all on function public.journey_builder_cities() from public,anon,authenticated,service_role;
grant execute on function public.journey_builder_cities() to authenticated;
revoke all on function public.admin_builder_city_save(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.admin_builder_city_save(text,jsonb) to authenticated;
revoke all on function public.admin_builder_city_status(text,text) from public,anon,authenticated,service_role;
grant execute on function public.admin_builder_city_status(text,text) to authenticated;
revoke all on function public.admin_starter_import(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.admin_starter_import(text,jsonb) to authenticated;
revoke all on function public.admin_starter_review(uuid[],boolean) from public,anon,authenticated,service_role;
grant execute on function public.admin_starter_review(uuid[],boolean) to authenticated;
revoke all on function public.admin_undo(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.admin_undo(bigint,text) to authenticated;

-- PostgREST direct reads of live Wayposts obey the same city gate as game_nearby.
grant execute on function private.builder_city_visible(text) to authenticated;
create policy builder_city_visibility on public.public_capsule_spots as restrictive for select to authenticated
 using(private.builder_city_visible(city_en));
