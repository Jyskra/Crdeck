import { cards } from './cards.js';
import { forms } from './forms.js';
import { combinations, observedPairings, styles, winStyles } from './meta.js';

export const cardMap = new Map(cards.map(card => [card.name, card]));
const set = list => new Set(list.split('|'));
const smallSpells = set('The Log|Zap|Giant Snowball|Barbarian Barrel|Arrows|Royal Delivery');
const heavySpells = set('Fireball|Poison|Lightning|Rocket|Void|Earthquake');
const damagingSpells = new Set([...smallSpells, ...heavySpells, 'Tornado', 'Rage', 'Goblin Curse', 'Vines']);
const swarmClear = set('Valkyrie|Wizard|Baby Dragon|Firecracker|Bomber|Executioner|Bowler|Dark Prince|Mega Knight|Royal Ghost|Electro Dragon|Skeleton Dragons|Princess|Ice Wizard|Goblin Demolisher|Furnace|Magic Archer|Hunter|Fire Spirit|Electro Spirit|Giant Skeleton|Goblin Machine');
const tankAnswers = set('P.E.K.K.A|Mini P.E.K.K.A|Inferno Dragon|Inferno Tower|Hunter|Mighty Miner|Fisherman|Sparky|Prince|Barbarians|Elite Barbarians|Goblin Cage|Tesla|Bomb Tower|Tombstone|Cannon|Mortar|Goblin Hut|Barbarian Hut|Zappies|Minion Horde|Ronin|Goblin Gang|Guards|Skeleton Army|Goblinstein|Lumberjack|Archer Queen');
const airAnswers = set('Archers|Minions|Witch|Musketeer|Baby Dragon|Wizard|Spear Goblins|Minion Horde|Ice Wizard|Princess|Inferno Dragon|Mega Minion|Dart Goblin|Electro Wizard|Hunter|Executioner|Bats|Flying Machine|Magic Archer|Electro Dragon|Firecracker|Archer Queen|Skeleton Dragons|Mother Witch|Phoenix|Little Prince|Tesla|Inferno Tower|Zappies|Rascals|Furnace|Three Musketeers|Night Witch|Goblin Hut');
const lightAir = set('Bats|Spear Goblins|Minions|Minion Horde|Night Witch|Goblin Hut|Dart Goblin|Princess');
const flyingSupport = set('Bats|Minions|Minion Horde|Baby Dragon|Inferno Dragon|Mega Minion|Flying Machine|Electro Dragon|Skeleton Dragons|Phoenix|Spirit Empress');
const baitCards = set('Princess|Dart Goblin|Goblins|Goblin Gang|Skeleton Army|Guards|Spear Goblins|Minion Horde|Bats|Suspicious Bush|Skeleton Barrel|Goblin Barrel|Wall Breakers|Goblin Drill');
const counterpush = set('Bandit|Royal Ghost|Dark Prince|Mega Knight|P.E.K.K.A|Little Prince|Golden Knight|Boss Bandit|Lumberjack|Prince|Elite Barbarians|Cannon Cart|Hunter|Valkyrie|Ronin');
const frontLine = set('Knight|Valkyrie|Ice Golem|Monk|Giant|Goblin Giant|Skeleton King|Mighty Miner|Mega Knight|Dark Prince|Miner|Giant Skeleton|Golem|Elixir Golem|Rune Giant|Bowler|P.E.K.K.A|Electro Giant|Royal Recruits|Goblin Cage');
const ground = set('Cannon|Tesla|Bomb Tower|Inferno Tower|Tombstone|Goblin Cage|Goblin Hut|Goblin Drill|Mortar|X-Bow');
const specialistPartners = {
  'Battle Healer': set('Elixir Golem|Golem|Giant|Rune Giant|Goblin Giant|Night Witch'),
  Clone: set('Lava Hound|Golem|Skeleton Barrel|Goblin Giant|Giant Skeleton|Witch'),
  'Elixir Collector': set('Three Musketeers|Golem|Goblin Giant|Lava Hound|Elixir Golem|Electro Giant'),
  Freeze: set('Balloon|Graveyard|Hog Rider|Ram Rider|Goblin Giant|Royal Hogs'),
  Mirror: set('Goblin Barrel|Skeleton Barrel|Royal Hogs|Goblin Drill|Miner|Mortar|Elixir Golem|Wall Breakers|Minion Giant'),
  'Three Musketeers': set('Battle Ram|Royal Hogs|Elixir Collector|Giant|Goblin Giant'),
};

export const cardCost = name => cardMap.get(name).cost;
const profiles = new Map(cards.map(card => {
  const name = card.name;
  return [name, {
    name,
    cost: card.cost,
    air: airAnswers.has(name),
    stableAir: airAnswers.has(name) && !lightAir.has(name),
    tank: tankAnswers.has(name),
    splash: swarmClear.has(name) || smallSpells.has(name) || ['Fireball', 'Poison', 'Tornado'].includes(name),
    small: smallSpells.has(name),
    heavy: heavySpells.has(name),
    damage: damagingSpells.has(name),
    spell: card.type === 'spell' && !winStyles[name],
    structure: card.type === 'building',
    champion: card.rarity === 'champion',
    win: Boolean(winStyles[name]),
    evolve: Boolean(forms[name]?.evo),
    hero: Boolean(forms[name]?.hero),
  }];
}));
const total = (deck, tag) => deck.reduce((count, name) => count + Number(profiles.get(name)[tag]), 0);
const sortedKey = names => [...names].sort().join('|');
const tracked = new Set(observedPairings.map(sortedKey));
const synergyByCard = new Map(cards.map(card => [card.name, new Map()]));
for (const [first, second, weight] of combinations) {
  synergyByCard.get(first).set(second, weight);
  synergyByCard.get(second).set(first, weight);
}

export function average(deck) {
  if (!deck.length) return 0;
  let cost = 0;
  for (const name of deck) {
    if (name !== 'Mirror') cost += cardCost(name);
  }
  if (deck.includes('Mirror')) cost += cost / Math.max(1, deck.length - 1) + 1;
  return cost / deck.length;
}

export function ownCoverage(deck) {
  return {
    air: total(deck, 'air'),
    small: total(deck, 'small'),
    heavy: total(deck, 'heavy'),
    splash: total(deck, 'splash'),
    stops: total(deck, 'tank'),
    spells: total(deck, 'spell'),
    tower: total(deck, 'win'),
  };
}

export const HISTORY_LIMIT = 30;
export const LOCK_LIMIT = 3;
const NOVELTY_LIMIT = 5;
const modes = {
  tight: { randomness: 4.0, synergy: 1.55, tracking: 2.8 },
  balanced: { randomness: 6.6, synergy: 1.15, tracking: 1.7 },
  wild: { randomness: 11.5, synergy: 0.75, tracking: 0.8 },
};

function preferences(rolls, player) {
  const use = new Map();
  const frequency = new Map();
  let samples = 0;
  for (const roll of rolls.slice(0, HISTORY_LIMIT)) for (const deck of roll.decks) {
    samples++;
    for (const name of deck.cards) frequency.set(name, (frequency.get(name) || 0) + 1);
  }
  for (const [name, count] of frequency) frequency.set(name, count / Math.max(8, samples));
  const wins = new Map();
  rolls.slice(0, NOVELTY_LIMIT).forEach((roll, index) => {
    const deck = roll.decks[player];
    if (!deck) return;
    const weight = 1 / (1 + index * 0.48);
    for (const name of deck.cards) use.set(name, (use.get(name) || 0) + weight);
    wins.set(deck.win, (wins.get(deck.win) || 0) + weight);
  });
  return { use, wins, frequency };
}

function getAnchors(style, locked, banned, history, mode) {
  const lockedWins = locked.filter(name => winStyles[name]);
  return Object.entries(winStyles).flatMap(([win, available]) => {
    if (banned.has(win) || (style !== 'any' && !available.includes(style))
      || (lockedWins.length >= 2 && !lockedWins.includes(win))) return [];
    const playstyle = style === 'any'
      ? available[Math.floor(mode.random() * available.length)]
      : style;
    const weight = (locked.includes(win) ? 5 : 0)
      - 4 * (history.wins.get(win) || 0) + mode.random() * mode.randomness;
    return [{ win, style: playstyle, target: styles[playstyle].target, weight }];
  }).sort((a, b) => b.weight - a.weight);
}

function missingRoles(draft, anchor, solo = false) {
  const requirements = [];
  if (total(draft, 'air') < 2) requirements.push([card => card.air, 3.6]);
  if (!total(draft, 'stableAir')) requirements.push([card => card.stableAir, 4.5]);
  if (!total(draft, 'tank')) requirements.push([card => card.tank, 4.3]);
  if (!total(draft, 'splash')) requirements.push([card => card.splash, 3.6]);
  if (!total(draft, 'damage')) requirements.push([card => card.damage, 4.4]);
  if (solo && !total(draft, 'small')) requirements.push([card => card.small, 5]);
  if (solo && !total(draft, 'heavy')) requirements.push([card => card.heavy, 5]);
  if (anchor.win === 'Graveyard' && !draft.some(name => frontLine.has(name))) {
    requirements.push([card => frontLine.has(card.name), 3.8]);
  }
  for (const name of draft) {
    const partners = specialistPartners[name];
    if (partners && !draft.some(card => partners.has(card))) {
      requirements.push([card => partners.has(card.name), 6.5]);
    }
  }
  return requirements;
}

function archetypeFit(card, anchor) {
  const name = card.name;
  switch (anchor.style) {
    case 'cycle': return (card.cost <= 3 ? 1.4 : 0) + (ground.has(name) ? 0.65 : 0);
    case 'air': return (flyingSupport.has(name) ? 1.45 : 0) + (card.small ? 0.5 : 0);
    case 'bait': return baitCards.has(name) ? 1.7 : 0;
    case 'bridge': return counterpush.has(name) ? 1.55 : 0;
    case 'control': return (ground.has(name) ? 0.9 : 0) + (card.tank || card.stableAir ? 0.55 : 0);
    case 'beatdown': return (!card.win && !card.structure && card.cost >= 3 && card.cost <= 5 && (card.air || card.splash) ? 1.15 : 0);
  }
}

function buildDeck(anchor, context) {
  const { pool, locked, mode, history, solo } = context;
  const draft = [...new Set([anchor.win, ...locked])];
  const winLimit = Math.max(2, total(draft, 'win'));
  const championLimit = Math.max(1, total(draft, 'champion'));
  if (draft.length > 8 || championLimit > 2 || total(draft, 'structure') > 2 || total(draft, 'spell') > 3) return null;

  while (draft.length < 8) {
    const needs = missingRoles(draft, anchor, solo);
    const buildings = total(draft, 'structure');
    const champions = total(draft, 'champion');
    const winCount = total(draft, 'win');
    const spells = total(draft, 'spell');
    const small = total(draft, 'small');
    const heavy = total(draft, 'heavy');
    const air = total(draft, 'air');
    const costSoFar = average(draft) * draft.length;
    const remaining = 8 - draft.length;
    const idealCost = (anchor.target * 8 - costSoFar) / remaining;
    const evolutions = total(draft, 'evolve');
    const heroes = total(draft, 'hero') + champions;
    let best = null;
    let bestScore = -Infinity;

    for (const card of pool) {
      if (draft.includes(card.name) || (card.structure && buildings >= 2)
        || (card.champion && champions >= championLimit) || (card.win && winCount >= winLimit)
        || (card.spell && spells >= 3)) continue;

      let coverage = 0;
      let satisfied = 0;
      for (const [matches, weight] of needs) {
        if (!matches(card)) continue;
        coverage += weight;
        satisfied++;
      }
      if (remaining === 1 && satisfied < needs.length) continue;

      const links = synergyByCard.get(card.name);
      const synergy = draft.reduce((score, name) => score + (links.get(name) || 0), 0);
      if (card.win && !synergy && winCount > 0 && (card.cost > 5 || anchor.style === 'cycle' && card.cost > 4)) continue;
      const tooMany = (card.structure && buildings > 0 ? 1.6 : 0)
        + (card.spell && spells >= 2 ? 2 : 0)
        + (card.air && air >= 4 ? 1.45 : 0)
        + (card.win ? 2.5 : 0);
      const versatility = (card.small && !small ? 2.5 : 0)
        + (card.heavy && !heavy ? 2.25 : 0)
        + (card.evolve && evolutions < 2 ? 0.75 : 0)
        + ((card.hero || card.champion) && !heroes ? 0.9 : 0);
      const score = coverage + archetypeFit(card, anchor) + versatility
        + mode.synergy * synergy
        - 0.88 * Math.abs(card.cost - idealCost) - tooMany
        - 1.15 * (history.use.get(card.name) || 0)
        - 12 * (history.frequency.get(card.name) || 0) + mode.random() * mode.randomness;
      if (score > bestScore) {
        best = card;
        bestScore = score;
      }
    }
    if (!best) return null;
    draft.push(best.name);
  }

  const elixir = average(draft);
  if (elixir < 2.45 || elixir > 4.85 || missingRoles(draft, anchor, solo).length) return null;
  const links = combinations.reduce((count, [first, second, weight]) =>
    count + (draft.includes(first) && draft.includes(second) ? weight : 0), 0);
  const recent = draft.reduce((count, name) => count + (history.use.get(name) || 0), 0);
  const popularity = draft.reduce((sum, name) => sum + (history.frequency.get(name) || 0), 0);
  const score = 0.65 * links + Math.min(total(draft, 'stableAir'), 3)
    + Number(total(draft, 'small') > 0) + Number(total(draft, 'heavy') > 0)
    + 0.4 * Math.min(total(draft, 'evolve') + total(draft, 'hero') + total(draft, 'champion'), 3)
    - 2 * Math.abs(elixir - anchor.target) - 0.52 * recent - 3.5 * popularity
    - 2.8 * (history.wins.get(anchor.win) || 0) + mode.random() * mode.randomness * 0.6;
  return {
    cards: draft, win: anchor.win, style: anchor.style,
    label: `${anchor.win} · ${styles[anchor.style].label}`,
    signature: sortedKey(draft), elixir, score,
    small: total(draft, 'small'), heavy: total(draft, 'heavy'),
  };
}

function candidateDecks(context, anchors, attempts, offset, end) {
  const decks = new Map();
  for (const anchor of anchors.slice(offset, end)) {
    for (let trial = 0; trial < attempts; trial++) {
      const deck = buildDeck(anchor, context);
      if (!deck || context.recentSignatures.has(deck.signature)) continue;
      decks.set(deck.signature, deck);
    }
  }
  return [...decks.values()];
}

function chooseDuo(first, second, mode, recent) {
  let best = null;
  let bestScore = -Infinity;
  for (const a of first) for (const b of second) {
    const mean = (a.elixir + b.elixir) / 2;
    if (mean > 4.35 || !(a.small + b.small) || !(a.heavy + b.heavy)) continue;
    const overlap = a.cards.filter(name => b.cards.includes(name));
    if (overlap.length > 4 || total([...new Set([...a.cards, ...b.cards])], 'stableAir') < 2) continue;
    const pair = sortedKey([a.win, b.win]);
    const oldPair = recent.slice(0, NOVELTY_LIMIT).some(roll => roll.decks.length === 2 && sortedKey(roll.decks.map(x => x.win)) === pair);
    const known = tracked.has(pair);
    const teamSynergy = synergyByCard.get(a.win).get(b.win) || 0;
    const value = a.score + b.score + (known ? mode.tracking : 0)
      + 0.65 * teamSynergy + (a.style === b.style ? -1.2 : 0.7)
      - 1.5 * Number(a.win === b.win) - 1.6 * overlap.length - 3.2 * Number(oldPair)
      - 1.75 * Math.max(0, mean - 3.8) + mode.random() * mode.randomness * 0.35;
    if (value > bestScore) {
      bestScore = value;
      best = { decks: [a, b], observed: known };
    }
  }
  return best;
}

function addPlan(roll) {
  const [a, b] = roll.decks;
  const all = new Set(roll.decks.flatMap(deck => deck.cards));
  const combo = combinations.find(([first, second, , tip]) =>
    tip && all.has(first) && all.has(second) && [a.win, b?.win].some(win => win === first || win === second))
    ?? combinations.find(([first, second, , tip]) => tip && all.has(first) && all.has(second));
  if (!b) {
    return { ...roll, title: a.label,
      tactic: combo?.[3] || `Defend first, then play ${a.win} when their best answer is out of rotation.` };
  }
  const title = a.style === b.style
    ? `Double ${styles[a.style].label.toLowerCase()}`
    : `${styles[a.style].label} & ${styles[b.style].label.toLowerCase()}`;
  if (a.win === b.win) {
    return { ...roll, title, tactic: `Stagger your ${a.win} pushes. Once their main counter is out of rotation, send the second push.` };
  }
  const faster = cardCost(a.win) <= cardCost(b.win) ? a : b;
  const slower = faster === a ? b : a;
  const tip = `When the opponents commit to ${slower.win}, save ${faster.win} to pressure the other lane.`;
  return { ...roll, title, tactic: combo ? `${combo[3]} ${tip}` : tip };
}

export function generate({
  mode = 'balanced', format = 'duo', style = 'any', locks = [[], []], banned = [], recent = [], rng = Math.random,
} = {}) {
  if (!['solo', 'duo'].includes(format) || (style !== 'any' && !Object.hasOwn(styles, style))
    || typeof rng !== 'function' || !Array.isArray(locks) || !Array.isArray(banned)
    || !Array.isArray(recent)) return null;
  const settings = { ...(Object.hasOwn(modes, mode) ? modes[mode] : modes.balanced), random: rng };
  const forbidden = new Set(banned);
  const pool = [...profiles.values()].filter(card => !forbidden.has(card.name));
  const solo = format === 'solo';
  const playerCount = solo ? 1 : 2;
  if (locks.length < playerCount || locks.slice(0, playerCount).some(locked => !Array.isArray(locked)
    || locked.length > LOCK_LIMIT || new Set(locked).size !== locked.length)) return null;
  const recentSignatures = new Set(recent.slice(0, NOVELTY_LIMIT).flatMap(roll => roll.decks.map(deck => sortedKey(deck.cards))));
  const players = locks.slice(0, playerCount).map((locked, player) => {
    const history = preferences(recent, player);
    return {
      context: { pool, locked, mode: settings, history, recentSignatures, solo },
      anchors: getAnchors(player === 0 ? style : 'any', locked, forbidden, history, settings),
    };
  });
  if (players.some(({ context, anchors }) => !anchors.length
    || context.locked.some(name => forbidden.has(name) || !profiles.has(name)))) return null;

  const drafts = players.map(({ context, anchors }) => candidateDecks(context, anchors, 3, 0, 6));
  function pick() {
    if (!solo) return chooseDuo(drafts[0], drafts[1], settings, recent);
    const best = drafts[0].reduce((top, deck) => !top || deck.score > top.score ? deck : top, null);
    return best ? { decks: [best], observed: false } : null;
  }

  const initial = pick();
  if (initial) return addPlan(initial);

  // Try the rest of the win conditions if locks or bans rule out the first choices.
  players.forEach(({ context, anchors }, index) => {
    drafts[index].push(...candidateDecks(context, anchors, 5, 0, anchors.length));
  });
  const result = pick();
  return result ? addPlan(result) : null;
}
