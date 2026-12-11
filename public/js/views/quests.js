import { api } from '../api.js';
import { icon } from '../icons.js';
import { esc, fmt, badgeTile, progressBar, DISCLAIMER, emptyState } from '../ui.js';

function questCard(q, tone) {
  const completed = q.completed;
  const claimed = q.claimed;
  const stateClass = claimed ? 'claimed' : completed ? 'done' : '';
  const xp = `+${q.xpReward} XP`;
  return `<article class="quest-card ${stateClass}">
    <div class="quest-top">
      <div>
        <h3 class="quest-title">${esc(q.title)}</h3>
        <p class="card-sub">${esc(q.description)}</p>
      </div>
      <span class="quest-xp">${xp}</span>
    </div>
    ${progressBar(q.value, q.target, completed ? 'gold' : tone)}
    <div class="row" style="justify-content:space-between">
      <span class="quest-count">${q.value} / ${q.target} ${esc(q.unit)}</span>
      ${claimed
        ? `<span class="chip chip-gold">${icon('check')} Reward claimed</span>`
        : completed
          ? `<button class="btn btn-sm btn-primary" type="button" data-claim="${esc(q.code)}" data-period="${esc(q.periodStart)}">Claim ${q.xpReward} XP</button>`
          : `<span class="chip">${q.period === 'day' ? 'Ends today' : 'Ends Sunday'}</span>`}
    </div>
  </article>`;
}

export function renderQuests(root, ctx) {
  const { state } = ctx;
  const daily = state.quests.filter((q) => q.period === 'day');
  const weekly = state.quests.filter((q) => q.period === 'week');
  const earned = state.badges.filter((b) => b.earned);
  const pending = state.quests.filter((q) => q.completed && !q.claimed);

  root.innerHTML = `
    <div class="page-head">
      <span class="eyebrow">Quests · Level ${state.progress.level} ${esc(state.progress.title)}</span>
      <h1>Small quests, real habits.</h1>
      <p class="lede">Every meal you log earns XP. Quests pay a bonus when you finish them, and you
        claim that bonus yourself. Streaks and badges are worked out from your log — nothing is faked.</p>
    </div>

    ${pending.length ? `<div class="card" style="border-color:var(--gold);background:var(--gold-soft);margin-bottom:var(--s-4)">
      <div class="row" style="justify-content:space-between">
        <div><strong>${pending.length} quest${pending.length > 1 ? 's' : ''} ready to claim</strong>
        <p class="small" style="color:#5b4b16">You finished the work — collect the XP.</p></div>
        <a class="btn btn-sm btn-ink" href="#daily-quests">Claim now ${icon('arrow')}</a>
      </div>
    </div>` : ''}

    <section id="daily-quests" aria-labelledby="daily-h" style="margin-bottom:var(--s-5)">
      <div class="row" style="justify-content:space-between;margin-bottom:var(--s-3)">
        <h2 id="daily-h" style="font-size:var(--step-3)">Today's quests</h2>
        <span class="chip">${daily.filter((q) => q.claimed).length} / ${daily.length} claimed</span>
      </div>
      <div class="grid cols-2">${daily.map((q) => questCard(q, 'accent')).join('')}</div>
    </section>

    <section aria-labelledby="weekly-h" style="margin-bottom:var(--s-5)">
      <div class="row" style="justify-content:space-between;margin-bottom:var(--s-3)">
        <h2 id="weekly-h" style="font-size:var(--step-3)">This week's quests</h2>
        <span class="chip">${weekly.filter((q) => q.claimed).length} / ${weekly.length} claimed</span>
      </div>
      <div class="grid">${weekly.map((q) => questCard(q, '')).join('')}</div>
    </section>

    <div class="split">
      <section aria-labelledby="badges-h">
        <div class="row" style="justify-content:space-between;margin-bottom:var(--s-3)">
          <h2 id="badges-h" style="font-size:var(--step-3)">Badges</h2>
          <span class="chip chip-gold">${earned.length} of ${state.badges.length} earned</span>
        </div>
        <div class="badges">${state.badges.map(badgeTile).join('')}</div>
        <p class="small muted" style="margin-top:var(--s-3)">Greyed badges are still locked. Each one is
          checked against your real log every time the board loads.</p>
      </section>

      <aside class="grid" style="align-content:start">
        <section class="card card-flat" style="background:var(--surface-sunk)">
          <h2 style="font-size:var(--step-2)">How XP works</h2>
          <table style="width:100%;border-collapse:collapse;margin-top:var(--s-3);font-size:var(--step-0)">
            <tbody>
              <tr><td style="padding:6px 0">Log any meal</td><td style="text-align:right;font-weight:700">+10 XP</td></tr>
              <tr><td style="padding:6px 0">Veg portion in a meal</td><td style="text-align:right;font-weight:700">+5 XP (max 2)</td></tr>
              <tr><td style="padding:6px 0">Finish a daily quest</td><td style="text-align:right;font-weight:700">+20 to +30 XP</td></tr>
              <tr><td style="padding:6px 0">Finish a weekly quest</td><td style="text-align:right;font-weight:700">+60 to +100 XP</td></tr>
              <tr><td style="padding:6px 0">New level</td><td style="text-align:right;font-weight:700">every 250 XP</td></tr>
            </tbody>
          </table>
          <p class="small muted" style="margin-top:var(--s-3)">Deleting a log entry also removes the XP it gave you, so the number always matches your log.</p>
        </section>

        <section class="card card-flat">
          <h2 style="font-size:var(--step-2)">Recent XP</h2>
          ${state.xpHistory.length === 0
            ? emptyState({ iconName: 'bolt', title: 'No XP yet', body: 'Log your first meal and the XP history starts here.', action: '<a class="btn btn-sm btn-primary" href="#/log">Log a meal</a>' })
            : `<ul style="list-style:none;padding:0;margin:var(--s-3) 0 0;display:grid;gap:10px">
                ${state.xpHistory.map((x) => `<li class="row" style="justify-content:space-between;font-size:var(--step-0)">
                  <span>${esc(x.reason)}</span>
                  <span class="chip chip-gold numbers">+${x.amount}</span>
                </li>`).join('')}
              </ul>`}
        </section>
      </aside>
    </div>

    <p class="disclaimer">${esc(DISCLAIMER)}</p>`;

  root.querySelectorAll('[data-claim]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        const response = await api.claim(btn.dataset.claim, btn.dataset.period);
        ctx.setState(response.state);
        ctx.toast(`Quest reward claimed. +${response.xpReward} XP`);
        ctx.refresh();
      } catch (error) {
        btn.disabled = false;
        ctx.fail(error.message);
      }
    });
  });
}
