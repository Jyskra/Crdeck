import { cards, towerTroops } from './cards.js';
import { generate, cardMap, average, ownCoverage, HISTORY_LIMIT, LOCK_LIMIT } from './engine.js';
import { forms } from './forms.js';
import { arrangedCards, changeSlot, formLabel, linkFor, readToken, slotNames, slotOptions, withLoadouts } from './loadout.js';
import { qrcode } from './vendor/qrcode.mjs';

const byId = id => document.getElementById(id);
const choice = name => document.querySelector(`input[name="${name}"]:checked`).value;
const icons = {
  swords:'<path d="M4 20 17 7m-2-3 5.3-.3L20 9l-3-2M4 20l-1-3m1 3 3 1M9 15l-4-4M3.7 3.7 9 4l-2 3L4 9 3.7 3.7Zm3.2 3.2 4.2 4.2m3 3 6 6m-2-5 4-4m-2 9 1-3m-1 3-3 1"/>',
  cards:'<rect x="7" y="4" width="12" height="16" rx="2"/><path d="M4 7v11a3 3 0 0 0 3 3m6-13 3 4-3 4-3-4 3-4Z"/>',
  bookmark:'<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9.5 3-1 2.8-2.8.4L4 9l1.2 2.7L4 14.5l1.7 2.8 2.8.4 1 2.8h5l1-2.8 2.8-.4 1.7-2.8-1.2-2.8L20 9l-1.7-2.8-2.8-.4-1-2.8Z"/>',
  team:'<circle cx="9" cy="7" r="3"/><path d="M3 19v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2H3Zm13-5a4 4 0 0 1 5 4v1m-6-14a3 3 0 0 1 0 5"/>',
  person:'<circle cx="12" cy="7" r="3"/><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2H5Z"/>',
  sliders:'<path d="M4 6h16M4 12h16M4 18h16m-11-2v4m5-10v4m-6-10v4"/>',
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" stroke-width="2.8"/>',
  elixir:'<path d="M12 2c-2.8 4.2-6 7.7-6 12a6 6 0 0 0 12 0c0-4.3-3.2-7.8-6-12Z" fill="currentColor" stroke="none"/>',
  link:'<path d="M10 13.5a4 4 0 0 0 6 0l3.5-3.5a4 4 0 0 0-5.7-5.7l-2 2m.2 4.2a4 4 0 0 0-6 0l-3.5 3.5a4 4 0 0 0 5.7 5.7l2-2"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 5V4H6a2 2 0 0 0-2 2v9h1"/>',
  qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM6 6h1v1H6zM17 6h1v1h-1zM6 17h1v1H6zM14 14h3m4 0v3h-3v4m-4-3v3m6 0h1"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  ban:'<circle cx="12" cy="12" r="8"/><path d="m6.3 6.3 11.4 11.4"/>',
  check:'<path d="m5 12 5 5 9-10"/>',
  spark:'<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10-6 0-10-4-10-10Z"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(element => { element.innerHTML = icon(element.dataset.icon); });

const limits = LOCK_LIMIT;
let locks = [new Set(),new Set()];
let banned = new Set();
let result = null;
let toastTimer;
let saved = [];
try {
  const values = JSON.parse(localStorage.getItem('duo-roll-v1') || '[]');
  if (Array.isArray(values)) saved = values.filter(item => item?.decks?.length && item.decks.every(deck => deck.cards?.length === 8 && deck.cards.every(name => cardMap.has(name)))).map(withLoadouts);
} catch { saved = []; }

const modeDescriptions = {
  tight:'Favor familiar card combos and 2v2 pairings.',
  balanced:'Mix strong combos with a wider card pool.',
  wild:'Try more unusual picks with the same coverage checks.',
};
const historyKey = 'duo-roll-history-v1';
const recentRolls = [];
try {
  const stored = JSON.parse(localStorage.getItem(historyKey) || '[]');
  if (Array.isArray(stored)) for (const roll of stored.slice(0, HISTORY_LIMIT)) {
    if (!Array.isArray(roll?.decks) || ![1, 2].includes(roll.decks.length)) continue;
    if (!roll.decks.every(deck => Array.isArray(deck?.cards) && deck.cards.length === 8
      && new Set(deck.cards).size === 8 && deck.cards.every(name => cardMap.has(name))
      && deck.cards.includes(deck.win))) continue;
    recentRolls.push({decks: roll.decks.map(({cards, win}) => ({cards, win}))});
  }
} catch { /* Storage is optional; keep rolling in memory. */ }
function persistHistory() {
  try { localStorage.setItem(historyKey, JSON.stringify(recentRolls.map(roll => ({
    decks: roll.decks.map(({cards, win}) => ({cards, win})),
  })))); } catch { /* Storage can be unavailable or full. */ }
}
const gameFormat = () => choice('format');
const isSolo = () => gameFormat() === 'solo';
const deckSignature = roll => JSON.stringify(roll.decks.map(deck => [deck.signature,...slotNames.map(slot => deck.slots[slot]),deck.slots.tower]));
const prettyCost = card => card.name === 'Spirit Empress' ? '3/6' : card.name === 'Mirror' ? '?' : card.cost;
const playable = [...cards].sort((a,b) => a.name.localeCompare(b.name));
const slotLabels = {evo:'Evolution',hero:'Hero / Champion',wild:'Wild',tower:'Tower troop'};
const formBadges = {evo:'EVO',hero:'HERO',champion:'CHAMP'};
const formTotals = Object.values(forms).reduce((total,card) => ({
  evo:total.evo+Number(Boolean(card.evo)),
  hero:total.hero+Number(Boolean(card.hero)),
}),{evo:0,hero:0});

function message(text) {
  const toast = byId('toast');
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.hidden = false;
  toastTimer = setTimeout(() => {toast.hidden = true;},2800);
}

function cardButton(name,player,form) {
  const card = cardMap.get(name);
  const fromPool = player === undefined;
  const markers = fromPool ? locks.map((set,index) => set.has(name) && (!isSolo() || !index) ? 'P'+(index+1) : '').filter(Boolean)
    : locks[player].has(name) ? ['locked'] : [];
  const isBanned = fromPool && banned.has(name);
  const selected = fromPool ? isBanned || markers.length>0 : markers.length>0;
  const control = fromPool ? 'data-pool-card' : `data-deck-card data-player="${player}"`;
  const artwork = forms[name]?.[form]?.art || card.art;
  const image = artwork
    ? `<img class="card-art" src="${artwork}" alt="" ${fromPool ? 'loading="lazy"' : ''} decoding="async">`
    : `<span class="card-art card-placeholder">${card.name.slice(0,1)}</span>`;
  const label = form ? formLabel(name,form) : name;
  const title = fromPool ? [label,...markers.map(value => 'locked for '+value),isBanned ? 'banned' : ''].filter(Boolean).join(', ')
    : `${markers.length ? 'Unlock' : 'Lock'} ${label} for player ${player+1}`;
  const badge = form ? `<span class="form-badge ${form}" aria-hidden="true">${formBadges[form]}</span>` : '';
  const portrait = fromPool ? image + badge : `<span class="card-portrait">${image}${badge}</span>`;
  return `<button type="button" class="card-button ${card.rarity}${form ? ' form-'+form : ''}${markers.length?' marked':''}${isBanned?' banned':''}" ${control} data-name="${name}" title="${title}" aria-label="${title}" aria-pressed="${selected}"><span class="cost" aria-hidden="true">${prettyCost(card)}</span>${markers.length||isBanned ? `<span class="lock-mark" aria-hidden="true">${isBanned ? icon('ban') : fromPool ? markers.join('/') : icon('lock')}</span>` : ''}${portrait}<span class="card-name">${name}</span></button>`;
}

function slotView(deck,index,slot) {
  const id = `slot-${index}-${slot}`;
  const chosen = deck.slots[slot];
  const rawOptions = slot === 'tower'
    ? towerTroops.map(card => [card.id,card.name])
    : slotOptions(deck,slot).map(token => {
      const item = readToken(token);
      return [token,item ? formLabel(item.name,item.form) : 'Empty'];
    });
  const options = rawOptions.map(([value,label]) => `<option value="${value}"${value===chosen ? ' selected' : ''}>${label}</option>`).join('');
  return `<div class="slot-select slot-${slot}"><label for="${id}">${slotLabels[slot]}<span class="sr-only"> for player ${index+1}</span></label><select id="${id}" data-slot="${slot}" data-player="${index}">${options}</select></div>`;
}

function deckView(deck,index,solo) {
  const link = linkFor(deck);
  const estimate = deck.cards.includes('Mirror') || deck.cards.includes('Spirit Empress');
  return `<article class="deck panel">
    <div class="deck-header"><div>
      <p class="player">${icon('person')}${solo ? 'YOUR DECK' : 'PLAYER '+(index+1)}</p>
      <h3>${deck.label}</h3>
    </div><span class="elixir" title="${estimate ? 'Estimated average elixir' : 'Average elixir'}">${icon('elixir')}${estimate ? '≈' : ''}${average(deck.cards).toFixed(1)}</span></div>
    <div class="card-grid">${arrangedCards(deck).map(({name,form})=>cardButton(name,index,form)).join('')}</div>
    <div class="slot-grid">${[...slotNames,'tower'].map(slot=>slotView(deck,index,slot)).join('')}</div>
    <div class="deck-foot">
      <p>Win condition <strong>${deck.win}</strong></p>
      <div class="copy-actions"><a class="outline-button copy-deck" href="${link}" target="_blank" rel="noopener">${icon('link')}<span>Copy to Clash</span></a>
        <button type="button" class="icon-button" data-qr="${index}" title="Scan on phone" aria-label="Show player ${index+1} deck QR code">${icon('qr')}</button>
        <button type="button" class="icon-button" data-copy="${index}" title="Copy deck link" aria-label="Copy player ${index+1} deck link">${icon('copy')}</button>
      </div>
    </div>
  </article>`;
}

function coverageView(roll) {
  const c = ownCoverage(roll.decks.flatMap(deck => deck.cards));
  const labels = [['Air defense',c.air],['Small spell',c.small],['Heavy / building spell',c.heavy],['Tank defense',c.stops]];
  const chips = labels.filter(([,score])=>score).map(([label])=>`<span class="cover">${icon('check')}${label}</span>`).join('');
  return `<section class="team-panel panel" aria-label="${roll.decks.length>1 ? 'Team game plan' : 'Game plan'}">
    <span class="team-icon" data-icon="spark">${icon('spark')}</span>
    <div><div class="team-top"><h3>${roll.decks.length>1 ? roll.title : 'Game plan'}</h3>
    ${roll.observed ? '<span class="team-label" title="This pairing of win conditions appeared in RoyaleTrack’s 2v2 data.">Tracked matchup</span>' : ''}</div>
    <p class="team-copy">${roll.tactic}</p><div class="coverage-row">${chips}</div></div></section>`;
}

function syncControls() {
  byId('roll-label').textContent = isSolo() ? 'Roll a deck' : 'Roll the duo';
  byId('mode-hint').textContent = modeDescriptions[choice('mode')];
  byId('pool-p2').hidden = isSolo();
  if (isSolo() && choice('pool-action') === 'p2') document.querySelector('input[value="p1"]').checked = true;
  const prefCount = locks[0].size + (isSolo() ? 0 : locks[1].size) + banned.size;
  byId('pref-count').textContent = prefCount;
  byId('pref-count').hidden = prefCount === 0;
  byId('saved-count').textContent = saved.length;
  byId('saved-count').hidden = saved.length === 0;
  const hasResult = Boolean(result);
  const resultSolo = result?.decks.length === 1;
  byId('result-title').textContent = resultSolo ? 'Your solo-queue deck' : 'Your 2v2 lineup';
  byId('save').disabled = !hasResult;
  const isSaved = hasResult && saved.some(item => deckSignature(item)===deckSignature(result));
  byId('save').setAttribute('aria-pressed',String(isSaved));
  byId('save').lastElementChild.textContent = isSaved ? 'Saved' : resultSolo ? 'Save deck' : 'Save duo';
}

function render(animate=false) {
  syncControls();
  if (!result) return;
  const solo = result.decks.length === 1;
  byId('output').innerHTML = `<div class="${animate ? 'reveal' : ''}"><div class="lineup${solo ? ' solo' : ''}">${result.decks.map((deck,index)=>deckView(deck,index,solo)).join('')}</div><p class="import-note">${icon('link')}Deck links include the eight cards and tower troop. Enable the shown Evos and Heroes in Clash Royale.</p>${coverageView(result)}</div>`;
}

function roll(animate=true) {
  const options = {
    mode:choice('mode'), format:gameFormat(), style:byId('style').value,
    locks:locks.map(set=>[...set]), banned:[...banned], recent:recentRolls,
  };
  const next = generate(options);
  const error = byId('error');
  error.hidden = Boolean(next);
  if (!next) {
    error.textContent = 'No lineup matched those settings. Try Surprise me or change a lock or ban.';
    return;
  }
  recentRolls.unshift(next);
  if (recentRolls.length > HISTORY_LIMIT) recentRolls.pop();
  persistHistory();
  result = withLoadouts(next);
  render(animate);
}

function editPreference(name,action) {
  if (action === 'ban') {
    if (banned.delete(name)) return true;
    locks.forEach(set => set.delete(name));
    banned.add(name);
    return true;
  }
  const i = Number(action.slice(1))-1;
  const list = locks[i];
  if (list.delete(name)) return true;
  if (list.size >= limits) {
    return false;
  }
  banned.delete(name);
  list.add(name);
  return true;
}

function renderPool() {
  const search = byId('card-search').value.trim().toLowerCase();
  const filter = byId('card-filter').value;
  const form = ['evo','hero'].includes(filter) ? filter : '';
  const matches = playable.filter(card => {
    const label = form ? formLabel(card.name,form) : card.name;
    if (!label.toLowerCase().includes(search)) return false;
    if (filter==='locked') return locks[0].has(card.name) || (!isSolo() && locks[1].has(card.name));
    if (filter==='banned') return banned.has(card.name);
    if (filter==='champion') return card.rarity === 'champion';
    if (form) return Boolean(forms[card.name]?.[form]);
    return filter==='all' || card.type===filter;
  });
  const p2 = isSolo() ? '' : ` · P2 ${locks[1].size}/${limits} locked`;
  byId('pool-summary').textContent = `${cards.length+towerTroops.length} cards · ${formTotals.evo} Evolutions · ${formTotals.hero} Heroes`;
  byId('pool-preferences').textContent = `P1 ${locks[0].size}/${limits} locked${p2} · ${banned.size} banned`;
  byId('pool-actions').hidden = filter==='tower';
  const towers = ['all','tower'].includes(filter) ? towerTroops.filter(card=>card.name.toLowerCase().includes(search)) : [];
  const towerMarkup = towers.map(card => `<div class="card-button tower-card ${card.rarity}"><img class="card-art" src="${card.art}" alt="" loading="lazy"><span class="form-badge tower" aria-hidden="true">TOWER</span><span class="card-name">${card.name}</span></div>`).join('');
  const battleMarkup = matches.map(card=>cardButton(card.name,undefined,form)).join('');
  byId('pool-detail').textContent = filter==='tower' ? 'Choose a tower troop from the selector under each deck.'
    : form ? 'Lock its base card here, then set the form in a deck slot.' : 'Up to 3 locks per player. Applied on your next roll.';
  byId('pool-grid').innerHTML = towerMarkup + battleMarkup || '<p>No matching cards.</p>';
}

function persistSaved() {
  try {
    localStorage.setItem('duo-roll-v1',JSON.stringify(saved));
    return true;
  } catch {
    return false;
  }
}

function renderSaved() {
  byId('saved-list').innerHTML = saved.length ? saved.map((item,i)=>`<div class="saved-row"><div><strong>${item.title}</strong><small>${item.decks.map(deck=>deck.label).join(' + ')}</small></div><div><button type="button" class="outline-button" data-load="${i}">Load</button><button type="button" class="icon-button" aria-label="Remove ${item.title}" data-remove="${i}">${icon('x')}</button></div></div>`).join('')
    : '<p>Your saved rolls will appear here. Save a duo or deck from the generator to keep it.</p>';
}

function toggleSave() {
  if (!result) return;
  const index = saved.findIndex(item => deckSignature(item)===deckSignature(result));
  if (index >= 0) saved.splice(index,1);
  else saved.unshift(result);
  const persisted = persistSaved();
  syncControls();
  message(index >= 0 ? 'Roll removed.' : persisted ? 'Roll saved on this device.' : 'Roll saved for this session.');
}

async function copyDeck(index) {
  const link = linkFor(result.decks[index]);
  try {
    await navigator.clipboard.writeText(link);
    message('Deck link copied.');
  } catch {
    window.prompt('Copy the deck link',link);
  }
}

function showQr(index) {
  const deck = result.decks[index];
  const link = linkFor(deck);
  const matrix = qrcode(0,'M');
  matrix.addData(link);
  matrix.make();
  byId('qr-image').src = matrix.createDataURL(5,20);
  byId('qr-link').href = link;
  byId('qr-title').textContent = `Scan ${result.decks.length === 1 ? 'your deck' : 'Player '+(index+1)+'’s deck'}`;
  byId('qr-slots').innerHTML = slotNames.map(slot => {
    const item = readToken(deck.slots[slot]);
    return item ? `<li><strong>${slotLabels[slot]}</strong> ${formLabel(item.name,item.form)}</li>` : '';
  }).join('');
  byId('qr').showModal();
}

function restoreCardFocus(container,name,player) {
  const item = [...container.querySelectorAll('[data-name]')].find(card => card.dataset.name === name && (player===undefined || card.dataset.player===player));
  if (item) item.focus({preventScroll:true});
}

document.addEventListener('click',event => {
  const openButton = event.target.closest('[data-open]');
  if (openButton) {
    const dialog = byId(openButton.dataset.open);
    if (dialog.id === 'pool') {
      byId('pool-note').textContent='';
      byId('card-search').value='';
      byId('card-filter').value='all';
      renderPool();
    }
    if (dialog.id === 'saved') renderSaved();
    dialog.showModal();
    return;
  }
  const closeButton = event.target.closest('[data-close]');
  if (closeButton) {
    closeButton.closest('dialog').close();
    return;
  }
  const poolCard = event.target.closest('[data-pool-card]');
  if (poolCard) {
    const currentAction = choice('pool-action');
    const changed = editPreference(poolCard.dataset.name,currentAction);
    byId('pool-note').textContent = changed ? '' : 'Unlock one card on that player before adding another.';
    if (changed) {
      render();
      renderPool();
      restoreCardFocus(byId('pool-grid'),poolCard.dataset.name);
    }
    return;
  }
  const deckCard = event.target.closest('[data-deck-card]');
  if (deckCard) {
    const {name,player} = deckCard.dataset;
    const wasLocked = locks[player].has(name);
    if (editPreference(name,'p'+(Number(player)+1))) {
      render();
      restoreCardFocus(byId('output'),name,player);
      message(wasLocked ? `${name} unlocked.` : `${name} locked for Player ${Number(player)+1}.`);
    } else message('Unlock a card first. The limit is 3 per player.');
    return;
  }
  const copy = event.target.closest('[data-copy]');
  if (copy) copyDeck(Number(copy.dataset.copy));
  const qr = event.target.closest('[data-qr]');
  if (qr) showQr(Number(qr.dataset.qr));
  const load = event.target.closest('[data-load]');
  if (load) {
    result = saved[Number(load.dataset.load)];
    document.querySelector(`input[name="format"][value="${result.decks.length === 1 ? 'solo' : 'duo'}"]`).checked=true;
    byId('saved').close();
    byId('error').hidden = true;
    render(true);
  }
  const remove = event.target.closest('[data-remove]');
  if (remove) {
    saved.splice(Number(remove.dataset.remove),1);
    persistSaved();
    renderSaved();
    syncControls();
  }
});

byId('output').addEventListener('change',event => {
  const select = event.target.closest('[data-slot]');
  if (!select) return;
  const player = Number(select.dataset.player);
  const next = changeSlot(result.decks[player],select.dataset.slot,select.value);
  if (!next) return;
  result = {...result,decks:result.decks.map((deck,index)=>index===player ? next : deck)};
  render();
  byId(select.id).focus({preventScroll:true});
});

byId('roll').addEventListener('click',() => roll());
byId('save').addEventListener('click',toggleSave);
byId('card-search').addEventListener('input',renderPool);
byId('card-filter').addEventListener('change',renderPool);
byId('clear-prefs').addEventListener('click',() => {
  locks = [new Set(),new Set()];
  banned = new Set();
  byId('pool-note').textContent='';
  render();
  renderPool();
});
document.querySelectorAll('input[name="format"], input[name="mode"]').forEach(input=>input.addEventListener('change',() => {
  syncControls();
  if (input.name === 'format') roll();
}));
document.addEventListener('keydown',event => {
  if (event.key.toLowerCase() !== 'r' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
  if (document.querySelector('dialog[open]') || event.target.matches('input,textarea,select')) return;
  event.preventDefault();
  roll();
});

roll(false);
