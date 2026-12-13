// Ember Banner Tactics — unit classes, weapons, abilities and terrain rules.
// Every number the combat forecast uses lives here, so the preview the player
// reads and the maths the enemy AI scores with can never drift apart.

export const CLASSES = {
  knight: {
    id: 'knight', name: 'Banner Knight', short: 'Knight', glyph: 'shield',
    hp: 37, atk: 11, def: 5, spd: 5, move: 4, range: [1, 1], hit: 92, crit: 5,
    weapon: 'Oathblade', magic: false,
    ability: { id: 'rally', name: 'Rally the Banner', cooldown: 3, kind: 'rally',
      blurb: 'Allies within 2 tiles gain +15 Hit and +2 Def until the next round.' },
    blurb: 'Armoured anchor. Holds a choke point and makes everyone near the banner braver.',
  },
  lancer: {
    id: 'lancer', name: 'Dawn Lancer', short: 'Lancer', glyph: 'spear',
    hp: 27, atk: 10, def: 3, spd: 9, move: 6, range: [1, 1], hit: 90, crit: 15,
    weapon: 'Sunspike', magic: false,
    ability: { id: 'pierce', name: 'Piercing Charge', cooldown: 2, kind: 'pierce',
      blurb: 'A strike that ignores cover and terrain Defence, and doubles the flanking bonus.' },
    blurb: 'Fastest feet on the field. Circles behind a foe so the flank bonus does the killing.',
  },
  archer: {
    id: 'archer', name: 'Ember Archer', short: 'Archer', glyph: 'bow',
    hp: 25, atk: 10, def: 2, spd: 8, move: 5, range: [2, 3], hit: 88, crit: 12,
    weapon: 'Ashwood Bow', magic: false,
    ability: { id: 'volley', name: 'Ember Volley', cooldown: 3, kind: 'volley',
      blurb: 'Rain arrows on a 3×3 patch up to 3 tiles away: 65% damage to every foe inside, no counter.' },
    blurb: 'Deadly from a hilltop, helpless up close — the bow cannot answer an adjacent foe.',
  },
  mage: {
    id: 'mage', name: 'Cinder Mage', short: 'Mage', glyph: 'flame',
    hp: 24, atk: 12, def: 1, spd: 6, move: 4, range: [1, 2], hit: 86, crit: 8,
    weapon: 'Cinderbrand', magic: true,
    ability: { id: 'nova', name: 'Cinder Nova', cooldown: 3, kind: 'nova',
      blurb: 'A cross of fire up to 2 tiles away: full damage to the centre, half to the arms, and Burning.' },
    blurb: 'Magic ignores armour, so brutes melt — but one clean hit folds her in half.',
  },
  mender: {
    id: 'mender', name: 'Rune Mender', short: 'Mender', glyph: 'rune',
    hp: 24, atk: 7, def: 2, spd: 7, move: 5, range: [1, 2], hit: 85, crit: 0,
    weapon: 'Rune Sling', magic: true,
    ability: { id: 'mend', name: 'Mend Wounds', cooldown: 1, kind: 'mend',
      blurb: 'Restore 12 HP to an ally within 2 tiles and wash away Burning.' },
    blurb: 'Keeps the line standing. A healed knight is worth two fresh recruits.',
  },
  raider: {
    id: 'raider', name: 'Ash Raider', short: 'Raider', glyph: 'axe',
    hp: 26, atk: 10, def: 2, spd: 7, move: 5, range: [1, 1], hit: 86, crit: 8,
    weapon: 'Notched Axe', magic: false,
    ability: { id: 'frenzy', name: 'Ash Frenzy', cooldown: 3, kind: 'frenzy',
      blurb: '+4 Atk and −2 Def until the next round. Raiders rarely think twice.' },
    blurb: 'Quick, reckless, and first through any gap you leave open.',
  },
  hollow: {
    id: 'hollow', name: 'Hollow Archer', short: 'Hollow', glyph: 'bow',
    hp: 21, atk: 9, def: 1, spd: 7, move: 4, range: [2, 3], hit: 84, crit: 10,
    weapon: 'Bone Bow', magic: false,
    ability: { id: 'volley', name: 'Grave Volley', cooldown: 3, kind: 'volley',
      blurb: 'Arrows fall on a 3×3 patch: 65% damage, no counter.' },
    blurb: 'It aims from the treeline and never blinks, because it cannot.',
  },
  brute: {
    id: 'brute', name: 'Cinder Brute', short: 'Brute', glyph: 'club',
    hp: 42, atk: 13, def: 6, spd: 3, move: 3, range: [1, 1], hit: 80, crit: 5,
    weapon: 'Furnace Maul', magic: false,
    ability: { id: 'slam', name: 'Furnace Slam', cooldown: 3, kind: 'slam',
      blurb: 'Hits the target and every foe beside it for half damage, and sets them Burning.' },
    blurb: 'A walking furnace door. Bring magic, flanks, or a very long afternoon.',
  },
  hexer: {
    id: 'hexer', name: 'Pale Hexer', short: 'Hexer', glyph: 'hex',
    hp: 21, atk: 11, def: 1, spd: 6, move: 4, range: [1, 2], hit: 85, crit: 6,
    weapon: 'Hexbrand', magic: true,
    ability: { id: 'nova', name: 'Pale Nova', cooldown: 3, kind: 'nova',
      blurb: 'A cross of pale fire: full damage centre, half on the arms, and Burning.' },
    blurb: 'Armour means nothing to a hex. Distance and cover still do.',
  },
  warden: {
    id: 'warden', name: 'Ashen Warden', short: 'Warden', glyph: 'warden',
    hp: 42, atk: 12, def: 6, spd: 5, move: 4, range: [1, 2], hit: 88, crit: 10,
    weapon: 'Warden’s Brand', magic: true,
    ability: { id: 'slam', name: 'Warden’s Slam', cooldown: 2, kind: 'slam',
      blurb: 'Splashes half damage to everyone beside the target and sets them Burning.' },
    blurb: 'Keeper of the last ember. End him and the valley can breathe again.',
  },
};

// Terrain is a plan, not wallpaper: each tile changes movement cost, the
// forecast (Defence / Evade / cover) or what a unit standing there can do.
export const TERRAIN = {
  '.': { id: 'plain', name: 'Ashen Plain', cost: 1, def: 0, evade: 0, cover: 0,
    note: 'Open ground. No bonus, no mercy.' },
  'f': { id: 'forest', name: 'Emberwood', cost: 2, def: 2, evade: 15, cover: 20,
    note: '+2 Def, +15 Evade, cover −20 Hit for shots into the trees. Costs 2 to enter.' },
  'h': { id: 'hill', name: 'Watch Hill', cost: 2, def: 1, evade: 10, cover: 0, rangeBonus: 1,
    note: '+1 Def, +10 Evade, and +1 range for bows and brands. Costs 2 to climb.' },
  'r': { id: 'ruin', name: 'Broken Ruin', cost: 1, def: 3, evade: 0, cover: 25,
    note: '+3 Def and heavy cover (−25 Hit) behind fallen stone.' },
  'b': { id: 'bridge', name: 'Plank Bridge', cost: 1, def: 0, evade: 0, cover: 0,
    note: 'The only dry way across. Whoever holds it, holds the river.' },
  '~': { id: 'river', name: 'Silt River', cost: 99, def: 0, evade: 0, cover: 0, blocked: true,
    note: 'Too deep and too cold. Cross at the bridge.' },
  '#': { id: 'wall', name: 'Basalt Wall', cost: 99, def: 0, evade: 0, cover: 0, blocked: true,
    note: 'Solid basalt. Blocks movement and shots alike.' },
  's': { id: 'shrine', name: 'Ember Shrine', cost: 1, def: 1, evade: 0, cover: 0, shrine: true,
    note: 'Stand here and Channel the Ember to win the chapter. +1 Def.' },
  'e': { id: 'vent', name: 'Ember Vent', cost: 1, def: 0, evade: 0, cover: 0, vent: true,
    note: 'Warm updraft: +10 Hit and +10 Crit for whoever stands in it.' },
};

export const STATUS = {
  burn: { name: 'Burning', note: 'Loses 3 HP at the start of its activation, for 2 rounds.' },
  rallied: { name: 'Rallied', note: '+15 Hit and +2 Def from the banner, until the next round.' },
  frenzied: { name: 'Frenzied', note: '+4 Atk, −2 Def, until the next round.' },
};
