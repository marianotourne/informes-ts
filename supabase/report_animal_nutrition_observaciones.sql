-- Agrega Observaciones al informe de Nutrición animal (igual que report_food.observaciones).
-- Correr en el SQL editor de Supabase.
alter table public.report_animal_nutrition
  add column if not exists observaciones text;
