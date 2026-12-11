import { api } from './api.js';
import { icon } from './icons.js';
import { esc, errorState } from './ui.js';
import { renderOnboarding } from './views/onboarding.js';
import { renderDashboard } from './views/dashboard.js';
import { renderPlanner } from './views/planner.js';
import { renderLog } from './views/log.js';
import { renderQuests } from './views/quests.js';
import { renderSettings } from './views/settings.js';

const APP_NAME = 'NutriQuest AI';

const ROUTES = [
  { id: 'dashboard', label: 'Today', icon: 'dashboard', title: 'Today', render: renderDashboard },
  { id: 'planner', label: 'Planner', icon: 'planner', title: 'Meal planner', render: renderPlanner },
  { id: 'log', label: 'Log', icon: 'log', title: 'Food log', render: renderLog },
  { id: 'quests', label: 'Quests', icon: 'quests', title: 'Quests & badges', render: renderQuests },
  { id: 'settings', label: 'Settings', icon: 'settings', title: 'Profile & settings', render: renderSettings }
];

const app = {
  config: null,
  state: null,
  route: 'dashboard',
  params: new URLSearchParams(),
  error: null
};

const main = document.getElementById('main');
const rail = document.getElementById('rail');
const tabs = document.getElementById('tabs');
const levelChip = document.getElementById('level-chip');
const levelNum = document.getElementById('level-num');
const xpNum = document.getElementById('xp-num');

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const route = ROUTES.find((r) => r.id === path);
  return { route: route ? route.id : 'dashboard', params: new URLSearchParams(qs) };
}

function navigate(route, params = {}) {
  const qs = new URLSearchParams(params).toString();
  location.hash = `#/${route}${qs ? `?${qs}` : ''}`;
}

const TOAST_MS = 8000;

function setTitle(page) {
  document.title = page ? `${page} · ${APP_NAME}` : APP_NAME;
}

function toast(message, tone = 'good') {
  const wrap = document.getElementById('toasts');
  const node = document.createElement('div');
  node.className = `toast ${tone === 'bad' ? 'bad' : ''}`;
  node.innerHTML = `${icon(tone === 'bad' ? 'alert' : 'bolt')}
    <span class="toast-msg">${esc(message)}</span>
    <button class="toast-x" type="button" aria-label="Dismiss notification">${icon('x')}</button>`;
  wrap.append(node);

  let timer = 0;
  let closing = false;
  const dismiss = () => {
    if (closing) return;
    closing = true;
    clearTimeout(timer);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      node.style.transition = 'opacity .2s ease';
      node.style.opacity = '0';
    }
    setTimeout(() => node.remove(), reduce ? 0 : 220);
  };
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(dismiss, TOAST_MS);
  };
  const pause = () => clearTimeout(timer);

  node.querySelector('.toast-x').addEventListener('click', dismiss);
  node.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') dismiss();
  });
  node.addEventListener('mouseenter', pause);
  node.addEventListener('mouseleave', () => {
    if (!node.contains(document.activeElement)) start();
  });
  node.addEventListener('focusin', pause);
  node.addEventListener('focusout', (event) => {
    if (!node.contains(event.relatedTarget)) start();
  });
  start();
}

function buildNav() {
  const current = app.route;
  rail.innerHTML = ROUTES.map((r) => `
    <button class="rail-btn" type="button" data-route="${r.id}" ${current === r.id ? 'aria-current="page"' : ''}>
      ${icon(r.icon)}<span>${esc(r.title)}</span>
    </button>`).join('') + `
    <p class="rail-note">Local prototype · data stays in a SQLite file on this machine.</p>`;

  tabs.innerHTML = ROUTES.map((r) => `
    <button class="tab" type="button" data-route="${r.id}" ${current === r.id ? 'aria-current="page"' : ''}>
      ${icon(r.icon)}<span>${esc(r.label)}</span>
    </button>`).join('');

  for (const root of [rail, tabs]) {
    root.hidden = false;
    root.onclick = (event) => {
      const btn = event.target.closest('[data-route]');
      if (btn) navigate(btn.dataset.route);
    };
  }
}

function updateChrome() {
  const progress = app.state?.progress;
  levelChip.hidden = !progress;
  if (!progress) return;
  levelNum.textContent = String(progress.level);
  xpNum.textContent = `${progress.xp} XP`;
  levelChip.setAttribute('title', `Level ${progress.level} ${progress.title} — ${progress.xp} XP`);
}

function ctxForView() {
  return {
    config: app.config,
    state: app.state,
    params: app.params,
    go: navigate,
    toast,
    async refresh() {
      const y = window.scrollY;
      app.state = await api.state();
      render();
      window.scrollTo({ top: y });
    },
    setState(next) {
      app.state = next;
      updateChrome();
    },
    fail(message) {
      toast(message, 'bad');
    }
  };
}

function render() {
  const route = ROUTES.find((r) => r.id === app.route) ?? ROUTES[0];
  const y = window.scrollY;

  if (!app.state.profile.onboardingComplete) {
    rail.hidden = true;
    tabs.hidden = true;
    setTitle('Welcome');
    updateChrome();
    main.innerHTML = '';
    renderOnboarding(main, ctxForView());
    return;
  }

  buildNav();
  updateChrome();

  if (app.error) {
    setTitle('Something went wrong');
    main.innerHTML = `<h1 class="page-head-h" tabindex="-1" style="font-size:var(--step-3);margin-bottom:1rem">Something went wrong</h1>`
      + errorState(app.error);
    main.querySelector('[data-retry]').onclick = () => boot();
    return;
  }

  setTitle(route.title);
  main.innerHTML = '';
  try {
    route.render(main, ctxForView());
  } catch (error) {
    console.error(error);
    main.innerHTML = errorState('This screen could not be drawn. Reload the page to try again.');
  }
  window.scrollTo({ top: y });
  const heading = main.querySelector('h1');
  if (heading) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
}

function onHashChange() {
  const parsed = parseHash();
  app.route = parsed.route;
  app.params = parsed.params;
  if (app.route !== 'log' && app.state.date !== app.state.serverToday) {
    api.state()
      .then((today) => {
        app.state = today;
        render();
      })
      .catch(() => render());
    return;
  }
  render();
}

async function boot() {
  app.error = null;
  try {
    const [config, state] = await Promise.all([api.config(), api.state()]);
    app.config = config;
    app.state = state;
    onHashChange();
    window.addEventListener('hashchange', onHashChange);
  } catch (error) {
    app.error = error.message;
    setTitle('Connection problem');
    main.innerHTML = `<h1 style="font-size:var(--step-3);margin-bottom:1rem">NutriQuest AI</h1>`
      + errorState(error.message);
    const retry = main.querySelector('[data-retry]');
    if (retry) retry.onclick = () => location.reload();
  }
}

boot();
