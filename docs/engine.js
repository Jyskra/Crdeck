import { cards } from './cards.js';
import { templates, pairs, individualPlans } from './meta.js';

export const cardMap = new Map(cards.map(card => [card.name, card]));
const set = value => new Set(value.split('|'));
const small = set('The Log|Zap|Giant Snowball|Barbarian Barrel|Arrows|Royal Delivery');
const heavy = set('Fireball|Poison|Lightning|Rocket|Void|Earthquake');
const splash = set('Valkyrie|Wizard|Baby Dragon|Firecracker|Bomber|Executioner|Bowler|Dark Prince|Mega Knight|Royal Ghost|Electro Dragon|Skeleton Dragons|Princess|Ice Wizard|Goblin Demolisher|Furnace|Mother Witch|Magic Archer|Hunter');
const stops = set('P.E.K.K.A|Mini P.E.K.K.A|Inferno Dragon|Inferno Tower|Hunter|Mighty Miner|Fisherman|Sparky|Prince|Barbarians|Elite Barbarians|Goblin Gang|Guards|Skeleton Army|Goblin Cage|Tesla|Bomb Tower|Tombstone|Cannon|Mortar|Goblin Hut|Barbarian Hut|Zappies|Minion Horde|Ronin|Berserker|Bats|Skeletons|Goblins|Giant Skeleton');
const damage = set('The Log|Zap|Giant Snowball|Barbarian Barrel|Arrows|Royal Delivery|Fireball|Poison|Lightning|Rocket|Void|Earthquake|Tornado|Rage|Goblin Curse|Vines');
const control = set('Freeze|Tornado|Vines|Goblin Curse|Rage|Clone|Mirror');
const tower = set('Giant|Royal Giant|Electro Giant|Lava Hound|Balloon|Golem|Elixir Golem|Goblin Giant|Miner|Wall Breakers|Hog Rider|Ram Rider|Battle Ram|Skeleton Barrel|Goblin Barrel|Graveyard|Goblin Drill|Mortar|X-Bow|Royal Hogs|Minion Giant|Suspicious Bush');
const quick = set('Skeletons|Goblins|Spear Goblins|Ice Spirit|Electro Spirit|Fire Spirit|Heal Spirit|Ice Golem|Bats|Bomber|Berserker|Suspicious Bush');
const notableAir = set('Archers|Minions|Witch|Musketeer|Baby Dragon|Wizard|Spear Goblins|Minion Horde|Ice Wizard|Princess|Inferno Dragon|Mega Minion|Dart Goblin|Electro Wizard|Hunter|Executioner|Bats|Flying Machine|Magic Archer|Electro Dragon|Firecracker|Archer Queen|Skeleton Dragons|Mother Witch|Phoenix|Little Prince|Tesla|Inferno Tower|Zappies|Rascals|Furnace|Three Musketeers|Night Witch|Goblin Hut|Goblin Gang|Spirit Empress');
const fragileAir = set('Bats|Spear Goblins|Goblin Gang|Minions|Minion Horde|Night Witch|Goblin Hut|Spirit Empress');
const hybrids = [
  ['Graveyard','Poison'], ['Electro Giant','Tornado'], ['Balloon','Freeze'],
  ['Lava Hound','Balloon'], ['Battle Healer','Elixir Golem'], ['Goblin Giant','Sparky'],
  ['Miner','Wall Breakers'], ['Royal Giant','Fisherman'], ['Golem','Night Witch'],
  ['Hog Rider','Earthquake'], ['Goblin Drill','Poison'], ['Lumberjack','Balloon'],
  ['Tornado','Executioner'], ['Royal Hogs','Royal Recruits']
];
const specialist = {
  'Battle Healer': ['Elixir Golem','Golem','Giant','Rune Giant'],
  'Clone': ['Lava Hound','Golem','Skeleton Barrel','Goblin Giant','Giant Skeleton'],
  'Elixir Collector': ['Three Musketeers','Golem','Goblin Giant','Lava Hound','Elixir Golem'],
  'Freeze': ['Balloon','Graveyard','Hog Rider','Ram Rider','Goblin Giant'],
  'Mirror': ['Goblin Barrel','Skeleton Barrel','Royal Hogs','Goblin Drill','Miner','Mortar','Elixir Golem'],
  'Three Musketeers': ['Battle Ram','Royal Hogs','Elixir Collector'],
};

export const hasCoverage = (deck, group) => deck.filter(name => group.has(name)).length;
export const cardCost = name => cardMap.get(name).cost;
export const average = deck => {
  const ordinary = deck.filter(name => name !== 'Mirror');
  const total = ordinary.reduce((sum, name) => sum + cardCost(name), 0);
  return ordinary.length === deck.length ? total/ordinary.length : (total + total/ordinary.length + 1)/deck.length;
};
export const ownCoverage = deck => ({
  air: hasCoverage(deck, notableAir),
  small: hasCoverage(deck, small),
  heavy: hasCoverage(deck, heavy),
  splash: hasCoverage(deck, splash) + hasCoverage(deck, small) + hasCoverage(deck, heavy),
  stops: hasCoverage(deck, stops),
  spells: hasCoverage(deck, damage) + deck.includes('Freeze') + deck.includes('Clone') + deck.includes('Mirror'),
  tower: hasCoverage(deck, tower),
});
const isChampion = name => cardMap.get(name).rarity === 'champion';

function validDeck(deck, seed, solo) {
  if (new Set(deck).size !== 8 || hasCoverage(deck, tower) === 0 || !deck.includes(seed.win)) return false;
  const avg = average(deck);
  const c = ownCoverage(deck);
  if (avg < 2.45 || avg > 4.85 || c.air < (solo ? 2 : 1) || !c.stops || !c.splash || !c.spells) return false;
  if (deck.filter(isChampion).length > 2 || c.spells > 4 || c.tower > 3) return false;
  if (solo && !deck.some(name => notableAir.has(name) && !fragileAir.has(name))) return false;
  if (deck.filter(name => cardMap.get(name).type === 'building').length > 2) return false;
  return deck.every(name => !specialist[name] || specialist[name].some(partner => deck.includes(partner)));
}

function validTeam(a, b) {
  const x = ownCoverage(a);
  const y = ownCoverage(b);
  const unique = [...new Set([...a, ...b])];
  return x.air + y.air >= 4
    && unique.filter(name => notableAir.has(name) && !fragileAir.has(name)).length >= 2
    && x.small + y.small >= 1 && x.heavy + y.heavy >= 1
    && unique.length >= 12
    && (average(a) + average(b)) / 2 <= 4.35;
}

function roles(name) {
  const card = cardMap.get(name);
  return [
    small.has(name) && 'small', heavy.has(name) && 'heavy', splash.has(name) && 'splash',
    stops.has(name) && 'stop', tower.has(name) && 'tower', quick.has(name) && 'cycle',
    notableAir.has(name) && 'air', control.has(name) && 'utility', card.type
  ].filter(Boolean);
}
const roleMap = new Map(cards.map(card => [card.name, roles(card.name)]));
const allNames = cards.map(card => card.name);
export const shuffle = values => {
  const shuffled = [...values];
  for (let i=shuffled.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [shuffled[i],shuffled[j]] = [shuffled[j],shuffled[i]];
  }
  return shuffled;
};

function affinity(a,b,base) {
  const shared = roleMap.get(a).filter(role => roleMap.get(b).includes(role));
  const combo = hybrids.some(group => group.includes(b) && group.some(name => name !== b && base.includes(name)));
  return 3 * shared.filter(role => ['small','heavy','tower','air','cycle','stop','utility'].includes(role)).length
    + shared.length + 2.4 * Number(combo) - 1.4 * Math.abs(cardCost(a)-cardCost(b));
}

function makeSeed(key) {
  const [label, base, winIndex, style] = templates[key];
  return {key,label,base,win:base[winIndex],style};
}

const limits = {tight:2, balanced:3, wild:5};
const anchor = (seed,name) => hybrids.some(group => group.includes(seed.win) && group.includes(name) && seed.base.includes(name));

function variants(seed, required, banned, mode, solo, count) {
  if (banned.has(seed.win) || required.length > 3 || required.some(name => banned.has(name))) return [];
  const { base } = seed;
  const found = new Map();
  const requiredSet = new Set(required);
  const limit = limits[mode];
  const maxChampions = Math.max(1, required.filter(isChampion).length, base.filter(isChampion).length);
  const attempts = count === 1 ? 36 : 24;
  for (let trial=0; trial<attempts && found.size<count; trial++) {
    const draft = [...base];
    const missing = required.filter(name => !base.includes(name));
    const slots = shuffle(base.map((name,i) => ({name,i})).filter(({name}) => name !== seed.win && !requiredSet.has(name)));
    slots.sort((a,b) => Number(banned.has(b.name)) - Number(banned.has(a.name)));
    const need = Math.max(slots.filter(slot => banned.has(slot.name)).length, missing.length);
    const editable = slots.filter(({name}) => banned.has(name) || !anchor(seed,name));
    const rollSwaps = mode === 'tight' ? (trial === 0 ? 0 : 1 + Number(Math.random() < 0.3))
      : mode === 'balanced' ? 1 + Math.floor(Math.random()*3) : 3 + Math.floor(Math.random()*3);
    const target = Math.min(limit,slots.length,Math.max(need,trial > 16 && trial % 4 === 0 ? 0 : rollSwaps));
    if (need > limit) continue;
    const updated = new Set();
    for (const card of shuffle(missing)) {
      const arranged = slots.filter(({i}) => !updated.has(i)).map(slot => ({
        ...slot, score: affinity(slot.name,card,base) + 35 * Number(banned.has(slot.name)) - 6 * Number(anchor(seed,slot.name)) + Math.random()*5
      })).sort((a,b) => b.score-a.score);
      if (!arranged.length) break;
      draft[arranged[0].i] = card;
      updated.add(arranged[0].i);
    }
    const selected = editable.filter(({i}) => !updated.has(i)).slice(0, Math.max(0,target-updated.size));
    for (const {name,i} of selected) {
      const threshold = mode === 'wild' ? 2 : 4;
      const options = allNames.filter(card => card !== name && !draft.includes(card) && !banned.has(card)
        && (!isChampion(card) || draft.filter((value,j) => i !== j && isChampion(value)).length < maxChampions)
        && (banned.has(name) || affinity(name,card,base)>=threshold));
      if (!options.length) continue;
      const best = options.map(card => ({card, score:affinity(name,card,base)+Math.random()*(mode === 'wild' ? 15 : 8)}))
        .sort((a,b) => b.score-a.score)[Math.floor(Math.random()*(mode==='wild' ? 4 : 2))];
      if (best) draft[i] = best.card;
    }
    if (draft.filter(isChampion).length <= maxChampions && required.every(name => draft.includes(name)) && draft.every(name => !banned.has(name)) && validDeck(draft,seed,solo)) {
      const signature = [...draft].sort().join('|');
      const edits = draft.filter(name => !base.includes(name)).length;
      const score = ownCoverage(draft);
      const synergy = hybrids.filter(group => group.every(name => draft.includes(name))).length;
      const want = mode === 'tight' ? 1 : mode === 'balanced' ? 2 : 4;
      found.set(signature, { ...seed, cards:draft, edits, signature,
        score: 2 * synergy + Math.min(score.air,3) + Number(score.small>0) + Number(score.heavy>0)
          - 0.8 * Math.abs(want-edits) + Math.random()*2.2});
    }
  }
  return [...found.values()].sort((a,b) => b.score-a.score);
}

const compatible = (seed,style) => style === 'any' || seed.style === style;

export function openingRoll() {
  const [keyA,keyB,title,tactic,observed] = pairs[1];
  const decks = [keyA,keyB].map(key => {
    const seed = makeSeed(key);
    return {...seed,cards:seed.base,edits:0,signature:[...seed.base].sort().join('|')};
  });
  return {decks,title,tactic,observed};
}

export function generate({mode='balanced', format='duo', style='any', locks=[[],[]], banned=[], previous=null}={}) {
  const forbidden = new Set(banned);
  const seedCache = new Map();
  const solo = format === 'solo';
  function forSeed(key, player) {
    const memo = `${key}/${player}`;
    if (!seedCache.has(memo)) seedCache.set(memo, variants(makeSeed(key),locks[player],forbidden,mode,solo,8));
    return seedCache.get(memo);
  }
  if (solo) {
    const keys = shuffle(Object.keys(templates)).filter(key => compatible(makeSeed(key),style));
    for (const key of keys) {
      const a = forSeed(key,0).find(item => previous?.decks[0]?.signature !== item.signature);
      if (a) return {decks:[a], title:a.label,tactic:individualPlans[a.style], observed:null};
    }
    return null;
  }
  const eligible = pairs.flatMap(([keyA,keyB,title,tactic,observed]) => {
    const options = [];
    if (compatible(makeSeed(keyA),style)) options.push({keyA,keyB,title,tactic,observed});
    if (keyA !== keyB && compatible(makeSeed(keyB),style)) options.push({keyA:keyB,keyB:keyA,title,tactic,observed});
    return options;
  });
  const ordered = shuffle(eligible);
  const attempt = [...ordered.filter(pair => pair.title !== previous?.title), ...ordered.filter(pair => pair.title === previous?.title)];
  for (const pair of attempt) {
    const first = forSeed(pair.keyA,0);
    if (!first.length) continue;
    const second = forSeed(pair.keyB,1);
    let best = null;
    for (const a of first) for (const b of second) {
      if (!validTeam(a.cards,b.cards)) continue;
      if (previous?.decks[0]?.signature === a.signature && previous?.decks[1]?.signature === b.signature) continue;
      const overlap = a.cards.filter(card => b.cards.includes(card)).length;
      const score = a.score + b.score - 1.25 * overlap + Math.random()*2;
      if (!best || score > best.score) best = {...pair, decks:[a,b], score};
    }
    if (best) {
      const lineupChanged = best.decks.some(deck => deck.edits > 0);
      if (lineupChanged) best.tactic = teamPlan(best);
      return best;
    }
  }
  return null;
}

function teamPlan(result) {
  const [a,b] = result.decks;
  const combo = [
    ['Royal Giant','Fisherman','Use Fisherman to pull melee defenders away from Royal Giant.'],
    ['Tornado','Executioner','Group enemy troops with Tornado so Executioner can hit them together.'],
    ['Graveyard','Giant','Play Graveyard once Giant has drawn tower fire.'],
    ['Balloon','Freeze','Send Balloon first and time Freeze to catch the tower and its air defense.'],
    ['Goblin Giant','Sparky','Set up Sparky behind Goblin Giant and keep a reset or small spell ready.'],
    ['Lava Hound','Balloon','Let Lava Hound draw air defense before sending Balloon behind it.'],
    ['Electro Giant','Tornado','Pull ranged defenders into Electro Giant’s reflected damage radius.']
  ].find(([x,y]) => result.decks.some(deck => deck.cards.includes(x)) && result.decks.some(deck => deck.cards.includes(y)));
  if (combo) return combo[2] + ` Use ${a.win} and ${b.win} to keep tower pressure up.`;
  if (a.win === b.win) return `Stagger your ${a.win} pushes. Once their main counter is out of rotation, send the second push before they can cycle back to it.`;
  const fast = cardCost(a.win) <= cardCost(b.win) ? a : b;
  const other = fast === a ? b : a;
  return `Start pressure with ${other.win}. If both opponents commit to that lane, use ${fast.win} to punish the opposite lane. Stagger your spells so you always have an answer to swarms.`;
}
