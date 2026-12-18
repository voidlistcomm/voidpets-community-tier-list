# Base tiers — from user tier-list screenshots, Dec 18, 2026

Source files: `~/workspace/user/files/35819_32_y0ub.png` (base pets),
`35820_31_emf6.png` (Higher Form pets), `35821_30_ns3v.png` (items, icons only).
SSS/SS both map to S (site tiers are S/A/B/C/D only). `base_tier` lives on
entries in `src/data/catalogue.json`; `communityTier()` in `src/App.jsx`
returns `base_tier` when an entry has zero community votes, plurality vote
otherwise. Higher Form tiers are in `HF_BASE_TIER` in App.jsx (they differ
from the base pets' tiers — e.g. base Lust is unranked/B, HigherForm Lust is S).

## Base pets (28 ranked; other 32 base pets left at B)
- S: Merry, Sad, Apathy, Resistance, Panic, Determination
- A: Abandonment, Sonder, Joy, Spite, Paranoia, Conviction, Anxious, Cringe
- B: Sadge, Sanctimony, Anger, Wistful, Wonder
- C: Lonely, Grumpy, Salty, Envy, Desperate
- D: Glee, Pain, Judgement, Curious
- Unranked (B): Ambition, Bummer, Charity, Chastity, Dauntless, Defiance,
  Denial, Devotion, Diligence, Disdain, Down Bad, Estrangement, Gluttony,
  Greed, Humble, Jealous, Kind, Lust, Malice, Mischief, Nostalgia, Patience,
  Persistence, Petulance, Pride, Rancor, Rapture, Rejection, Scorn, Sloth,
  Temperance, Wrath

## Higher Forms (6)
- S: Lust, Greed, Down Bad, Sloth
- A: Pride, Estrangement
- (SS duplicate Lust tile in the HF image ignored; non-Uber pets in that
  image ignored — only the 6 Uber HFs exist on the site.)

## Items (21 confidently identified of 46 tiles; SSS/SS/S/A/B/C/D = 2/2/6/16/11/6/3)
- S: Laser Chicken Hat, Jellyfish Scarf, Plunger Hat, Cake Hat, Golden Halo
- A: Top Hat, Rainbow Party Hat, Ice Cream Hat, Pirate Hat, Wizard Hat,
  Purple Beanie, Doge Scarf, Blue Tie, Checkered Scarf
- B: Red Horns, Spider Necklace, Wizard Cape, Felt Fedora
- C: Chef Hat, Unicorn Horn
- D: Pinwheel Hat
- Unidentified (25, by row/position — do not guess, most are near-identical scarves):
  SSS1 red fish-like creature (Head), SSS2 white shark/dolphin head (Head),
  SS1 black worm with single white eye (Head),
  S3 teal scarf with round/circle ends (Neck), S4 teal/blue long wavy scarf (Neck),
  A-row1 #2 pink/red ribbon scarf, #5 pale yellow/white scarf, #6 brown tall hat,
  #8 pink dotted scarf; A-row2 #1 purple band with fleur-de-lis, #4 white tiara,
  #8 dark purple/black scarf;
  B-row1 #2 black curved headband, #3 pale pink scarf, #4 red paisley bandana/scarf,
  #5 blue ribbon scarf, #7 pink scarf with bow; B-row2 #1 orange/tan rounded hat,
  #2 pink/purple rounded hat;
  C #1 grey hair tuft, #2 purple ribbon scarf, #3 teal scarf,
  #6 red/white toothy mouth (Neck);
  D #1 white spiky crown, #2 pink scarf.
