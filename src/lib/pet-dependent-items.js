// Per-pet effects for items whose passive changes per pet/skill — the
// same display the Focus Scarf got in the Team Builder's INTERACTIONS
// list (see src/lib/focus-scarf.js and PET_DEPENDENT_ITEMS_RESEARCH.md
// in the project root). Keys are catalogue entry ids (60 pets + 6
// Higher Forms, ids like 'lust-higher-form'); item keys are the
// catalogue item ids (note the '-dungeon' suffix on several). Rows are
// { label, effect } with the pet's real skill/passive name in the
// label. Pets with no row here have no verified per-pet data for that
// item and must show nothing, not a guess.
export const PET_DEPENDENT_EFFECTS = {
  // Parasite Scarf — 64 pets, 124 rows.
  "parasite-scarf": {
    "denial": [
      { label: "S1 Probe", effect: "now hits all enemies" },
      { label: "S2 Sludge Cannon", effect: "now hits all enemies" }
    ],
    "bummer": [
      { label: "S1 Numbskull", effect: "now hits all enemies" },
      { label: "S2 Deflate", effect: "now hits all enemies" }
    ],
    "malice": [
      { label: "S1 Scrape", effect: "now hits all enemies" },
      { label: "S2 Sabotage", effect: "now hits all enemies" }
    ],
    "rancor": [
      { label: "S1 Pincer Strike", effect: "now hits all enemies" },
      { label: "S2 Impaling Stab", effect: "now hits all enemies" }
    ],
    "dauntless": [
      { label: "S1 Flare", effect: "now hits all enemies" }
    ],
    "envy": [
      { label: "S1 Dark Blast", effect: "now hits all enemies" },
      { label: "S2 Gaslight", effect: "now hits all enemies" },
      { label: "S3 Shadowflame", effect: "now hits all enemies" }
    ],
    "anxious": [
      { label: "S1 Poke", effect: "now hits all enemies" },
      { label: "S2 Jitters", effect: "now hits all enemies" },
      { label: "S3 Restless Strike", effect: "now hits all enemies" }
    ],
    "sad": [
      { label: "S1 Water Bolt", effect: "now hits all enemies" },
      { label: "S2 Bubble Blast", effect: "now hits all enemies" },
      { label: "S3 Isolate", effect: "now hits all enemies" }
    ],
    "anger": [
      { label: "S1 Scorching Strike", effect: "now hits all enemies" },
      { label: "S2 Crossfire", effect: "now hits all enemies" }
    ],
    "pain": [
      { label: "S1 Flame Lance", effect: "now hits all enemies" }
    ],
    "spite": [
      { label: "S1 Iron Claw", effect: "now hits all enemies" },
      { label: "S2 Laser", effect: "now hits all enemies" },
      { label: "S3 Backstab", effect: "now hits all enemies" }
    ],
    "lonely": [
      { label: "S1 Soak", effect: "now hits all enemies" },
      { label: "S2 Mend", effect: "now affects all allies" }
    ],
    "paranoia": [
      { label: "S1 Conspiracy Theory", effect: "now hits all enemies" },
      { label: "S2 Sharpen", effect: "now hits all enemies" }
    ],
    "sonder": [
      { label: "S1 Tackle", effect: "now hits all enemies" },
      { label: "S2 Restore", effect: "now affects all allies" }
    ],
    "sanctimony": [
      { label: "S1 Stone Slash", effect: "now hits all enemies" },
      { label: "S2 Earth Blast", effect: "now hits all enemies" }
    ],
    "abandonment": [
      { label: "S1 Cold Shoulder", effect: "now hits all enemies" }
    ],
    "jealous": [
      { label: "S1 Leaf Volley", effect: "now hits all enemies" }
    ],
    "gluttony": [
      { label: "S1 Slash", effect: "now hits all enemies" }
    ],
    "pride": [
      { label: "S1 Pierce", effect: "now hits all enemies" },
      { label: "S2 Steamroll", effect: "now hits all enemies" }
    ],
    "pride-higher-form": [
      { label: "S1 Pierce", effect: "now hits all enemies" },
      { label: "S2 Steamroll", effect: "now hits all enemies" }
    ],
    "lust": [
      { label: "S1 Alloy Burst", effect: "now hits all enemies" },
      { label: "S2 Wrecking Ball", effect: "now hits all enemies" },
      { label: "S3 Blindside", effect: "now hits all enemies" }
    ],
    "lust-higher-form": [
      { label: "S1 Alloy Burst", effect: "now hits all enemies" },
      { label: "S2 Wrecking Ball", effect: "now hits all enemies" },
      { label: "S3 Blindside", effect: "now hits all enemies" }
    ],
    "sloth": [
      { label: "S1 Whack", effect: "now hits all enemies" },
      { label: "S2 Crush", effect: "now hits all enemies" }
    ],
    "sloth-higher-form": [
      { label: "S2 Crush", effect: "now hits all enemies" }
    ],
    "greed": [
      { label: "S1 Firebolt", effect: "now hits all enemies" },
      { label: "S2 Festering Flame", effect: "now hits all enemies" }
    ],
    "greed-higher-form": [
      { label: "S1 Firebolt", effect: "now hits all enemies" },
      { label: "S2 Festering Flame", effect: "now hits all enemies" }
    ],
    "estrangement": [
      { label: "S1 Icebolt", effect: "now hits all enemies" }
    ],
    "estrangement-higher-form": [
      { label: "S1 Icebolt", effect: "now hits all enemies" }
    ],
    "nostalgia": [
      { label: "S1 Bile", effect: "now hits all enemies" }
    ],
    "judgement": [
      { label: "S1 Tail Lash", effect: "now hits all enemies" },
      { label: "S2 Vertical Plummet", effect: "now hits all enemies" }
    ],
    "salty": [
      { label: "S1 Shell Strike", effect: "now hits all enemies" }
    ],
    "sadge": [
      { label: "S1 Icicle", effect: "now hits all enemies" },
      { label: "S2 Snowpocalypse", effect: "now hits all enemies" },
      { label: "Passive Infection", effect: "now hits all enemies" }
    ],
    "down-bad": [
      { label: "S1 Pounce", effect: "now hits all enemies" },
      { label: "S2 Jungle Rush", effect: "now hits all enemies" }
    ],
    "down-bad-higher-form": [
      { label: "S1 Pounce", effect: "now hits all enemies" },
      { label: "S2 Jungle Rush", effect: "now hits all enemies" }
    ],
    "cringe": [
      { label: "S1 Tendril Slap", effect: "now hits all enemies" }
    ],
    "grumpy": [
      { label: "S1 Smack", effect: "now hits all enemies" },
      { label: "S2 Primal Charge", effect: "now hits all enemies" }
    ],
    "curious": [
      { label: "S1 Scratch", effect: "now hits all enemies" },
      { label: "S2 Claw", effect: "now hits all enemies" }
    ],
    "glee": [
      { label: "S1 Mud Blast", effect: "now hits all enemies" },
      { label: "S2 Stone Surge", effect: "now hits all enemies" },
      { label: "S3 Earth Ward", effect: "now affects all allies" }
    ],
    "rejection": [
      { label: "S1 Hydro Gulp", effect: "now hits all enemies" },
      { label: "S2 Rip Current", effect: "now hits all enemies" }
    ],
    "desperate": [
      { label: "S1 Smooth Swipe", effect: "now hits all enemies" },
      { label: "S2 Frantic Lunge", effect: "now hits all enemies" },
      { label: "S3 Chomp", effect: "now hits all enemies" }
    ],
    "defiance": [
      { label: "S1 Tail Spike", effect: "now hits all enemies" },
      { label: "S2 Volcanic Outburst", effect: "now hits all enemies" }
    ],
    "merry": [
      { label: "S1 Rejuvenate", effect: "now affects all allies" }
    ],
    "apathy": [
      { label: "S1 Hoof Strike", effect: "now hits all enemies" },
      { label: "S2 Impale", effect: "now hits all enemies" },
      { label: "S3 Ram", effect: "now hits all enemies" }
    ],
    "disdain": [
      { label: "S1 Corrosive Blast", effect: "now hits all enemies" },
      { label: "S2 Skewer", effect: "now hits all enemies" }
    ],
    "panic": [
      { label: "S1 Peck", effect: "now hits all enemies" },
      { label: "S2 Fireball", effect: "now hits all enemies" }
    ],
    "resistance": [
      { label: "S1 Repurpose", effect: "now hits all enemies" },
      { label: "S2 Geosquash", effect: "now hits all enemies" }
    ],
    "determination": [
      { label: "S1 Flame Gobble", effect: "now hits all enemies" },
      { label: "S2 Unwavering Flame", effect: "now hits all enemies" }
    ],
    "wonder": [
      { label: "S1 Sylvan Pulse", effect: "now hits all enemies" },
      { label: "S2 Big Dream", effect: "now hits all enemies" },
      { label: "S3 Germinate", effect: "now affects all allies" }
    ],
    "mischief": [
      { label: "S1 Thorn Strike", effect: "now hits all enemies" },
      { label: "S2 Ambush", effect: "now hits all enemies" },
      { label: "S3 Copycat", effect: "now hits all enemies" }
    ],
    "persistence": [
      { label: "S1 Neck Slap", effect: "now hits all enemies" },
      { label: "S2 Washout", effect: "now hits all enemies" }
    ],
    "ambition": [
      { label: "S2 Water Blade", effect: "now hits all enemies" }
    ],
    "conviction": [
      { label: "S1 Steel Jaw", effect: "now hits all enemies" }
    ],
    "joy": [
      { label: "S1 Spark", effect: "now hits all enemies" },
      { label: "S2 Cauterize", effect: "now affects all allies" },
      { label: "S3 Flame Enchantment", effect: "now affects all allies" }
    ],
    "wistful": [
      { label: "S1 Gust", effect: "now hits all enemies" }
    ],
    "scorn": [
      { label: "S1 Scathing Slice", effect: "now hits all enemies" }
    ],
    "diligence": [
      { label: "S1 Twin Mandibles", effect: "now hits all enemies" },
      { label: "S3 Acid Burn", effect: "now hits all enemies" }
    ],
    "patience": [
      { label: "S1 Blow Leaf", effect: "now hits all enemies" },
      { label: "S2 Lifeburst", effect: "now affects all allies" }
    ],
    "charity": [
      { label: "S1 Nip", effect: "now hits all enemies" },
      { label: "Passive", effect: "now affects all allies" }
    ],
    "devotion": [
      { label: "S1 Ripclaw", effect: "now hits all enemies" }
    ],
    "kind": [
      { label: "S1 Glimmerbolt", effect: "now hits all enemies" },
      { label: "S2 Guardian's Vigil", effect: "now affects all allies" }
    ],
    "rapture": [
      { label: "S1 Belly Roll", effect: "now hits all enemies" },
      { label: "S2 Big Tooth", effect: "now hits all enemies" },
      { label: "S3 Boom and Bust", effect: "now hits all enemies" }
    ],
    "chastity": [
      { label: "S1 Ribbon Lash", effect: "now hits all enemies" },
      { label: "S2 Sacred Barrier", effect: "now affects all allies" }
    ],
    "temperance": [
      { label: "S1 Cold Snap", effect: "now hits all enemies" },
      { label: "S2 Ice Pop", effect: "now hits all enemies" }
    ],
    "humble": [
      { label: "S2 Gravity Beam", effect: "now hits all enemies" }
    ],
  },
  // Jellyfish Scarf — 64 pets, 64 rows.
  "jellyfish-scarf-dungeon": {
    "denial": [
      { label: "S1 Probe", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "bummer": [
      { label: "S1 Numbskull", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "malice": [
      { label: "S1 Scrape", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "rancor": [
      { label: "S1 Pincer Strike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "dauntless": [
      { label: "S1 Flare", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "envy": [
      { label: "S1 Dark Blast", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "anxious": [
      { label: "S1 Poke", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sad": [
      { label: "S1 Water Bolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "anger": [
      { label: "S1 Scorching Strike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "pain": [
      { label: "S1 Flame Lance", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "spite": [
      { label: "S1 Iron Claw", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "lonely": [
      { label: "S1 Soak", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "paranoia": [
      { label: "S1 Conspiracy Theory", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sonder": [
      { label: "S1 Tackle", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sanctimony": [
      { label: "S1 Stone Slash", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "abandonment": [
      { label: "S1 Cold Shoulder", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "jealous": [
      { label: "S1 Leaf Volley", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "gluttony": [
      { label: "S1 Slash", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "pride": [
      { label: "S1 Pierce", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "pride-higher-form": [
      { label: "S1 Pierce", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "lust": [
      { label: "S1 Alloy Burst", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "lust-higher-form": [
      { label: "S1 Alloy Burst", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sloth": [
      { label: "S1 Whack", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sloth-higher-form": [
      { label: "S2 Crush", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "greed": [
      { label: "S1 Firebolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "greed-higher-form": [
      { label: "S1 Firebolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "estrangement": [
      { label: "S1 Icebolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "estrangement-higher-form": [
      { label: "S1 Icebolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "nostalgia": [
      { label: "S1 Bile", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "judgement": [
      { label: "S1 Tail Lash", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "salty": [
      { label: "S1 Shell Strike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "sadge": [
      { label: "S1 Icicle", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "down-bad": [
      { label: "S1 Pounce", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "down-bad-higher-form": [
      { label: "S1 Pounce", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "cringe": [
      { label: "S1 Tendril Slap", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "grumpy": [
      { label: "S1 Smack", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "curious": [
      { label: "S1 Scratch", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "glee": [
      { label: "S1 Mud Blast", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "rejection": [
      { label: "S1 Hydro Gulp", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "desperate": [
      { label: "S1 Smooth Swipe", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "defiance": [
      { label: "S1 Tail Spike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "merry": [
      { label: "S1 Rejuvenate", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "apathy": [
      { label: "S1 Hoof Strike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "disdain": [
      { label: "S1 Corrosive Blast", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "panic": [
      { label: "S1 Peck", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "resistance": [
      { label: "S1 Repurpose", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "determination": [
      { label: "S1 Flame Gobble", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "wonder": [
      { label: "S1 Sylvan Pulse", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "mischief": [
      { label: "S1 Thorn Strike", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "persistence": [
      { label: "S1 Neck Slap", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "ambition": [
      { label: "S2 Water Blade", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "conviction": [
      { label: "S1 Steel Jaw", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "joy": [
      { label: "S1 Spark", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "wistful": [
      { label: "S1 Gust", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "scorn": [
      { label: "S1 Scathing Slice", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "diligence": [
      { label: "S1 Twin Mandibles", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "patience": [
      { label: "S1 Blow Leaf", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "charity": [
      { label: "S1 Nip", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "devotion": [
      { label: "S1 Ripclaw", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "kind": [
      { label: "S1 Glimmerbolt", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "rapture": [
      { label: "S1 Belly Roll", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "chastity": [
      { label: "S1 Ribbon Lash", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "temperance": [
      { label: "S1 Cold Snap", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
    "humble": [
      { label: "S2 Gravity Beam", effect: "first single-target skill — becomes multi-target (once per battle)" }
    ],
  },
  // Forked Wrap — 10 pets, 11 rows.
  "forked-wrap": {
    "lonely": [
      { label: "S2 Mend", effect: "now affects one additional ally" }
    ],
    "sonder": [
      { label: "S2 Restore", effect: "now affects one additional ally" }
    ],
    "glee": [
      { label: "S3 Earth Ward", effect: "now affects one additional ally" }
    ],
    "merry": [
      { label: "S1 Rejuvenate", effect: "now affects one additional ally" }
    ],
    "wonder": [
      { label: "S3 Germinate", effect: "now affects one additional ally" }
    ],
    "joy": [
      { label: "S2 Cauterize", effect: "now affects one additional ally" },
      { label: "S3 Flame Enchantment", effect: "now affects one additional ally" }
    ],
    "patience": [
      { label: "S2 Lifeburst", effect: "now affects one additional ally" }
    ],
    "charity": [
      { label: "Passive", effect: "now affects one additional ally" }
    ],
    "kind": [
      { label: "S2 Guardian's Vigil", effect: "now affects one additional ally" }
    ],
    "chastity": [
      { label: "S2 Sacred Barrier", effect: "now affects one additional ally" }
    ],
  },
  // Wizard Hat — 23 pets, 29 rows.
  "wizard-hat": {
    "bummer": [
      { label: "S3 Lingering Malaise", effect: "periodic damage +30%" }
    ],
    "malice": [
      { label: "S1 Scrape", effect: "periodic damage +30%" },
      { label: "Rip to Shreds", effect: "periodic damage +30%" }
    ],
    "dauntless": [
      { label: "S1 Flare", effect: "periodic damage +30%" },
      { label: "S3 Mass Ignition", effect: "periodic damage +30%" }
    ],
    "envy": [
      { label: "S3 Shadowflame", effect: "periodic damage +30%" }
    ],
    "sad": [
      { label: "S3 Isolate", effect: "periodic damage +30%" }
    ],
    "paranoia": [
      { label: "Passive Razor Blade Tip", effect: "periodic damage +30%" }
    ],
    "sonder": [
      { label: "S3 Meaning of Life", effect: "periodic healing +30%" }
    ],
    "gluttony": [
      { label: "S1 Slash", effect: "periodic damage +30%" },
      { label: "S3 Lacerate", effect: "periodic damage +30%" }
    ],
    "greed": [
      { label: "S2 Festering Flame", effect: "periodic damage +30%" },
      { label: "S3 Firestorm", effect: "periodic damage +30%" }
    ],
    "greed-higher-form": [
      { label: "S1 Firebolt", effect: "periodic damage +30%" },
      { label: "S3 Firestorm", effect: "periodic damage +30%" }
    ],
    "estrangement": [
      { label: "S2 Ice Breath", effect: "periodic damage +30%" }
    ],
    "estrangement-higher-form": [
      { label: "S2 Ice Breath", effect: "periodic damage +30%" }
    ],
    "nostalgia": [
      { label: "S2 Dissolve", effect: "periodic damage +30%" }
    ],
    "salty": [
      { label: "Passive", effect: "periodic damage +30%" }
    ],
    "sadge": [
      { label: "S3 Latent Misery", effect: "periodic damage +30%" }
    ],
    "curious": [
      { label: "S2 Claw", effect: "periodic damage +30%" }
    ],
    "defiance": [
      { label: "S3 Dragon Breath", effect: "periodic damage +30%" }
    ],
    "panic": [
      { label: "S2 Fireball", effect: "periodic damage +30%" },
      { label: "S3 Going Nuclear", effect: "periodic damage +30%" }
    ],
    "determination": [
      { label: "S2 Unwavering Flame", effect: "periodic damage +30%" }
    ],
    "persistence": [
      { label: "Passive Lifeline", effect: "periodic healing +30%" }
    ],
    "joy": [
      { label: "S2 Cauterize", effect: "periodic healing +30%" }
    ],
    "diligence": [
      { label: "S3 Acid Burn", effect: "periodic damage +30%" }
    ],
    "rapture": [
      { label: "S2 Big Tooth", effect: "periodic damage +30%" }
    ],
  },
  // Wizard Cape — 23 pets, 29 rows.
  "wizard-cape-dungeon": {
    "bummer": [
      { label: "S3 Lingering Malaise", effect: "periodic effect triggers immediately when applied" }
    ],
    "malice": [
      { label: "S1 Scrape", effect: "periodic effect triggers immediately when applied" },
      { label: "Rip to Shreds", effect: "periodic effect triggers immediately when applied" }
    ],
    "dauntless": [
      { label: "S1 Flare", effect: "periodic effect triggers immediately when applied" },
      { label: "S3 Mass Ignition", effect: "periodic effect triggers immediately when applied" }
    ],
    "envy": [
      { label: "S3 Shadowflame", effect: "periodic effect triggers immediately when applied" }
    ],
    "sad": [
      { label: "S3 Isolate", effect: "periodic effect triggers immediately when applied" }
    ],
    "paranoia": [
      { label: "Passive Razor Blade Tip", effect: "periodic effect triggers immediately when applied" }
    ],
    "sonder": [
      { label: "S3 Meaning of Life", effect: "periodic effect triggers immediately when applied" }
    ],
    "gluttony": [
      { label: "S1 Slash", effect: "periodic effect triggers immediately when applied" },
      { label: "S3 Lacerate", effect: "periodic effect triggers immediately when applied" }
    ],
    "greed": [
      { label: "S2 Festering Flame", effect: "periodic effect triggers immediately when applied" },
      { label: "S3 Firestorm", effect: "periodic effect triggers immediately when applied" }
    ],
    "greed-higher-form": [
      { label: "S1 Firebolt", effect: "periodic effect triggers immediately when applied" },
      { label: "S3 Firestorm", effect: "periodic effect triggers immediately when applied" }
    ],
    "estrangement": [
      { label: "S2 Ice Breath", effect: "periodic effect triggers immediately when applied" }
    ],
    "estrangement-higher-form": [
      { label: "S2 Ice Breath", effect: "periodic effect triggers immediately when applied" }
    ],
    "nostalgia": [
      { label: "S2 Dissolve", effect: "periodic effect triggers immediately when applied" }
    ],
    "salty": [
      { label: "Passive", effect: "periodic effect triggers immediately when applied" }
    ],
    "sadge": [
      { label: "S3 Latent Misery", effect: "periodic effect triggers immediately when applied" }
    ],
    "curious": [
      { label: "S2 Claw", effect: "periodic effect triggers immediately when applied" }
    ],
    "defiance": [
      { label: "S3 Dragon Breath", effect: "periodic effect triggers immediately when applied" }
    ],
    "panic": [
      { label: "S2 Fireball", effect: "periodic effect triggers immediately when applied" },
      { label: "S3 Going Nuclear", effect: "periodic effect triggers immediately when applied" }
    ],
    "determination": [
      { label: "S2 Unwavering Flame", effect: "periodic effect triggers immediately when applied" }
    ],
    "persistence": [
      { label: "Passive Lifeline", effect: "periodic effect triggers immediately when applied" }
    ],
    "joy": [
      { label: "S2 Cauterize", effect: "periodic effect triggers immediately when applied" }
    ],
    "diligence": [
      { label: "S3 Acid Burn", effect: "periodic effect triggers immediately when applied" }
    ],
    "rapture": [
      { label: "S2 Big Tooth", effect: "periodic effect triggers immediately when applied" }
    ],
  },
  // Ice Cream Hat — 20 pets, 26 rows.
  "ice-cream-hat-dungeon": {
    "lonely": [
      { label: "S2 Mend", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "sonder": [
      { label: "S2 Restore", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "S3 Meaning of Life", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "pride": [
      { label: "Passive Hero's Radiance", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "pride-higher-form": [
      { label: "Passive Hero's Radiance", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "estrangement-higher-form": [
      { label: "S1 Icebolt", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "nostalgia": [
      { label: "Passive", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "cringe": [
      { label: "S2 Watermelon Seed", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "Passive", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "rejection": [
      { label: "S1 Hydro Gulp", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "Passive Floor Cleaner", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "merry": [
      { label: "S1 Rejuvenate", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "determination": [
      { label: "S1 Flame Gobble", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "wonder": [
      { label: "S3 Germinate", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "persistence": [
      { label: "S3 Whirlpool", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "Passive Lifeline", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "joy": [
      { label: "S2 Cauterize", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "diligence": [
      { label: "S2 Feeding Frenzy", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "patience": [
      { label: "S1 Blow Leaf", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "S2 Lifeburst", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "charity": [
      { label: "S1 Nip", effect: "healing also deals damage to a random enemy, based on the amount healed" },
      { label: "S3 Flamebud", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "petulance": [
      { label: "S2 Recharge", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "devotion": [
      { label: "S3 Vow of Courage", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "chastity": [
      { label: "S3 Crimson Tithe", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
    "temperance": [
      { label: "S3 Tidal Reclamation", effect: "healing also deals damage to a random enemy, based on the amount healed" }
    ],
  },
  // Icy Tiara — 12 pets, 13 rows.
  "ice-tiara": {
    "lonely": [
      { label: "S2 Mend", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "sonder": [
      { label: "S2 Restore", effect: "healing an ally increases their next attack damage by 20%" },
      { label: "S3 Meaning of Life", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "pride": [
      { label: "Passive Hero's Radiance", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "pride-higher-form": [
      { label: "Passive Hero's Radiance", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "nostalgia": [
      { label: "Passive", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "cringe": [
      { label: "Passive", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "merry": [
      { label: "S1 Rejuvenate", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "wonder": [
      { label: "S3 Germinate", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "persistence": [
      { label: "S3 Whirlpool", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "joy": [
      { label: "S2 Cauterize", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "patience": [
      { label: "S2 Lifeburst", effect: "healing an ally increases their next attack damage by 20%" }
    ],
    "chastity": [
      { label: "S3 Crimson Tithe", effect: "healing an ally increases their next attack damage by 20%" }
    ],
  },
  // Lemon Dolphin Float — 41 pets, 58 rows.
  "lemon-dolphin-float-dungeon": {
    "denial": [
      { label: "S1 Probe", effect: "applying Healing Down deals damage based on the enemy's max HP" },
      { label: "S2 Sludge Cannon", effect: "applying Attack Down deals damage based on the enemy's max HP" },
      { label: "S3 Quicksand", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "bummer": [
      { label: "S2 Deflate", effect: "applying Defense Down deals damage based on the enemy's max HP" },
      { label: "S3 Lingering Malaise", effect: "applying a debuff deals damage based on the enemy's max HP" }
    ],
    "malice": [
      { label: "S1 Scrape", effect: "applying Bleed deals damage based on the enemy's max HP" },
      { label: "S2 Sabotage", effect: "applying Defense Down deals damage based on the enemy's max HP" },
      { label: "Rip to Shreds", effect: "applying Bleed deals damage based on the enemy's max HP" },
      { label: "S3A Tear Asunder", effect: "applying Defense Down deals damage based on the enemy's max HP" }
    ],
    "dauntless": [
      { label: "S1 Flare", effect: "applying Burn deals damage based on the enemy's max HP" },
      { label: "S3 Mass Ignition", effect: "applying Burn deals damage based on the enemy's max HP" }
    ],
    "envy": [
      { label: "S3 Shadowflame", effect: "applying Burn deals damage based on the enemy's max HP" }
    ],
    "anxious": [
      { label: "S3 Restless Strike", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "sad": [
      { label: "S2 Bubble Blast", effect: "applying Attack Down deals damage based on the enemy's max HP" },
      { label: "S3 Isolate", effect: "applying Defense Down deals damage based on the enemy's max HP" }
    ],
    "pain": [
      { label: "S1 Flame Lance", effect: "applying Attack Down deals damage based on the enemy's max HP" }
    ],
    "spite": [
      { label: "S2 Laser", effect: "applying Healing Down deals damage based on the enemy's max HP" }
    ],
    "paranoia": [
      { label: "Passive Razor Blade Tip", effect: "applying Bleed deals damage based on the enemy's max HP" }
    ],
    "sanctimony": [
      { label: "S2 Earth Blast", effect: "applying Healing Down deals damage based on the enemy's max HP" },
      { label: "S3 Fracture", effect: "applying Defense Down deals damage based on the enemy's max HP" }
    ],
    "abandonment": [
      { label: "S1 Cold Shoulder", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "gluttony": [
      { label: "S1 Slash", effect: "applying Bleed deals damage based on the enemy's max HP" },
      { label: "S3 Lacerate", effect: "applying Bleed deals damage based on the enemy's max HP" },
      { label: "Passive", effect: "applying Brittle deals damage based on the enemy's max HP" }
    ],
    "sloth": [
      { label: "S3 Shockwave", effect: "applying Stun deals damage based on the enemy's max HP" }
    ],
    "sloth-higher-form": [
      { label: "S3 Shockwave", effect: "applying Stun deals damage based on the enemy's max HP" }
    ],
    "greed": [
      { label: "S2 Festering Flame", effect: "applying Burn deals damage based on the enemy's max HP" },
      { label: "S3 Firestorm", effect: "applying Burn, Defense Down deals damage based on the enemy's max HP" }
    ],
    "greed-higher-form": [
      { label: "S1 Firebolt", effect: "applying Burn deals damage based on the enemy's max HP" },
      { label: "S3 Firestorm", effect: "applying Burn, Defense Down, Brittle deals damage based on the enemy's max HP" }
    ],
    "estrangement": [
      { label: "S2 Ice Breath", effect: "applying Burn deals damage based on the enemy's max HP" },
      { label: "S3 Draconic Roar", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "estrangement-higher-form": [
      { label: "S2 Ice Breath", effect: "applying Burn deals damage based on the enemy's max HP" },
      { label: "S3 Draconic Roar", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "nostalgia": [
      { label: "S2 Dissolve", effect: "applying a debuff deals damage based on the enemy's max HP" }
    ],
    "judgement": [
      { label: "S2 Vertical Plummet", effect: "applying Stun deals damage based on the enemy's max HP" }
    ],
    "salty": [
      { label: "Passive", effect: "applying Bleed deals damage based on the enemy's max HP" }
    ],
    "sadge": [
      { label: "S3 Latent Misery", effect: "applying a debuff deals damage based on the enemy's max HP" }
    ],
    "cringe": [
      { label: "S3 Constricting Vines", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "grumpy": [
      { label: "S2 Primal Charge", effect: "applying Brittle deals damage based on the enemy's max HP" }
    ],
    "curious": [
      { label: "S2 Claw", effect: "applying Bleed deals damage based on the enemy's max HP" }
    ],
    "glee": [
      { label: "S2 Stone Surge", effect: "applying Attack Down deals damage based on the enemy's max HP" }
    ],
    "rejection": [
      { label: "S2 Rip Current", effect: "applying Stun deals damage based on the enemy's max HP" }
    ],
    "defiance": [
      { label: "S3 Dragon Breath", effect: "applying Burn, Attack Down deals damage based on the enemy's max HP" }
    ],
    "apathy": [
      { label: "S1 Hoof Strike", effect: "applying Defense Down deals damage based on the enemy's max HP" },
      { label: "S3 Ram", effect: "applying Stun deals damage based on the enemy's max HP" }
    ],
    "disdain": [
      { label: "S3 Toxify", effect: "applying Healing Down deals damage based on the enemy's max HP" }
    ],
    "panic": [
      { label: "S2 Fireball", effect: "applying Burn, Speed Down deals damage based on the enemy's max HP" },
      { label: "S3 Going Nuclear", effect: "applying Burn, Speed Down deals damage based on the enemy's max HP" }
    ],
    "determination": [
      { label: "S2 Unwavering Flame", effect: "applying Burn deals damage based on the enemy's max HP" }
    ],
    "mischief": [
      { label: "S2 Ambush", effect: "applying Stun, Defense Down, Brittle deals damage based on the enemy's max HP" }
    ],
    "persistence": [
      { label: "S2 Washout", effect: "applying Attack Down deals damage based on the enemy's max HP" }
    ],
    "ambition": [
      { label: "S1 Undertow", effect: "applying Defense Down deals damage based on the enemy's max HP" }
    ],
    "scorn": [
      { label: "S1 Scathing Slice", effect: "applying Speed Down deals damage based on the enemy's max HP" }
    ],
    "diligence": [
      { label: "S3 Acid Burn", effect: "applying Burn deals damage based on the enemy's max HP" }
    ],
    "devotion": [
      { label: "S2 Vow of Reckoning", effect: "applying Brittle deals damage based on the enemy's max HP" }
    ],
    "rapture": [
      { label: "S2 Big Tooth", effect: "applying Bleed deals damage based on the enemy's max HP" }
    ],
    "chastity": [
      { label: "S3 Crimson Tithe", effect: "applying a debuff deals damage based on the enemy's max HP" }
    ],
  },
}

// Per-pet effect rows for one equipped item on one team pet (a
// collectionEntries entry, so Higher Forms carry their HF kit).
// Returns null when the item has no per-pet table or the pet has no
// rows in it — the caller shows nothing, never a guess.
export function petDependentEffects(itemId, pet) {
  if (!itemId || !pet) return null
  const table = PET_DEPENDENT_EFFECTS[itemId]
  if (!table) return null
  const rows = table[pet.id]
  return rows && rows.length ? rows : null
}
