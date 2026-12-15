-- Anki 덱 패키지(.apkg)로 만든 덱 표시. lib/constants.ts DECK_SOURCES와 같은 값
alter table public.decks drop constraint decks_source_check;
alter table public.decks add constraint decks_source_check
  check (source in ('paste', 'csv', 'xlsx', 'apkg', 'manual', 'clone'));
