import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, fmt, DISCLAIMER } from '../ui.js';

export function renderSettings(root, ctx) {
  const { config, state } = ctx;
  const p = state.profile;

  root.innerHTML = `
    <div class="page-head">
      <span class="eyebrow">Profile · Member since ${esc(new Date(p.memberSince).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }))}</span>
      <h1>Your preferences, your rules.</h1>
      <p class="lede">Changes apply to the next set of suggestions. This prototype has one profile and no accounts.
        In a public deployment, visitors use the same demo data. Do not enter personal or health information.</p>
    </div>

    <div class="split">
      <section class="card">
        <h2>Preferences</h2>
        <form id="settings-form" novalidate style="margin-top:var(--s-4)">
          <div class="field">
            <label for="set-name">Display name</label>
            <input class="input" id="set-name" name="displayName" maxlength="40" value="${esc(p.displayName)}" />
          </div>

          <div class="field">
            <label for="set-diet">Eating pattern</label>
            <select class="select" id="set-diet" name="dietaryPattern">
              ${config.dietaryPatterns.map((d) => `<option value="${d.id}" ${p.dietaryPattern === d.id ? 'selected' : ''}>${esc(d.label)}</option>`).join('')}
            </select>
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:8px">Allergies</legend>
            <div class="checks">
              ${config.allergens.map((a) => `<label class="check">
                <input type="checkbox" name="allergies" value="${a}" ${p.allergies.includes(a) ? 'checked' : ''} />
                ${esc(a[0].toUpperCase() + a.slice(1))}</label>`).join('')}
            </div>
          </fieldset>

          <div class="field">
            <label for="set-dislikes">Dislikes</label>
            <input class="input" id="set-dislikes" name="dislikes" value="${esc(p.dislikes.join(', '))}"
              placeholder="comma separated, e.g. mushroom, olives" />
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:8px">Goals</legend>
            <div class="checks">
              ${config.goals.map((g) => `<label class="check">
                <input type="checkbox" name="goals" value="${g.id}" ${p.goals.includes(g.id) ? 'checked' : ''} />
                ${esc(g.label)}</label>`).join('')}
            </div>
          </fieldset>

          <div class="grid cols-2" style="gap:var(--s-3)">
            <div class="field" style="margin:0">
              <label for="set-meals">Meals a day goal</label>
              <input class="input" id="set-meals" type="number" name="dailyMealGoal" min="1" max="8" value="${p.dailyMealGoal}" />
            </div>
            <div class="field" style="margin:0">
              <label for="set-veg">Fruit &amp; veg goal</label>
              <input class="input" id="set-veg" type="number" name="dailyVegGoal" min="1" max="12" value="${p.dailyVegGoal}" />
            </div>
          </div>

          <p class="error-msg" id="set-error" role="alert" hidden style="margin-bottom:var(--s-3)"></p>
          <p class="small" id="set-saved" role="status" style="color:var(--go);font-weight:600;margin-bottom:var(--s-3)" hidden>
            ${icon('check')} Saved — suggestions use these settings now.
          </p>
          <button class="btn btn-primary" type="submit" id="set-save">Save preferences</button>
        </form>
      </section>

      <aside class="grid" style="align-content:start">
        <section class="card card-flat">
          <h2 style="font-size:var(--step-2)">Your data</h2>
          <p class="small" style="color:#33374f;margin-top:var(--s-2)">
            ${fmt(state.totals.allMeals)} meals logged in total · ${fmt(state.progress.xp)} XP ·
            ${state.badges.filter((b) => b.earned).length} badges earned · longest streak ${state.progress.longestStreak} days.
          </p>
          <hr class="divider" />
          <h3 style="font-size:var(--step-1)">Clear demo data</h3>
          <p class="small muted" style="margin-top:4px">Deletes every meal, quest reward, badge and XP point
            but keeps your preferences. Useful before a demo or a marking session.</p>
          <div id="reset-area" style="margin-top:var(--s-3)">
            <button class="btn btn-sm" type="button" id="reset-open">${icon('trash')} Clear my log and XP</button>
          </div>
        </section>

        <section class="card card-flat" style="background:var(--surface-sunk)">
          <h2 style="font-size:var(--step-2)">What this prototype is not</h2>
          <ul class="small" style="color:#33374f;padding-left:1.1rem;margin-top:var(--s-2);display:grid;gap:6px">
            <li>Not a medical device and not dietary advice.</li>
            <li>Not a trained AI model — the planner scores a 42-meal sample catalog with visible rules.</li>
            <li>Not connected to a nutrition database; values are approximate teaching figures.</li>
            <li>One profile, no accounts or passwords. A public deployment shares that profile between visitors.</li>
            <li>Not evaluated with real users yet.</li>
          </ul>
          <a class="btn btn-sm" style="margin-top:var(--s-3)" href="#/quests">See how rewards work ${icon('arrow')}</a>
        </section>

        <section class="card card-flat">
          <h2 style="font-size:var(--step-2)">Accessibility</h2>
          <p class="small" style="color:#33374f;margin-top:var(--s-2)">
            Keyboard focus is visible on every control, all actions are reachable without a mouse, and
            animation stops when your system asks for reduced motion. Text contrast is at least 4.5:1.
          </p>
        </section>
      </aside>
    </div>

    <p class="disclaimer">${esc(DISCLAIMER)}</p>`;

  const form = root.querySelector('#settings-form');
  const errorBox = root.querySelector('#set-error');
  const saved = root.querySelector('#set-saved');
  const saveBtn = root.querySelector('#set-save');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.hidden = true;
    saved.hidden = true;
    const data = new FormData(form);
    const payload = {
      displayName: String(data.get('displayName') ?? '').trim(),
      dietaryPattern: data.get('dietaryPattern'),
      allergies: data.getAll('allergies'),
      dislikes: String(data.get('dislikes') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      goals: data.getAll('goals'),
      dailyMealGoal: Number(data.get('dailyMealGoal')),
      dailyVegGoal: Number(data.get('dailyVegGoal'))
    };
    saveBtn.disabled = true;
    try {
      const next = await api.saveProfile(payload);
      ctx.setState(next);
      saved.hidden = false;
      ctx.toast('Preferences saved.');
    } catch (error) {
      errorBox.innerHTML = `${icon('alert')} <span>${esc(error.message)}</span>`;
      errorBox.hidden = false;
    } finally {
      saveBtn.disabled = false;
    }
  });

  const resetArea = root.querySelector('#reset-area');
  root.querySelector('#reset-open').addEventListener('click', () => {
    resetArea.innerHTML = `
      <p class="small" style="font-weight:600;margin-bottom:var(--s-2)">This removes all logged meals and XP. Continue?</p>
      <div class="row">
        <button class="btn btn-sm btn-primary" type="button" id="reset-yes">Yes, clear it</button>
        <button class="btn btn-sm btn-ghost" type="button" id="reset-no">Keep my data</button>
      </div>`;
    resetArea.querySelector('#reset-no').addEventListener('click', () => {
      resetArea.innerHTML = `<button class="btn btn-sm" type="button" id="reset-open">${icon('trash')} Clear my log and XP</button>`;
      location.reload();
    });
    resetArea.querySelector('#reset-yes').addEventListener('click', async (event) => {
      event.target.disabled = true;
      try {
        const next = await api.reset();
        ctx.setState(next);
        ctx.toast('Demo data cleared. Preferences kept.');
        ctx.refresh();
      } catch (error) {
        ctx.fail(error.message);
      }
    });
  });
}
