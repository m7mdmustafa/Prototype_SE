import { icon } from './icons.js';

export { icon };

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const fmt = (n) => new Intl.NumberFormat('en-GB').format(n ?? 0);
export const pct = (value, target) => (target <= 0 ? 0 : Math.min(100, Math.round((value / target) * 100)));

export function slotMeta(config, id) {
  return config.slots.find((s) => s.id === id) ?? { id, label: id, icon: '🍽️' };
}

export function eyebrow(text) {
  return `<span class="eyebrow">${esc(text)}</span>`;
}

export function progressBar(value, target, tone = '') {
  const width = pct(value, target);
  return `<div class="bar ${tone}" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${target}"
    aria-label="${value} of ${target}"><span style="width:${width}%"></span></div>`;
}

export function goalRow(label, value, target, unit = '', tone = '') {
  return `<div class="goal-row">
    <div class="gr-head"><span>${esc(label)}</span><span class="v">${fmt(value)} / ${fmt(target)} ${esc(unit)}</span></div>
    ${progressBar(value, target, tone)}
  </div>`;
}

export function mealRow(entry, { deletable = false } = {}) {
  return `<li class="meal">
    <span class="emoji" aria-hidden="true">${entry.emoji ?? '🍽️'}</span>
    <span>
      <span class="mn">${esc(entry.name)}</span><br />
      <span class="mm">${esc(entry.slotLabel ?? entry.slot)} · ${fmt(entry.kcal)} kcal · ${entry.protein}g protein${
        entry.vegPortions ? ` · ${entry.vegPortions} veg` : ''
      }${entry.source === 'custom' ? ' · rough estimate' : entry.source === 'planner' ? ' · from planner' : ''}</span>
    </span>
    ${deletable
      ? `<button class="delete-btn" type="button" data-delete="${entry.id}" aria-label="Delete ${esc(entry.name)}">${icon('trash')}</button>`
      : `<span class="chip chip-go">+10 XP</span>`}
  </li>`;
}

export function xpRail(progress) {
  const span = Math.max(1, progress.nextLevelXp - progress.levelStartXp);
  const into = progress.xp - progress.levelStartXp;
  const cells = 10;
  const on = Math.round((into / span) * cells);
  return `<div class="xp-rail">
    <div class="xp-rail-head">
      <span>XP ${fmt(progress.xp)} / ${fmt(progress.nextLevelXp)}</span>
      <span>Level ${progress.level} · ${esc(progress.title)}</span>
    </div>
    <div class="xp-track" role="progressbar" aria-valuenow="${progress.xp}" aria-valuemin="${progress.levelStartXp}"
      aria-valuemax="${progress.nextLevelXp}" aria-label="XP toward level ${progress.level + 1}">
      ${Array.from({ length: cells }, (_, i) => `<span class="xp-cell ${i < on ? 'on' : ''}"></span>`).join('')}
    </div>
    <div class="xp-legend"><span>${fmt(progress.xp - progress.levelStartXp)} XP this level</span><span>${fmt(progress.nextLevelXp - progress.xp)} XP to Level ${progress.level + 1}</span></div>
  </div>`;
}

export function weekTrack(week) {
  return `<div class="track" role="list" aria-label="This week">
    ${week.map((d) => {
      const label = new Date(`${d.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
      return `<div class="track-day ${d.meals > 0 ? 'on' : ''} ${d.isToday ? 'today' : ''} ${d.isFuture ? 'future' : ''}"
        role="listitem" aria-label="${label}: ${d.meals} meals logged">
        <span class="d">${esc(label)}</span>
        <span class="n">${d.meals || '·'}</span>
      </div>`;
    }).join('')}
  </div>`;
}

export function badgeTile(badge) {
  return `<div class="badge ${badge.earned ? 'earned' : ''}">
    <span class="bi" aria-hidden="true">${esc(badge.icon)}</span>
    <span class="bn">${esc(badge.name)}</span>
    <span class="bd">${esc(badge.description)}</span>
    <span class="sr-only">${badge.earned ? 'Earned' : 'Not earned yet'}</span>
  </div>`;
}

export function emptyState({ iconName = 'leaf', title, body, action = '' }) {
  return `<div class="state">
    <span class="si" aria-hidden="true">${icon(iconName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(body)}</p>
    ${action}
  </div>`;
}

export function errorState(message, retryLabel = 'Try again') {
  return `<div class="state state-error" role="alert">
    <span class="si" aria-hidden="true">${icon('alert')}</span>
    <h3>That did not load</h3>
    <p>${esc(message)}</p>
    <button class="btn" type="button" data-retry>${icon('refresh')} ${esc(retryLabel)}</button>
  </div>`;
}

export function skeletonCards(count = 2) {
  return `<div aria-hidden="true">${'<div class="sk-card skeleton"></div>'.repeat(count)}</div>`;
}

export const DISCLAIMER = `NutriQuest AI is a student prototype. Suggestions are general and educational,
not medical or dietary advice, and the nutrition figures are approximate. You can edit or ignore every suggestion.`;
