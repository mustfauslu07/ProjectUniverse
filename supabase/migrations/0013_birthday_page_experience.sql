-- Add the Birthday Page presentation without changing existing universe content.
alter table public.universes
  drop constraint if exists universes_experience_check;

alter table public.universes
  add constraint universes_experience_check
  check (experience in (
    'cosmic-timeline',
    'cinematic-story',
    'memory-journal',
    'birthday-page'
  ));