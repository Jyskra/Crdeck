import test from 'node:test';
import assert from 'node:assert/strict';
import { generate, cardMap, ownCoverage, average, HISTORY_LIMIT } from '../docs/engine.js';
import { cards } from '../docs/cards.js';
import { styles, winStyles } from '../docs/meta.js';
import { withLoadouts, validLoadout, arrangedCards, changeSlot, slotOptions, linkFor } from '../docs/loadout.js';

const rng = seed => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const key = deck => [...deck.cards].sort().join('|');
const specialists = {
  'Battle Healer': ['Elixir Golem','Golem','Giant','Rune Giant','Goblin Giant','Night Witch'],
  Clone: ['Lava Hound','Golem','Skeleton Barrel','Goblin Giant','Giant Skeleton','Witch'],
  'Elixir Collector': ['Three Musketeers','Golem','Goblin Giant','Lava Hound','Elixir Golem','Electro Giant'],
  Freeze: ['Balloon','Graveyard','Hog Rider','Ram Rider','Goblin Giant','Royal Hogs'],
  Mirror: ['Goblin Barrel','Skeleton Barrel','Royal Hogs','Goblin Drill','Miner','Mortar','Elixir Golem','Wall Breakers','Minion Giant'],
  'Three Musketeers': ['Battle Ram','Royal Hogs','Elixir Collector','Giant','Goblin Giant'],
};
function checkDeck(deck, locks = [], banned = []) {
  assert.equal(deck.cards.length, 8);
  assert.equal(new Set(deck.cards).size, 8);
  assert(deck.cards.every(n => cardMap.has(n) && !banned.includes(n)));
  assert(locks.every(n => deck.cards.includes(n)));
  assert(deck.cards.includes(deck.win));
  assert(winStyles[deck.win].includes(deck.style));
  assert.equal(deck.signature, key(deck));
  assert.equal(deck.elixir, average(deck.cards));
  assert(deck.elixir >= 2.45 && deck.elixir <= 4.85);
  const c = ownCoverage(deck.cards);
  assert(c.air >= 2 && c.stops >= 1 && c.splash >= 1 && c.tower >= 1 && c.spells <= 3);
  assert(c.tower <= Math.max(2, locks.filter(n => winStyles[n]).length));
  assert(deck.cards.filter(n => cardMap.get(n).type === 'building').length <= 2);
  assert(deck.cards.filter(n => cardMap.get(n).rarity === 'champion').length <= Math.max(1, locks.filter(n => cardMap.get(n).rarity === 'champion').length));
  for (const name of deck.cards) if (specialists[name]) assert(specialists[name].some(n => deck.cards.includes(n)));
}
function checkDuo(r, locks = [[],[]], banned = []) {
  assert(r);
  assert.equal(r.decks.length, 2);
  r.decks.forEach((d,i) => checkDeck(d, locks[i], banned));
  const [a,b] = r.decks;
  assert((a.elixir+b.elixir)/2 <= 4.35);
  assert(a.small+b.small >= 1 && a.heavy+b.heavy >= 1);
  assert(a.cards.filter(n => b.cards.includes(n)).length <= 4);
}
for (const mode of ['tight','balanced','wild']) {
  test(mode + ' duo validity and diversity', () => {
    const random = rng(123456789), recent = [], decks = new Set(), duos = new Set(), used = new Set(), wins = new Set();
    let changes=0, transitions=0, inRange=0;
    const N = Number(process.env.ROLLS || 300);
    for(let i=0;i<N;i++){
      const r=generate({mode,recent,rng:random}); checkDuo(r);
      duos.add(r.decks.map(key).sort().join('::'));
      r.decks.forEach((d,p)=>{
        assert(!recent.slice(0,5).some(x=>x.decks.some(y=>key(y)===key(d))));
        decks.add(key(d)); wins.add(d.win); d.cards.forEach(n=>used.add(n));
        if(Math.abs(d.elixir-styles[d.style].target)<=.6) inRange++;
        if(recent.length){changes+=8-d.cards.filter(n=>recent[0].decks[p].cards.includes(n)).length;transitions++;}
      });
      recent.unshift(r); recent.splice(HISTORY_LIMIT);
    }
    assert(duos.size/N>=.99);
    // Global uniqueness depends on sample size; 300-roll regression baseline.
    if(N===300) { assert(decks.size/(2*N)>=.95); assert(used.size/cards.length>=.9); assert.equal(wins.size,Object.keys(winStyles).length); }
    assert(changes/transitions>=4);
    assert(inRange/(2*N)>=.95);
    console.log(JSON.stringify({mode,N,uniqueDecks:decks.size,uniqueDuos:duos.size,used:used.size,wins:wins.size,meanChanges:changes/transitions}));
  });
  test(mode + ' solo has both spell types', () => {
    const recent=[], random=rng(987654321);
    for(let i=0;i<100;i++){
      const r=generate({format:'solo',mode,recent,rng:random}); assert(r); assert.equal(r.decks.length,1);
      const d=r.decks[0];checkDeck(d);assert(d.small>=1 && d.heavy>=1);
      recent.unshift(r);recent.splice(HISTORY_LIMIT);
    }
  });
}
test('locks, bans, styles, and impossible inputs',()=>{
  const random=rng(42);
  for(const style of Object.keys(styles)) for(let i=0;i<5;i++){
    const r=generate({style,rng:random});checkDuo(r);assert.equal(r.decks[0].style,style);
  }
  for(const locks of [[['Hog Rider','Tesla','The Log'],[]],[['Monk','Archer Queen'],[]],[['Hog Rider','Balloon','Golem'],[]]]){
    const banned=['Fireball','Poison','Rocket'];
    for(let i=0;i<10;i++) checkDuo(generate({locks,banned,rng:random}),locks,banned);
  }
  for(const options of [
    {locks:[['Hog Rider'],[]],banned:['Hog Rider']},
    {banned:Object.keys(winStyles)},
    {locks:[['Monk','Archer Queen','Little Prince'],[]]},
    {locks:[['Tesla','Cannon','Bomb Tower'],[]]},
    {locks:[['Unknown'],[]]},
    {locks:[['Hog Rider','Tesla','The Log','Fireball'],[]]},
    {locks:[['Hog Rider','Hog Rider'],[]]},
    {locks:[]},
    {format:'invalid'},
    {style:'invalid'},
    {locks:[['Freeze'],[]],banned:specialists.Freeze},
  ]) assert.equal(generate({...options,rng:random}),null);
});
test('seed reproduces the same result',()=>{
  assert.deepEqual(generate({rng:rng(2026)}),generate({rng:rng(2026)}));
});
test('loadouts, slot changes and import IDs',()=>{
  const random=rng(1234);
  for(let i=0;i<30;i++){
    const r=withLoadouts(generate({locks:[['Monk','Archer Queen'],[]],rng:random}));
    for(const d of r.decks){
      assert(validLoadout(d,d.slots));
      assert.deepEqual(arrangedCards(d).map(x=>x.name).sort(),[...d.cards].sort());
      const url=new URL(linkFor(d));
      assert.deepEqual(url.searchParams.get('deck').split(';').map(Number).sort((a,b)=>a-b),d.cards.map(n=>cardMap.get(n).id).sort((a,b)=>a-b));
      assert.equal(Number(url.searchParams.get('tt')),d.slots.tower);
      for(const slot of ['evo','hero','wild']) for(const token of slotOptions(d,slot)){
        const changed=changeSlot(d,slot,token);assert(changed && validLoadout(changed,changed.slots));
        assert.deepEqual(changed.cards,d.cards);
      }
    }
  }
});
