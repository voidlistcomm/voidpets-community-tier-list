-- 06_remove_common_items_dec18.sql — Axe the "Other items" / Common category, Dec 18, 2026
-- NOT RUN. Run in the Supabase dashboard SQL editor, signed in as voidlistcomm,
-- AFTER reviewing. The 10 Common items were removed from the local catalogue
-- (src/data/catalogue.json, now 180 entries) and from the App.jsx item tabs
-- (no 'items-other' tab any more — only Legendary+Uber and Epic&Rare).
-- This file deletes the same 10 rows from the live DB (public.entries).
-- Idempotent: DELETEs are keyed by id.
DELETE FROM public.entries WHERE id IN (
  'leaf',
  'cosmos-flower',
  'pink-dandelion',
  'dandelion',
  'amanita-mushroom',
  'retro-pink-flower-necklace',
  'red-bow-tie',
  'peach-dolphin-float',
  'turquoise-heart-necklace',
  'daisy-chain'
);
-- Verification (run after the DELETE):
-- SELECT count(*) FROM public.entries; -- expect 180
-- SELECT count(*) FROM public.entries WHERE category='item'; -- expect 120
-- SELECT count(*) FROM public.entries WHERE rarity='Common'; -- expect 0
-- SELECT rarity, count(*) FROM public.entries WHERE category='item' GROUP BY rarity;
-- -- expect Legendary 57, Uber 7, Epic 28, Rare 28
