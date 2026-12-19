-- Halica_ profile row (Dec 19, 2026)
-- Auth user halica@voidpetstierlist.com, created in the Supabase dashboard.
-- Username halica_, floor 4880 (her floor from Discord). Email can be swapped
-- to her real email later so she can sign in and edit her own comments/votes.
INSERT INTO public.profiles (id, username, display_name, floor)
VALUES ('2441e489-198a-4fc6-9ef8-6687c1561162', 'halica_', 'Halica_', 4880)
ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, display_name = EXCLUDED.display_name, floor = EXCLUDED.floor;
