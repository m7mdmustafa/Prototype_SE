import { api }                         from '../api.js';
import { icon } from '../icons.js';
import { esc } from '../ui.js';

export function renderOnboarding(root, ctx) {
  const { config, state } = ctx;
  const profile = state.profile;

  root.innerHTML = `
    <section class="card" style="border-radius:26px;padding:clamp(1.25rem,1rem+2vw,2.5rem)">
      <div class="split" style="gap:var(--s-6);align-items:start">
        <div>
          <span class="eyebrow">Level 1 · Seedling</span>
          <h1 style="font-size:var(--step-4);max-width:16ch">Log a meal, clear a quest.</h1>
          <p class="lede" style="margin-top:var(--s-3);color:var(--muted);max-width:44ch">
            NutriQuest turns healthy eating into a small game: pick a suggested meal, log what you
            actually ate, and watch your quest track fill. Seven short answers — your name, how you
            eat, anything to avoid, your goals and two daily targets — and your board is ready.
          </p>
          <ul class="stack-sm" style="list-style:none;padding:0;margin-top:var(--s-5);font-size:var(--step-0)">
            <li class="row">${icon('check')}<span><strong>You choose.</strong> Every suggestion can be edited or ignored.</span></li>
            <li class="row">${icon('check')}<span><strong>Course demo.</strong> One profile, no accounts. A public deployment is shared; use sample data only and do not enter personal or health information.</span></li>
            <li class="row">${icon('check')}<span><strong>No medical claims.</strong> General food ideas only — this is a course prototype.</span></li>
          </ul>
        </div>

        <form id="onboard" novalidate style="background:var(--surface);border:2px solid var(--border);border-radius:20px;padding:var(--s-5)">
          <h2 style="font-size:var(--step-3);margin-bottom:var(--s-4)">Set up your profile</h2>

          <div class="field">
            <label for="ob-name">What should we call you?</label>
            <input class="input" id="ob-name" name="displayName" autocomplete="given-name" maxlength="40"
              value="${esc(profile.displayName ?? '')}" required />
            <p class="error-msg" id="ob-name-err" hidden></p>
          </div>

          <div class="field">
            <label for="ob-diet">How do you eat?</label>
            <select class="select" id="ob-diet" name="dietaryPattern">
              ${config.dietaryPatterns.map((p) => `<option value="${p.id}" ${profile.dietaryPattern === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
            </select>
            <p class="hint">Suggestions are filtered to this pattern. You can change it any time.</p>
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:6px">Any allergies?</legend>
            <p class="hint" style="margin-bottom:8px">Meals containing these are removed from your suggestions.</p>
            <div class="checks">
              ${config.allergens.map((a) => `<label class="check">
                <input type="checkbox" name="allergies" value="${a}" ${profile.allergies.includes(a) ? 'checked' : ''} />
                ${esc(a[0].toUpperCase() + a.slice(1))}</label>`).join('')}
            </div>
          </fieldset>

          <div class="field">
            <label for="ob-dislikes">Anything you would rather not see?</label>
            <input class="input" id="ob-dislikes" name="dislikes" placeholder="e.g. mushroom, olives"
              value="${esc(profile.dislikes.join(', '))}" />
            <p class="hint">Separate with commas. Up to eight words.</p>
          </div>

          <fieldset>
            <legend class="legend" style="margin-bottom:8px">What are you working on?</legend>
            <div class="checks">
              ${config.goals.map((g) => `<label class="check">
                <input type="checkbox" name="goals" value="${g.id}" ${profile.goals.includes(g.id) ? 'checked' : ''} />
                ${esc(g.label)}</label>`).join('')}
            </div>
          </fieldset>

          <div class="grid cols-2" style="gap:var(--s-3)">
            <div class="field" style="margin:0">
              <label for="ob-meals">Meals a day goal</label>
              <input class="input" id="ob-meals" type="number" name="dailyMealGoal" min="1" max="8" step="1" value="${profile.dailyMealGoal}" />
            </div>
            <div class="field" style="margin:0">
              <label for="ob-veg">Fruit &amp; veg portions</label>
              <input class="input" id="ob-veg" type="number" name="dailyVegGoal" min="1" max="12" step="1" value="${profile.dailyVegGoal}" />
            </div>
          </div>

          <p class="error-msg" id="ob-error" role="alert" hidden style="margin-bottom:var(--s-3)"></p>

          <button class="btn btn-primary btn-block" type="submit" style="margin-top:var(--s-2)">
            Start my quest ${icon('arrow')}
          </button>
          <p class="disclaimer">By continuing you accept that this is a university prototype: values are
            approximate and nothing here is medical advice.</p>
        </form>
      </div>
    </section>`;

  const form = root.querySelector('#onboard');
  const nameInput = root.querySelector('#ob-name');
  const nameErr = root.querySelector('#ob-name-err');
  const formErr = root.querySelector('#ob-error');
  const submit = form.querySelector('button[type=submit]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    nameErr.hidden = true;
    formErr.hidden = true;
    nameInput.removeAttribute('aria-invalid');

    const data = new FormData(form);
    const displayName = String(data.get('displayName') ?? '').trim();
    if (displayName.length < 1) {
      nameErr.textContent = 'Please enter a name (a nickname is fine).';
      nameErr.hidden = false;
      nameInput.setAttribute('aria-invalid', 'true');
      nameInput.focus();
      return;
    }

    const payload = {
      displayName,
      dietaryPattern: data.get('dietaryPattern'),
      allergies: data.getAll('allergies'),
      dislikes: String(data.get('dislikes') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      goals: data.getAll('goals'),
      dailyMealGoal: Number(data.get('dailyMealGoal')),
      dailyVegGoal: Number(data.get('dailyVegGoal')),
      onboardingComplete: true
    };

    submit.disabled = true;
    submit.textContent = 'Saving…';
    try {
      const next = await api.saveProfile(payload);
      ctx.setState(next);
      ctx.toast('Profile saved. Welcome to the quest board.');
      ctx.go('dashboard');
    } catch (error) {
      formErr.textContent = error.message;
      formErr.hidden = false;
      submit.disabled = false;
      submit.innerHTML = `Start my quest ${icon('arrow')}`;
      if (error.field === 'displayName') nameInput.focus();
    }
  });
}
