-- Número de laboratorio único por año calendario (según el año de
-- fecha_recepcion), en los tres informes: el 1234 puede existir en 2025, 2026,
-- 2027…, pero una sola vez por año y por tipo de informe.
-- El número propio sigue siendo UNIQUE sin importar el año.
-- Correr en el SQL editor de Supabase.

-- 0. Verificación previa: si ya hay datos que violan las restricciones de abajo,
--    corta acá sin cambiar nada y muestra qué números están repetidos.
do $$
declare
  dup text;
begin
  select string_agg(format('%s: número propio %s', tabla, numero_propio), '; ')
  into dup
  from (
    select 'report_water' as tabla, numero_propio from public.report_water
    where numero_propio is not null group by numero_propio having count(*) > 1
    union all
    select 'report_food', numero_propio from public.report_food
    where numero_propio is not null group by numero_propio having count(*) > 1
    union all
    select 'report_animal_nutrition', numero_propio from public.report_animal_nutrition
    where numero_propio is not null group by numero_propio having count(*) > 1
  ) d;
  if dup is not null then
    raise exception 'Números propios repetidos, corregirlos antes de seguir: %', dup;
  end if;

  select string_agg(format('%s: número de laboratorio %s en %s', tabla, numero_laboratorio, anio), '; ')
  into dup
  from (
    select 'report_water' as tabla, numero_laboratorio, extract(year from fecha_recepcion) as anio
    from public.report_water
    where numero_laboratorio is not null and fecha_recepcion is not null
    group by 2, 3 having count(*) > 1
    union all
    select 'report_food', numero_laboratorio, extract(year from fecha_recepcion)
    from public.report_food
    where numero_laboratorio is not null and fecha_recepcion is not null
    group by 2, 3 having count(*) > 1
    union all
    select 'report_animal_nutrition', numero_laboratorio, extract(year from fecha_recepcion)
    from public.report_animal_nutrition
    where numero_laboratorio is not null and fecha_recepcion is not null
    group by 2, 3 having count(*) > 1
  ) d;
  if dup is not null then
    raise exception 'Números de laboratorio repetidos en el mismo año, corregirlos antes de seguir: %', dup;
  end if;
end $$;

-- 1. Deshacer el cambio anterior sobre numero propio (por año) y volver a
--    UNIQUE(numero_propio) como estaba.
drop index if exists public.report_water_numero_propio_anio_key;
drop index if exists public.report_food_numero_propio_anio_key;
drop index if exists public.report_animal_nutrition_numero_propio_anio_key;

alter table public.report_water
  add constraint report_water_numero_propio_key unique (numero_propio);
alter table public.report_food
  add constraint report_food_numero_propio_key unique (numero_propio);
alter table public.report_animal_nutrition
  add constraint report_animal_nutrition_numero_propio_key unique (numero_propio);

-- 2. Número de laboratorio único por (numero_laboratorio, año de recepción).
--    Las filas sin número o sin fecha de recepción no se restringen.
--    La app reconoce el error por "numero_laboratorio" en el nombre del índice.
create unique index if not exists report_water_numero_laboratorio_anio_key
  on public.report_water (numero_laboratorio, (extract(year from fecha_recepcion)));

create unique index if not exists report_food_numero_laboratorio_anio_key
  on public.report_food (numero_laboratorio, (extract(year from fecha_recepcion)));

create unique index if not exists report_animal_nutrition_numero_laboratorio_anio_key
  on public.report_animal_nutrition (numero_laboratorio, (extract(year from fecha_recepcion)));
