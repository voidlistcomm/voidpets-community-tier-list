# Item icon SQL updates — Dec 18, 2026 (NOT RUN)

Local catalogue now points 22 items at self-hosted crops in `public/items/`
(`image_url` = `/items/<id>.png`). The live DB still has the old image_url
values (or none) for these items. None of the 22 has an image_url in
`supabase/seeds/03_item_data.sql`, so they are not covered by any seed file —
run the UPDATEs below in the Supabase dashboard SQL editor as voidlistcomm
after the 04/05 cleanup, or fold them into the next SQL run. Do NOT run 03b.

```sql
UPDATE public.entries SET image_url = '/items/rainbow-party-hat-dungeon.png' WHERE id = 'rainbow-party-hat-dungeon';
UPDATE public.entries SET image_url = '/items/pirate-hat-dungeon.png' WHERE id = 'pirate-hat-dungeon';
UPDATE public.entries SET image_url = '/items/checkered-scarf-dungeon.png' WHERE id = 'checkered-scarf-dungeon';
UPDATE public.entries SET image_url = '/items/wizard-cape-dungeon.png' WHERE id = 'wizard-cape-dungeon';
UPDATE public.entries SET image_url = '/items/felt-fedora.png' WHERE id = 'felt-fedora';
UPDATE public.entries SET image_url = '/items/chef-hat.png' WHERE id = 'chef-hat';
UPDATE public.entries SET image_url = '/items/stress-ball.png' WHERE id = 'stress-ball';
UPDATE public.entries SET image_url = '/items/soft-dumbbell.png' WHERE id = 'soft-dumbbell';
UPDATE public.entries SET image_url = '/items/iced-coffee.png' WHERE id = 'iced-coffee';
UPDATE public.entries SET image_url = '/items/lychee-candle.png' WHERE id = 'lychee-candle';
UPDATE public.entries SET image_url = '/items/gua-sha.png' WHERE id = 'gua-sha';
UPDATE public.entries SET image_url = '/items/fluffy-pillow.png' WHERE id = 'fluffy-pillow';
UPDATE public.entries SET image_url = '/items/fuzzy-gloves.png' WHERE id = 'fuzzy-gloves';
UPDATE public.entries SET image_url = '/items/leather-diary.png' WHERE id = 'leather-diary';
UPDATE public.entries SET image_url = '/items/spider-hat.png' WHERE id = 'spider-hat';
UPDATE public.entries SET image_url = '/items/insulated-mug.png' WHERE id = 'insulated-mug';
UPDATE public.entries SET image_url = '/items/matcha-latte.png' WHERE id = 'matcha-latte';
UPDATE public.entries SET image_url = '/items/yoga-mat.png' WHERE id = 'yoga-mat';
UPDATE public.entries SET image_url = '/items/weighted-blanket.png' WHERE id = 'weighted-blanket';
UPDATE public.entries SET image_url = '/items/purple-beanie.png' WHERE id = 'purple-beanie';
UPDATE public.entries SET image_url = '/items/red-hat.png' WHERE id = 'red-hat';
UPDATE public.entries SET image_url = '/items/cherry-blossom-crown.png' WHERE id = 'cherry-blossom-crown';
```

Note: local image paths only work on the live site once the `public/items/`
files are pushed to GitHub and Vercel redeploys. The 21 other confidently
identified crops saved in `public/items/` (e.g. parasite-scarf, doge-scarf,
laser-chicken-hat) were NOT wired because those items already have an image —
see the parent report for the full list.
UPDATE public.entries SET image_url = '/items/adventure-buddy-hat.png' WHERE id = 'adventure-buddy-hat';
