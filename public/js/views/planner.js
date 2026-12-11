import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, fmt, skeletonCards, errorState, emptyState } from '../ui.js';

const SLOT_HINTS = {
  breakfast: 'Morning fuel: something with fibre or protein keeps you going until lunch.',
  lunch: 'Midday: a bigger plate that covers a few veg portions at once.',
  dinner: 'Evening: lighter options, with protein so you are not hungry at midnight.',
  snack: 'Between meals: fruit, nuts or legumes beat a biscuit.'
};

function guessSlot() {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 18) return 'snack';
  return 'dinner';
}

function dietLabel(config, id) {
  return { vegan: 'Vegan', vegetarian: 'Vegetarian', pescatarian: 'Pescatarian', omnivore: 'Any diet' }[id] ?? id;
}

function suggestionCard(item, config, isTop) {
  const f = item.food;
  return `<article class="sugg ${isTop ? 'top' : ''}">
    <div class="sugg-head">
      <span class="sugg-emoji" aria-hidden="true">${esc(f.emoji)}</span>
      <div>
        <h3 class="sugg-title">${esc(f.name)}</h3>
        <p class="sugg-meta">${fmt(f.kcal)} kcal · ${f.protein} g protein · ${f.fibre} g fibre · ${f.prep} min · ${dietLabel(config, f.dietary)}</p>
        <div class="row" style="gap:6px;margin-top:8px">
          ${f.veg > 0 ? `<span class="chip chip-go">${f.veg} veg portion${f.veg > 1 ? 's' : ''}</span>` : ''}
          ${f.tags.includes('high-fibre') ? '<span class="chip">High fibre</span>' : ''}
          ${f.prep <= 15 ? '<span class="chip">Quick</span>' : ''}
        </div>
      </div>
    </div>
    <ul class="reasons">
      ${item.reasons.map((r) => `<li>${icon('check')}<span>${esc(r)}</span></li>`).join('')}
    </ul>
    <div class="sugg-actions">
      <button class="btn btn-primary btn-sm" type="button" data-log="${esc(f.id)}">
        ${icon('plus')} Log this ${f.veg > 0 ? `· +${10 + Math.min(f.veg, 2) * 5} XP` : '· +10 XP'}
      </button>
      <button class="btn btn-sm btn-ghost" type="button" data-skip="${esc(f.id)}">Not for me</button>
    </div>
  </article>`;
}

export function renderPlanner(root, ctx) {
  const { config, state } = ctx;
  const slot = ctx.params.get('slot') ?? guessSlot();
  const date = state.date;

  root.innerHTML = `
    <div class="page-head">
      <span class="eyebrow">Meal planner · rule-based, not a trained model</span>
      <h1>Pick a meal, see why it fits.</h1>
      <p class="lede">Every suggestion comes with its reasons: your diet, your allergies, the fibre and
        protein in the plate, and what you have eaten lately. Reload the way you eat — or ignore it.</p>
    </div>

    <div class="split">
      <div>
        <div class="row" style="justify-content:space-between;margin-bottom:var(--s-4)">
          <div class="seg" role="group" aria-label="Choose a meal slot" id="slot-seg">
            ${config.slots.map((s) => `<button type="button" data-slot="${s.id}" aria-pressed="${s.id === slot}">
              ${esc(s.label)}</button>`).join('')}
          </div>
          <span class="chip chip-gold">+10 XP per logged meal</span>
        </div>
        <p class="card-sub" style="margin:-8px 0 var(--s-4)">${esc(SLOT_HINTS[slot] ?? '')}</p>
        <div id="suggestions" aria-live="polite">${skeletonCards(2)}</div>
      </div>

      <aside class="grid" style="align-content:start">
        <section class="card card-flat" style="background:var(--surface-sunk)">
          <h2 style="font-size:var(--step-2)">How these suggestions are made</h2>
          <ol class="small" style="padding-left:1.1rem;margin:var(--s-3) 0 0;color:#33374f;display:grid;gap:6px">
            <li>Remove meals that contain one of your allergies.</li>
            <li>Keep meals that fit your eating pattern.</li>
            <li>Remove anything you listed as a dislike.</li>
            <li>Score the rest: veg portions, fibre, protein, prep time, your goals.</li>
            <li>Send the top three, each with the reasons that gave it its score.</li>
          </ol>
          <p class="small muted" style="margin-top:var(--s-3)" id="planner-meta"></p>
        </section>

        <section class="card card-flat" style="border-style:dashed">
          <h2 style="font-size:var(--step-2)">Please read</h2>
          <p class="small" style="color:#33374f;margin-top:var(--s-2)">
            This is a local simulation, not AI trained on nutrition data. The 42-meal catalog is a
            teaching sample with approximate values. Nothing here is medical or dietary advice —
            check with a qualified professional before changing how you eat.
          </p>
          <a class="btn btn-sm" style="margin-top:var(--s-3)" href="#/settings">Adjust my preferences ${icon('arrow')}</a>
        </section>
      </aside>
    </div>`;

  const seg = root.querySelector('#slot-seg');
  const area = root.querySelector('#suggestions');
  const metaLine = root.querySelector('#planner-meta');
  let currentSlot = slot;

  async function load(targetSlot, focusFirst = false) {
    currentSlot = targetSlot;
    for (const btn of seg.querySelectorAll('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.slot === targetSlot));
    }
    area.innerHTML = skeletonCards(2);
    try {
      const result = await api.suggestions(targetSlot, date);
      renderList(result);
      if (focusFirst) area.querySelector('button')?.focus();
    } catch (error) {
      area.innerHTML = errorState(error.message);
      area.querySelector('[data-retry]').onclick = () => load(targetSlot);
    }
  }

  function renderList(result) {
    const { suggestions, meta } = result;
    const excluded = meta.excludedAllergen + meta.excludedDiet + meta.excludedDislike;
    metaLine.textContent = `${meta.considered} meals considered for this slot${excluded ? `, ${excluded} hidden by your preferences` : ''}.`;
    if (!suggestions.length) {
      area.innerHTML = emptyState({
        iconName: 'planner',
        title: 'No meals match this slot yet',
        body: 'Your allergies or dislikes may be filtering everything out for this meal. Loosen a preference, or log a custom meal instead.',
        action: `<div class="row" style="justify-content:center"><a class="btn btn-sm" href="#/settings">Edit preferences</a>
                 <a class="btn btn-sm btn-primary" href="#/log?slot=${encodeURIComponent(currentSlot)}">Log a custom meal</a></div>`
      });
      return;
    }
    area.innerHTML = `
      <div class="sugg-list">${suggestions.map((s, i) => suggestionCard(s, config, i === 0)).join('')}</div>
      <p class="small muted" style="margin-top:var(--s-4)">${esc(result.note)}</p>`;

    area.querySelectorAll('[data-log]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const before = ctx.state.progress.xp;
        try {
          const response = await api.log({ slot: currentSlot, foodId: btn.dataset.log, date, source: 'planner' });
          ctx.setState(response.state);
          const gained = response.state.progress.xp - before;
          ctx.toast(`Logged. +${gained} XP — the quest track moved.`);
          await load(currentSlot);
        } catch (error) {
          btn.disabled = false;
          ctx.fail(error.message);
        }
      });
    });

    area.querySelectorAll('[data-skip]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const next = await api.dismiss(btn.dataset.skip, currentSlot, date);
          renderList(next);
        } catch (error) {
          btn.disabled = false;
          ctx.fail(error.message);
        }
      });
    });
  }

  seg.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-slot]');
    if (btn && btn.dataset.slot !== currentSlot) load(btn.dataset.slot);
  });

  load(slot);
}
