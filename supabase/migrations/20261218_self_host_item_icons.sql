-- Self-host item icons — point the 52 formerly externally-hosted item
-- image_urls at the self-hosted /items/<id>.png files (already on GitHub
-- after the parent uploads the new PNGs via the web UI).
-- Run in the Supabase SQL Editor for project ewcqmkjkvborcvsryyxk.
-- The site reads the bundled catalogue.json, so this only keeps the DB
-- in sync; the live site does not depend on it.

UPDATE public.entries SET image_url = '/items/shiitake-mushroom.png' WHERE id = 'shiitake-mushroom'; -- Shitake Mushroom
UPDATE public.entries SET image_url = '/items/bee-antennae.png' WHERE id = 'bee-antennae'; -- Bee Antennae
UPDATE public.entries SET image_url = '/items/bat-headband.png' WHERE id = 'bat-headband'; -- Bat Headband
UPDATE public.entries SET image_url = '/items/ruby-hair-ribbon.png' WHERE id = 'ruby-hair-ribbon'; -- Ruby Hair Bow
UPDATE public.entries SET image_url = '/items/poison-mushroom.png' WHERE id = 'poison-mushroom'; -- Death Cap Mushroom
UPDATE public.entries SET image_url = '/items/baseball-cap.png' WHERE id = 'baseball-cap'; -- Baseball Cap
UPDATE public.entries SET image_url = '/items/backwards-cap.png' WHERE id = 'backwards-cap'; -- Backwards Cap
UPDATE public.entries SET image_url = '/items/red-ribbon-scarf.png' WHERE id = 'red-ribbon-scarf'; -- Red Ribbon Scarf
UPDATE public.entries SET image_url = '/items/blue-ribbon-scarf.png' WHERE id = 'blue-ribbon-scarf'; -- Blue Ribbon Scarf
UPDATE public.entries SET image_url = '/items/green-ribbon-scarf.png' WHERE id = 'green-ribbon-scarf'; -- Green Ribbon Scarf
UPDATE public.entries SET image_url = '/items/lavender-ribbon-scarf.png' WHERE id = 'lavender-ribbon-scarf'; -- Lavender Ribbon Scarf
UPDATE public.entries SET image_url = '/items/blue-butterfly-chain.png' WHERE id = 'blue-butterfly-chain'; -- Blue Butterfly Chain
UPDATE public.entries SET image_url = '/items/platinum-diamond-necklace.png' WHERE id = 'platinum-diamond-necklace'; -- Platinum Diamond Necklace
UPDATE public.entries SET image_url = '/items/wine-ribbon-scarf.png' WHERE id = 'wine-ribbon-scarf'; -- Maroon Ribbon Scarf
UPDATE public.entries SET image_url = '/items/top-hat-epic.png' WHERE id = 'top-hat-epic'; -- Top Hat
UPDATE public.entries SET image_url = '/items/cowboy-hat.png' WHERE id = 'cowboy-hat'; -- Cowboy Hat
UPDATE public.entries SET image_url = '/items/coral-sun-hat.png' WHERE id = 'coral-sun-hat'; -- Coral Sun Hat
UPDATE public.entries SET image_url = '/items/warm-pink-scarf.png' WHERE id = 'warm-pink-scarf'; -- Warm Pink Scarf
UPDATE public.entries SET image_url = '/items/cowboy-scarf.png' WHERE id = 'cowboy-scarf'; -- Cowboy Scarf
UPDATE public.entries SET image_url = '/items/orange-butterfly-chain.png' WHERE id = 'orange-butterfly-chain'; -- Orange Butterfly Chain
UPDATE public.entries SET image_url = '/items/gold-diamond-necklace.png' WHERE id = 'gold-diamond-necklace'; -- Gold Diamond Necklace
UPDATE public.entries SET image_url = '/items/black-spike-necklace.png' WHERE id = 'black-spike-necklace'; -- Black Spiked Collar
UPDATE public.entries SET image_url = '/items/pink-spike-necklace.png' WHERE id = 'pink-spike-necklace'; -- Pink Spiked Collar
UPDATE public.entries SET image_url = '/items/cake-hat.png' WHERE id = 'cake-hat'; -- Cake Hat
UPDATE public.entries SET image_url = '/items/wizard-hat.png' WHERE id = 'wizard-hat'; -- Wizard Hat
UPDATE public.entries SET image_url = '/items/red-horns.png' WHERE id = 'red-horns'; -- Red Horns
UPDATE public.entries SET image_url = '/items/ice-cream-hat-dungeon.png' WHERE id = 'ice-cream-hat-dungeon'; -- Ice Cream Hat
UPDATE public.entries SET image_url = '/items/ice-tiara.png' WHERE id = 'ice-tiara'; -- Icy Tiara
UPDATE public.entries SET image_url = '/items/special-top-hat-dungeon.png' WHERE id = 'special-top-hat-dungeon'; -- Special Top Hat
UPDATE public.entries SET image_url = '/items/plunger-hat.png' WHERE id = 'plunger-hat'; -- Plunger Hat
UPDATE public.entries SET image_url = '/items/sorrow-scarf-dungeon.png' WHERE id = 'sorrow-scarf-dungeon'; -- Sorrow Scarf
UPDATE public.entries SET image_url = '/items/anger-scarf.png' WHERE id = 'anger-scarf'; -- Angry Scarf
UPDATE public.entries SET image_url = '/items/envy-scarf.png' WHERE id = 'envy-scarf'; -- Envious Scarf
UPDATE public.entries SET image_url = '/items/paisley-cowboy-scarf-dungeon.png' WHERE id = 'paisley-cowboy-scarf-dungeon'; -- Paisley Cowboy Scarf
UPDATE public.entries SET image_url = '/items/watermelon-piercing-collar.png' WHERE id = 'watermelon-piercing-collar'; -- Watermelon Spiked Collar
UPDATE public.entries SET image_url = '/items/spider-necklace-dungeon.png' WHERE id = 'spider-necklace-dungeon'; -- Spider Necklace
UPDATE public.entries SET image_url = '/items/bubblegum-scarf-dungeon.png' WHERE id = 'bubblegum-scarf-dungeon'; -- Bubblegum Scarf
UPDATE public.entries SET image_url = '/items/jellyfish-scarf-dungeon.png' WHERE id = 'jellyfish-scarf-dungeon'; -- Jellyfish Scarf
UPDATE public.entries SET image_url = '/items/prince-collar-dungeon.png' WHERE id = 'prince-collar-dungeon'; -- Prince's Collar
UPDATE public.entries SET image_url = '/items/blue-tie-dungeon.png' WHERE id = 'blue-tie-dungeon'; -- Blue Tie
UPDATE public.entries SET image_url = '/items/ghost-scarf.png' WHERE id = 'ghost-scarf'; -- Ghostly Scarf
UPDATE public.entries SET image_url = '/items/black-cat-scarf.png' WHERE id = 'black-cat-scarf'; -- Black Cat Scarf
UPDATE public.entries SET image_url = '/items/golden-rabbit-scarf.png' WHERE id = 'golden-rabbit-scarf'; -- Golden Rabbit Scarf
UPDATE public.entries SET image_url = '/items/alkali-alienation-scarf.png' WHERE id = 'alkali-alienation-scarf'; -- Alkaline Estrangement Scarf
UPDATE public.entries SET image_url = '/items/doge-scarf.png' WHERE id = 'doge-scarf'; -- Doge Scarf
UPDATE public.entries SET image_url = '/items/laser-chicken-hat.png' WHERE id = 'laser-chicken-hat'; -- Laser Chicken Hat
UPDATE public.entries SET image_url = '/items/lonely-hat.png' WHERE id = 'lonely-hat'; -- Lonely Hat
UPDATE public.entries SET image_url = '/items/parasite-scarf.png' WHERE id = 'parasite-scarf'; -- Parasite Scarf
UPDATE public.entries SET image_url = '/items/pearl-cloche-hat.png' WHERE id = 'pearl-cloche-hat'; -- Pearl Cloche Hat
UPDATE public.entries SET image_url = '/items/pinwheel-hat.png' WHERE id = 'pinwheel-hat'; -- Pinwheel Hat
UPDATE public.entries SET image_url = '/items/squid-hat.png' WHERE id = 'squid-hat'; -- Squid Hat
UPDATE public.entries SET image_url = '/items/unicorn-horn.png' WHERE id = 'unicorn-horn'; -- Unicorn Horn

-- Verify: SELECT count(*) FROM public.entries WHERE category='item' AND image_url LIKE 'http%'; -- expect 0 for catalogue items