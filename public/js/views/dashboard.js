import { icon } from '../icons.js';
import { esc, fmt, goalRow, mealRow, slotMeta, weekTrack, xpRail, emptyState, badgeTile, DISCLAIMER } from '../ui.js';

export function renderDashboard(root, ctx) {
  const { state, config } = ctx;
  const { progress, today } = state;
  const name = esc(state.profile.displayName);
  const dailyQuest = state.quests.find((q) => q.code === 'daily-meals');
  const vegQuest = state.quests.find((q) => q.code === 'weekly-veg');
  const nextQuest = state.quests.find((q) => !q.claimed) ?? dailyQuest;

  const mealsToday = progress.mealsToday;
  const mealGoal = today.goals.meals;
  let headline = 'Log your first meal, start the quest.';
  if (mealsToday >= (dailyQuest?.target ?? 2) && mealsToday > 0) headline = 'Today\'s quest is cleared. Keep the streak alive.';
  else if (mealsToday > 0) headline = 'One more meal clears today\'s quest.';
  else if (mealsToday === 0 && state.today.entries.length > 0) headline = 'Keep going — the quest track is open.';

  const toClear = Math.max(0, (dailyQuest?.target ?? 2) - mealsToday);
  const heroLine = mealsToday === 0
    ? 'Two meals today clears the daily quest. Pick a suggestion or log what you actually ate — either one counts.'
    : toClear === 0
      ? `That is ${mealsToday} logged ${mealsToday === 1 ? 'meal' : 'meals'} today. The daily quest paid out; tomorrow keeps the streak.`
      : `You are ${toClear} ${toClear === 1 ? 'meal' : 'meals'} away from the daily quest. It counts whatever you ate, as long as you log it.`;

  const dayName = new Date(`${state.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });

  root.innerHTML = `
    <section class="hero">
      <span class="eyebrow">Quest board · Level ${progress.level} ${esc(progress.title)}</span>
      <h1>${esc(headline)}</h1>
      <p>${esc(heroLine)}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/log">${icon('plus')} Log a meal</a>
        <a class="btn" href="#/planner">${icon('planner')} Open the planner</a>
      </div>
      ${xpRail(progress)}
    </section>

    <div class="statband" style="margin-top:var(--s-4)">
      <div class="stat accent">
        <span class="num">${progress.streak}</span>
        <span class="lbl">day streak ${progress.streak > 0 ? icon('flame', 'ic ic-inline') : ''}</span>
      </div>
      <div class="stat">
        <span class="num">${mealsToday}<span class="muted" style="font-size:var(--step-1)"> / ${mealGoal}</span></span>
        <span class="lbl">meals logged today</span>
      </div>
      <div class="stat go">
        <span class="num">${today.totals.vegPortions}<span class="muted" style="font-size:var(--step-1)"> / ${today.goals.veg}</span></span>
        <span class="lbl">fruit &amp; veg portions</span>
      </div>
      <div class="stat gold">
        <span class="num">${fmt(progress.xp)}</span>
        <span class="lbl">total XP · Level ${progress.level}</span>
      </div>
    </div>

    <div class="split" style="margin-top:var(--s-4)">
      <section class="card">
        <div class="row" style="justify-content:space-between">
          <div>
            <h2>Today's plate</h2>
            <p class="card-sub">${esc(dayName)}</p>
          </div>
          <a class="btn btn-sm" href="#/log">Open the log ${icon('arrow')}</a>
        </div>

        ${today.entries.length === 0
          ? emptyState({
              iconName: 'log',
              title: 'Nothing logged yet today',
              body: 'Log breakfast, lunch or anything you actually ate. A rough estimate is fine — consistency beats precision.',
              action: `<a class="btn btn-primary" href="#/log?slot=breakfast">${icon('plus')} Log breakfast</a>`
            })
          : `<ul class="meal-list">${today.entries
              .map((e) => mealRow({ ...e, slotLabel: slotMeta(config, e.slot).label }))
              .join('')}</ul>`}

        <div style="margin-top:var(--s-4)">
          ${goalRow('Meals today', mealsToday, mealGoal, 'meals', 'accent')}
          ${goalRow('Fruit & veg', today.totals.vegPortions, today.goals.veg, 'portions')}
          ${goalRow('Protein today', today.totals.protein, 70, 'g')}
        </div>
        <p class="card-sub" style="margin-top:var(--s-3)">
          Today: ${fmt(today.totals.kcal)} kcal · ${fmt(today.totals.fibre)} g fibre · ${fmt(today.totals.protein)} g protein
        </p>
      </section>

      <div class="grid" style="align-content:start">
        <section class="card card-flat" style="background:var(--surface-sunk)">
          <h2 style="font-size:var(--step-2)">This week</h2>
          <p class="card-sub">Meals logged per day, Monday to Sunday.</p>
          ${weekTrack(state.week)}
          <p class="small muted" style="margin-top:var(--s-3)">
            ${vegQuest ? `${vegQuest.value} of ${vegQuest.target} weekly veg portions collected.` : ''}
          </p>
        </section>

        <section class="card card-flat">
          <div class="row" style="justify-content:space-between;align-items:baseline">
            <h2 style="font-size:var(--step-2)">Next quest</h2>
            <a class="small" href="#/quests">All quests</a>
          </div>
          ${nextQuest ? `
            <p style="margin-top:var(--s-3);font-family:var(--font-display);font-weight:700;font-size:var(--step-2)">${esc(nextQuest.title)}</p>
            <p class="card-sub">${esc(nextQuest.description)}</p>
            <div style="margin-top:var(--s-3)">
              <div class="gr-head row" style="justify-content:space-between;font-size:var(--step--1);font-weight:600">
                <span>${nextQuest.value} / ${nextQuest.target} ${esc(nextQuest.unit)}</span>
                <span class="chip chip-gold">${nextQuest.xpReward} XP</span>
              </div>
              <div class="bar ${nextQuest.completed ? 'gold' : 'accent'}" style="margin-top:6px">
                <span style="width:${Math.min(100, Math.round((nextQuest.value / nextQuest.target) * 100))}%"></span>
              </div>
            </div>
            ${nextQuest.completed && !nextQuest.claimed
              ? `<a class="btn btn-sm btn-ink" style="margin-top:var(--s-4)" href="#/quests">Claim ${nextQuest.xpReward} XP ${icon('arrow')}</a>`
              : `<a class="btn btn-sm" style="margin-top:var(--s-4)" href="#/planner">Plan the next meal ${icon('arrow')}</a>`}
          ` : '<p class="card-sub" style="margin-top:var(--s-3)">All quests cleared. New ones arrive next week.</p>'}
        </section>

        <section class="card card-flat">
          <div class="row" style="justify-content:space-between;align-items:baseline">
            <h2 style="font-size:var(--step-2)">Badges</h2>
            <span class="chip">${state.badges.filter((b) => b.earned).length} / ${state.badges.length}</span>
          </div>
          <div class="badges" style="margin-top:var(--s-3)">
            ${state.badges.slice(0, 3).map(badgeTile).join('')}
          </div>
        </section>
      </div>
    </div>

    <p class="disclaimer">${esc(DISCLAIMER)}</p>
    <p class="small muted" style="margin-top:var(--s-3)">
      Hello ${name} — your preferences filter every suggestion. <a href="#/settings">Adjust them in settings</a>.
    </p>`;
}
