import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, fmt, mealRow, errorState, emptyState } from '../ui.js';

export function renderLog(root, ctx) {
  const { config } = ctx;
  const date = ctx.params.get('date') ?? ctx.state.date;
  const initialSlot = ctx.params.get('slot') ?? 'lunch';

  let day = ctx.state.date === date ? ctx.state : null;
  let catalog = [];
  let selected = null;
  let mode = 'catalog';
  let slot = config.slots.some((s) => s.id === initialSlot) ? initialSlot : 'lunch';
  let portion = 'medium';

  const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long'
  });

  root.innerHTML = `
    <div class="page-head">
      <span class="eyebrow">Food log · ${esc(dateLabel)}</span>
      <h1>Log what you ate.</h1>
      <p class="lede">Search the sample catalog or type your own meal. Portions scale the nutrition
        figures; a custom meal uses a rough estimate and says so.</p>
    </div>

    <div class="split">
      <section class="card">
        <form id="log-form" novalidate>
          <div class="field">
            <label for="log-date">Day</label>
            <input class="input" type="date" id="log-date" name="date" value="${esc(date)}" max="${esc(ctx.state.serverToday)}" />
            <p class="hint">You can backfill earlier days; future dates are blocked.</p>
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:8px">Which meal?</legend>
            <div class="seg" role="group" aria-label="Meal slot" id="slot-seg">
              ${config.slots.map((s) => `<button type="button" data-slot="${s.id}" aria-pressed="${s.id === slot}">${esc(s.label)}</button>`).join('')}
            </div>
          </fieldset>

          <div class="row" style="gap:var(--s-2);margin-bottom:var(--s-3)">
            <button class="btn btn-sm" type="button" id="mode-catalog" aria-pressed="true">Search the catalog</button>
            <button class="btn btn-sm btn-ghost" type="button" id="mode-custom" aria-pressed="false">Something else</button>
          </div>

          <div id="catalog-panel">
            <div class="field">
              <label for="food-search">Find a meal</label>
              <div style="position:relative">
                <input class="input" id="food-search" type="search" placeholder="Search 42 sample meals…" autocomplete="off"
                  aria-controls="food-results" aria-describedby="food-hint" />
              </div>
              <p class="hint" id="food-hint">Filtered to this meal slot and your preferences are shown as chips.</p>
            </div>
            <ul id="food-results" role="listbox" aria-label="Matching meals"
              style="list-style:none;padding:0;margin:0;max-height:280px;overflow:auto;display:grid;gap:6px"></ul>
            <div id="food-selected" hidden style="margin-top:var(--s-3)">
              <span class="chip chip-accent" style="padding:8px 12px;font-size:var(--step-0)">
                <span id="food-selected-name"></span>
                <button type="button" id="food-clear" aria-label="Clear selected meal"
                  style="border:0;background:none;cursor:pointer;color:inherit;display:inline-flex;padding:0">${icon('x')}</button>
              </span>
            </div>
          </div>

          <div id="custom-panel" hidden>
            <div class="field">
              <label for="custom-name">What did you eat?</label>
              <input class="input" id="custom-name" maxlength="60" placeholder="e.g. Mum's lentil bake" />
              <p class="hint">Nutrition is a rough estimate based on portion size, and it is labelled as such in the log.</p>
            </div>
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:8px">Portion</legend>
            <div class="seg" role="group" aria-label="Portion size" id="portion-seg">
              <button type="button" data-portion="small" aria-pressed="false">Small</button>
              <button type="button" data-portion="medium" aria-pressed="true">Medium</button>
              <button type="button" data-portion="large" aria-pressed="false">Large</button>
            </div>
          </fieldset>

          <p class="error-msg" id="log-error" role="alert" hidden style="margin-bottom:var(--s-3)"></p>

          <button class="btn btn-primary btn-block" type="submit" id="log-submit">${icon('plus')} Add to log</button>
          <p class="card-sub" style="margin-top:var(--s-3)">Each logged meal is worth 10 XP, plus up to 10 XP for veg portions.</p>
        </form>
      </section>

      <section class="card" id="day-card" style="align-self:start">
        <h2>This day so far</h2>
        <p class="card-sub" id="day-sub">${esc(dateLabel)}</p>
        <div id="day-body" aria-live="polite"></div>
      </section>
    </div>`;

  const form = root.querySelector('#log-form');
  const results = root.querySelector('#food-results');
  const search = root.querySelector('#food-search');
  const selectedWrap = root.querySelector('#food-selected');
  const selectedName = root.querySelector('#food-selected-name');
  const errorBox = root.querySelector('#log-error');
  const submit = root.querySelector('#log-submit');
  const dayBody = root.querySelector('#day-body');
  const daySub = root.querySelector('#day-sub');

  function setError(message) {
    errorBox.innerHTML = `${icon('alert')} <span>${esc(message)}</span>`;
    errorBox.hidden = !message;
  }

  function drawDay() {
    if (!day) {
      dayBody.innerHTML = '<div class="sk-card skeleton" style="height:80px"></div>';
      return;
    }
    daySub.textContent = `${day.today.entries.length} meal${day.today.entries.length === 1 ? '' : 's'} · ${fmt(day.today.totals.kcal)} kcal · ${fmt(day.today.totals.protein)} g protein · ${fmt(day.today.totals.fibre)} g fibre`;
    if (day.today.entries.length === 0) {
      dayBody.innerHTML = emptyState({
        iconName: 'log',
        title: 'An empty page',
        body: 'Log the next thing you eat — even a rough entry keeps the streak and the quest track moving.'
      });
      return;
    }
    dayBody.innerHTML = `<ul class="meal-list">${day.today.entries
      .map((e) => mealRow({ ...e, slotLabel: config.slots.find((s) => s.id === e.slot)?.label ?? e.slot }, { deletable: true }))
      .join('')}</ul>
      <div class="row" style="margin-top:var(--s-4);gap:var(--s-2)">
        <span class="chip chip-go">${fmt(day.today.totals.vegPortions)} veg portions</span>
        <span class="chip">${fmt(day.today.totals.carbs)} g carbs</span>
        <span class="chip">${fmt(day.today.totals.fat)} g fat</span>
      </div>`;

    dayBody.querySelectorAll('[data-delete]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const response = await api.deleteEntry(Number(btn.dataset.delete));
          day = response.state;
          ctx.setState(response.state);
          drawDay();
          ctx.toast('Entry removed, along with its XP.');
        } catch (error) {
          btn.disabled = false;
          ctx.fail(error.message);
        }
      });
    });
  }

  function drawResults() {
    const q = search.value.trim().toLowerCase();
    const matches = catalog
      .filter((f) => f.slots.includes(slot))
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.tags.some((t) => t.includes(q)))
      .slice(0, 10);

    if (!matches.length) {
      results.innerHTML = `<li class="small muted" style="padding:10px 4px">No catalog meal matches. Try “Something else” and type what you ate.</li>`;
      return;
    }
    results.innerHTML = matches.map((f) => `
      <li role="option" aria-selected="${selected?.id === f.id}">
        <button type="button" class="meal" data-pick="${esc(f.id)}" style="width:100%;text-align:left;cursor:pointer">
          <span class="emoji" aria-hidden="true">${esc(f.emoji)}</span>
          <span>
            <span class="mn">${esc(f.name)}</span><br />
            <span class="mm">${fmt(f.kcal)} kcal · ${f.protein} g protein · ${f.fibre} g fibre${f.veg ? ` · ${f.veg} veg` : ''}</span>
          </span>
          <span class="chip">${f.prep} min</span>
        </button>
      </li>`).join('');

    results.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selected = catalog.find((f) => f.id === btn.dataset.pick) ?? null;
        selectedName.textContent = selected ? `${selected.emoji} ${selected.name}` : '';
        selectedWrap.hidden = !selected;
        setError('');
        drawResults();
      });
    });
  }

  for (const btn of root.querySelectorAll('#slot-seg button')) {
    btn.addEventListener('click', () => {
      slot = btn.dataset.slot;
      for (const b of root.querySelectorAll('#slot-seg button')) b.setAttribute('aria-pressed', String(b === btn));
      drawResults();
    });
  }
  for (const btn of root.querySelectorAll('#portion-seg button')) {
    btn.addEventListener('click', () => {
      portion = btn.dataset.portion;
      for (const b of root.querySelectorAll('#portion-seg button')) b.setAttribute('aria-pressed', String(b === btn));
    });
  }

  root.querySelector('#mode-catalog').addEventListener('click', () => setMode('catalog'));
  root.querySelector('#mode-custom').addEventListener('click', () => setMode('custom'));

  function setMode(next) {
    mode = next;
    root.querySelector('#catalog-panel').hidden = mode !== 'catalog';
    root.querySelector('#custom-panel').hidden = mode !== 'custom';
    root.querySelector('#mode-catalog').setAttribute('aria-pressed', String(mode === 'catalog'));
    root.querySelector('#mode-custom').setAttribute('aria-pressed', String(mode === 'custom'));
    root.querySelector('#mode-catalog').classList.toggle('btn-ghost', mode !== 'catalog');
    root.querySelector('#mode-custom').classList.toggle('btn-ghost', mode !== 'custom');
    setError('');
    if (mode === 'custom') root.querySelector('#custom-name').focus();
  }

  root.querySelector('#food-clear').addEventListener('click', () => {
    selected = null;
    selectedWrap.hidden = true;
    drawResults();
    search.focus();
  });

  search.addEventListener('input', drawResults);

  root.querySelector('#log-date').addEventListener('change', (event) => {
    const next = event.target.value;
    if (next) ctx.go('log', { date: next });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    setError('');

    const payload = { slot, portion, date };
    if (mode === 'catalog') {
      if (!selected) {
        setError('Pick a meal from the list, or switch to “Something else”.');
        search.focus();
        return;
      }
      payload.foodId = selected.id;
    } else {
      const name = root.querySelector('#custom-name').value.trim();
      if (name.length < 2) {
        setError('Give the meal a name of at least two characters.');
        root.querySelector('#custom-name').focus();
        return;
      }
      payload.name = name;
    }

    submit.disabled = true;
    const beforeXp = day?.progress.xp ?? 0;
    try {
      const response = await api.log(payload);
      const gained = response.state.progress.xp - beforeXp;
      day = response.state.date === date ? response.state : day;
      ctx.setState(response.state);
      drawDay();
      selected = null;
      selectedWrap.hidden = true;
      root.querySelector('#custom-name').value = '';
      drawResults();
      ctx.toast(`Added to ${dateLabel}. +${gained} XP`);
    } catch (error) {
      setError(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  // initial data
  if (!day) {
    api.state(date).then((next) => {
      day = next;
      ctx.setState(next);
      drawDay();
    }).catch((error) => {
      dayBody.innerHTML = errorState(error.message);
      dayBody.querySelector('[data-retry]').onclick = () => location.reload();
    });
  } else {
    drawDay();
  }

  api.foods('', slot).then((response) => {
    catalog = response.foods;
    drawResults();
  }).catch((error) => {
    results.innerHTML = `<li class="small muted" style="padding:10px 4px">Could not load the catalog: ${esc(error.message)}</li>`;
  });
}
