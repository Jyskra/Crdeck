import { cards, towerTroops } from './cards.js';
import { forms } from './forms.js';

const byName = new Map(cards.map(card => [card.name, card]));
const towerIds = new Set(towerTroops.map(card => card.id));
const princess = towerTroops.find(card => card.name === 'Tower Princess').id;
export const slotNames = ['evo','hero','wild'];

const formNames = {evo:'Evo',hero:'Hero',champion:'Champion'};
export const formLabel = (name,form) => form === 'champion' ? name : `${formNames[form]} ${name}`;
const tokenFor = (name,form) => `${form}|${name}`;
export function readToken(token) {
  if (typeof token !== 'string' || !token) return null;
  const [form,name] = token.split('|');
  return name ? {name,form} : null;
}

function formChoices(deck,slot) {
  const options = [''];
  for (const name of deck.cards) {
    if (slot !== 'hero' && forms[name]?.evo) options.push(tokenFor(name,'evo'));
    if (slot !== 'evo' && forms[name]?.hero) options.push(tokenFor(name,'hero'));
    if (slot !== 'evo' && byName.get(name).rarity === 'champion') options.push(tokenFor(name,'champion'));
  }
  return options;
}

const champions = deck => deck.cards.filter(name => byName.get(name).rarity === 'champion');
const featured = new Set(['Electro Dragon','Inferno Dragon','Royal Hogs','Skeleton Barrel','Firecracker','Royal Giant','Executioner','Furnace','Tesla','Royal Ghost','Knight','Electro Wizard']);

export function validLoadout(deck,slots) {
  if (!slots || !towerIds.has(slots.tower)) return false;
  const selected = slotNames.map(slot => readToken(slots[slot])).filter(Boolean);
  return new Set(selected.map(item=>item.name)).size === selected.length
    && slotNames.every(slot => formChoices(deck,slot).includes(slots[slot]))
    && champions(deck).every(name => selected.some(item=>item.name===name));
}

function defaults(deck) {
  const evo = formChoices(deck,'evo');
  const heroes = formChoices(deck,'hero');
  const wild = formChoices(deck,'wild');
  const tower = deck.style === 'beatdown' || deck.cards.includes('Lava Hound')
    ? towerTroops.find(card => card.name === 'Royal Chef').id : princess;
  const mandatory = champions(deck);
  let best = -1;
  let slots;
  for (const a of evo) for (const b of heroes) for (const c of wild) {
    const active = [a,b,c].map(readToken).filter(Boolean);
    const used = new Set(active.map(item => item.name));
    if (used.size !== active.length || !mandatory.every(name => used.has(name))) continue;
    const value = active.reduce((sum,item) => sum + 5
      + (item.name === deck.win ? 2 : 0)
      + (featured.has(item.name) ? .55 : 0),0)
      + (c.startsWith('evo|') ? .36 : 0) + (b.startsWith('champion|') ? .2 : 0);
    if (value > best) {
      best = value;
      slots = {evo:a,hero:b,wild:c,tower};
    }
  }
  return slots ?? {evo:'',hero:'',wild:'',tower};
}

export function withLoadouts(result) {
  return {...result,decks:result.decks.map(deck => validLoadout(deck,deck.slots) ? deck : {...deck,slots:defaults(deck)})};
}

export function changeSlot(deck,slot,value) {
  if (slot === 'tower') {
    const tower = Number(value);
    return towerIds.has(tower) ? {...deck,slots:{...deck.slots,tower}} : null;
  }
  if (!slotNames.includes(slot) || !formChoices(deck,slot).includes(value)) return null;
  const next = {...deck.slots,[slot]:value};
  const item = readToken(value);
  for (const other of slotNames) {
    if (other !== slot && item && readToken(next[other])?.name === item.name) next[other] = '';
  }
  for (const name of champions(deck)) {
    if (slotNames.some(key => readToken(next[key])?.name === name)) continue;
    const otherSlots = ['hero','wild'].filter(key => key !== slot);
    const vacancy = otherSlots.find(key => !next[key])
      ?? otherSlots.find(key => readToken(next[key])?.form !== 'champion');
    if (vacancy) next[vacancy] = tokenFor(name,'champion');
  }
  return validLoadout(deck,next) ? {...deck,slots:next} : null;
}

export function slotOptions(deck,slot) {
  return formChoices(deck,slot).filter(token => changeSlot(deck,slot,token));
}

export function arrangedCards(deck) {
  const active = slotNames.map(slot => readToken(deck.slots[slot]));
  const remaining = deck.cards.filter(name => !active.some(item => item?.name === name));
  const top = active.map((item,index) => {
    if (item) return {...item,slot:slotNames[index]};
    const context = slotNames[index];
    const flexible = remaining.findIndex(name => {
      if (context === 'evo') return !forms[name]?.evo;
      if (context === 'hero') return !forms[name]?.hero && byName.get(name).rarity !== 'champion';
      return !forms[name] && byName.get(name).rarity !== 'champion';
    });
    return {name:remaining.splice(Math.max(flexible,0),1)[0]};
  });
  return [...top,...remaining.map(name=>({name}))];
}

export function linkFor(deck) {
  const ids = arrangedCards(deck).map(item=>byName.get(item.name).id);
  const query = new URLSearchParams({deck:ids.join(';'),tt:String(deck.slots.tower)});
  return 'https://link.clashroyale.com/deck/en/?'+query;
}
