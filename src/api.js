import { todayISO, isValidISODate, addDays } from './dates.js';
import { ALLERGENS, DIETARY_PATTERNS, GOAL_OPTIONS, SLOTS } from './catalog.js';
import { getFoods, getEntries, getProfile, buildState, listQuests } from './state.js';
import { rankFoods } from './recommend.js';
import { XP_RULES } from './rewards.js';
import { resetDemoData, createProfileRow } from './db.js';

const PORTION_FACTOR = { small: 0.75, medium: 1, large: 1.35 };
const CUSTOM_ESTIMATE = {
  small: { kcal: 250, protein: 10, carbs: 30, fat: 8, fibre: 3 },
  medium: { kcal: 400, protein: 16, carbs: 45, fat: 15, fibre: 5 },
  large: { kcal: 550, protein: 22, carbs: 60, fat: 22, fibre: 7 }
};

export class HttpError extends Error {
  constructor(status, message, field = null) {
    super(message);
    this.status = status;
    this.field = field;
  }
}

const isSlot = (v) => SLOTS.some((s) => s.id === v);
const isPortion = (v) => Object.hasOwn(PORTION_FACTOR, v);
const round1 = (n) => Math.round(n * 10) / 10;

function resolveDate(value, fallback = todayISO()) {
  if (value === undefined || value === null || value === '') return fallback;
  if (!isValidISODate(value)) throw new HttpError(400, 'Date must be in YYYY-MM-DD format.', 'date');
  return value;
}

export function validateProfilePatch(db, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Send a JSON object.');
  const current = getProfile(db);
  const next = { ...current };

  if ('displayName' in body) {
    const name = String(body.displayName ?? '').trim();
    if (name.length < 1 || name.length > 40) throw new HttpError(400, 'Name must be 1 to 40 characters.', 'displayName');
    next.displayName = name;
  }
  if ('dietaryPattern' in body) {
    if (!DIETARY_PATTERNS.some((p) => p.id === body.dietaryPattern)) {
      throw new HttpError(400, 'Unknown dietary pattern.', 'dietaryPattern');
    }
    next.dietaryPattern = body.dietaryPattern;
  }
  if ('allergies' in body) {
    if (!Array.isArray(body.allergies)) throw new HttpError(400, 'Allergies must be a list.', 'allergies');
    const bad = body.allergies.find((a) => !ALLERGENS.includes(a));
    if (bad) throw new HttpError(400, `Unknown allergen: ${bad}`, 'allergies');
    next.allergies = [...new Set(body.allergies)];
  }
  if ('dislikes' in body) {
    if (!Array.isArray(body.dislikes)) throw new HttpError(400, 'Dislikes must be a list.', 'dislikes');
    if (body.dislikes.length > 8) throw new HttpError(400, 'Add at most 8 dislikes.', 'dislikes');
    const cleaned = body.dislikes.map((d) => String(d).trim()).filter(Boolean);
    if (cleaned.some((d) => d.length < 2 || d.length > 30)) {
      throw new HttpError(400, 'Each dislike must be 2 to 30 characters.', 'dislikes');
    }
    next.dislikes = cleaned;
  }
  if ('goals' in body) {
    if (!Array.isArray(body.goals)) throw new HttpError(400, 'Goals must be a list.', 'goals');
    const bad = body.goals.find((g) => !GOAL_OPTIONS.some((o) => o.id === g));
    if (bad) throw new HttpError(400, `Unknown goal: ${bad}`, 'goals');
    next.goals = [...new Set(body.goals)];
  }
  if ('dailyMealGoal' in body) {
    const n = Number(body.dailyMealGoal);
    if (!Number.isInteger(n) || n < 1 || n > 8) throw new HttpError(400, 'Meal goal must be a whole number from 1 to 8.', 'dailyMealGoal');
    next.dailyMealGoal = n;
  }
  if ('dailyVegGoal' in body) {
    const n = Number(body.dailyVegGoal);
    if (!Number.isInteger(n) || n < 1 || n > 12) throw new HttpError(400, 'Veg goal must be a whole number from 1 to 12.', 'dailyVegGoal');
    next.dailyVegGoal = n;
  }
  if ('onboardingComplete' in body) next.onboardingComplete = Boolean(body.onboardingComplete);
  return next;
}

function saveProfile(db, next) {
  db.prepare(`UPDATE profile SET display_name = ?, dietary_pattern = ?, allergies = ?, dislikes = ?,
              goals = ?, daily_meal_goal = ?, daily_veg_goal = ?, onboarding_complete = ?, updated_at = ?
              WHERE id = 1`).run(
    next.displayName, next.dietaryPattern, JSON.stringify(next.allergies),
    JSON.stringify(next.dislikes), JSON.stringify(next.goals), next.dailyMealGoal,
    next.dailyVegGoal, next.onboardingComplete ? 1 : 0, new Date().toISOString()
  );
}

function addXp(db, code, amount, reason) {
  db.prepare('INSERT INTO xp_event (code, amount, reason, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(code) DO NOTHING')
    .run(code, amount, reason, new Date().toISOString());
}

export function createEntry(db, input) {
  const body = input ?? {};
  const slot = body.slot;
  if (!isSlot(slot)) throw new HttpError(400, 'Choose a meal slot: breakfast, lunch, dinner or snack.', 'slot');
  const date = resolveDate(body.date);
  if (date > addDays(todayISO(), 1)) throw new HttpError(400, 'You cannot log meals more than a day ahead.', 'date');
  const portion = body.portion ?? 'medium';
  if (!isPortion(portion)) throw new HttpError(400, 'Portion must be small, medium or large.', 'portion');
  const factor = PORTION_FACTOR[portion];
  const source = body.source === 'planner' ? 'planner' : body.foodId ? 'catalog' : 'custom';

  let row;
  let foodId = null;
  if (body.foodId) {
    const food = getFoods(db).find((f) => f.id === body.foodId);
    if (!food) throw new HttpError(404, 'That meal is not in the catalog.', 'foodId');
    foodId = food.id;
    row = {
      name: food.name,
      kcal: Math.round(food.kcal * factor),
      protein_g: round1(food.protein * factor),
      carbs_g: round1(food.carbs * factor),
      fat_g: round1(food.fat * factor),
      fibre_g: round1(food.fibre * factor),
      veg_portions: Math.round(food.veg * factor)
    };
  } else {
    const name = String(body.name ?? '').trim();
    if (name.length < 2 || name.length > 60) throw new HttpError(400, 'Describe the meal in 2 to 60 characters.', 'name');
    const est = CUSTOM_ESTIMATE[portion];
    row = { name, kcal: est.kcal, protein_g: est.protein, carbs_g: est.carbs, fat_g: est.fat, fibre_g: est.fibre, veg_portions: 0 };
  }

  const now = new Date().toISOString();
  const info = db.prepare(`INSERT INTO log_entry
    (profile_id, log_date, slot, food_id, name, portion, kcal, protein_g, carbs_g, fat_g, fibre_g, veg_portions, source, created_at)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    date, slot, foodId, row.name, portion, row.kcal, row.protein_g, row.carbs_g, row.fat_g,
    row.fibre_g, row.veg_portions, source, now
  );
  const id = Number(info.lastInsertRowid);
  addXp(db, `meal:${id}`, XP_RULES.meal, `Logged ${row.name}`);
  if (row.veg_portions > 0) {
    const portions = Math.min(row.veg_portions, XP_RULES.vegPortionsPerMealCap);
    addXp(db, `veg:${id}`, portions * XP_RULES.vegPerPortion, `${portions} veg portion${portions > 1 ? 's' : ''} in ${row.name}`);
  }
  return db.prepare('SELECT * FROM log_entry WHERE id = ?').get(id);
}

export function deleteEntry(db, id) {
  const entry = db.prepare('SELECT * FROM log_entry WHERE id = ?').get(id);
  if (!entry) throw new HttpError(404, 'That log entry no longer exists.');
  db.prepare('DELETE FROM log_entry WHERE id = ?').run(id);
  db.prepare("DELETE FROM xp_event WHERE code IN (?, ?)").run(`meal:${id}`, `veg:${id}`);
  return entry;
}

export function suggestionsFor(db, slot, date) {
  if (!isSlot(slot)) throw new HttpError(400, 'Choose a meal slot: breakfast, lunch, dinner or snack.', 'slot');
  const profile = getProfile(db);
  const recent = db.prepare('SELECT DISTINCT food_id FROM log_entry WHERE log_date IN (?, ?) AND food_id IS NOT NULL')
    .all(addDays(date, -1), addDays(date, -2)).map((r) => r.food_id);
  const dismissed = db.prepare('SELECT food_id FROM suggestion_dismissal WHERE log_date = ? AND slot = ?')
    .all(date, slot).map((r) => r.food_id);
  const { suggestions, meta } = rankFoods(getFoods(db), {
    pattern: profile.dietaryPattern,
    allergies: profile.allergies,
    dislikes: profile.dislikes,
    goals: profile.goals,
    slot,
    recentFoodIds: recent
  }, 4);
  return {
    slot,
    date,
    suggestions: suggestions
      .filter((s) => !dismissed.includes(s.food.id))
      .slice(0, 3),
    meta,
    note: `Rule-based suggestions from a ${getFoods(db).length}-meal sample catalog. Not medical or dietary advice.`
  };
}

export function claimQuest(db, code, periodStart) {
  const quest = db.prepare('SELECT * FROM quest WHERE code = ? AND period_start = ?').get(code, periodStart);
  if (!quest) throw new HttpError(404, 'That quest does not exist for this period.');
  const live = listQuests(db, todayISO()).find((q) => q.code === code && q.periodStart === periodStart);
  if (!live) throw new HttpError(404, 'That quest does not exist for this period.');
  if (live.claimed) throw new HttpError(409, 'This reward was already claimed.');
  if (!live.completed) throw new HttpError(409, 'Finish the quest before claiming the reward.');
  db.prepare('UPDATE quest SET claimed_at = ? WHERE code = ? AND period_start = ?')
    .run(new Date().toISOString(), code, periodStart);
  addXp(db, `quest:${code}:${periodStart}`, quest.xp_reward, `Quest reward: ${quest.title}`);
  return { code, xpReward: quest.xp_reward };
}

export function publicConfig() {
  return {
    appName: 'NutriQuest AI',
    slots: SLOTS,
    allergens: ALLERGENS,
    dietaryPatterns: DIETARY_PATTERNS,
    goals: GOAL_OPTIONS,
    xpRules: XP_RULES,
    disclaimer: 'Prototype for coursework. General food suggestions only — not medical advice. You can edit or ignore every suggestion.'
  };
}

export function ensureProfile(db) {
  if (!getProfile(db)) createProfileRow(db, { displayName: 'Demo Student' });
}

export function handleApi(db, method, pathname, query, body) {
  ensureProfile(db);
  const date = resolveDate(query.get('date'));

  if (method === 'GET' && pathname === '/api/health') {
    return [200, { ok: true, time: new Date().toISOString() }];
  }
  if (method === 'GET' && pathname === '/api/config') {
    return [200, publicConfig()];
  }
  if (method === 'GET' && pathname === '/api/state') {
    return [200, buildState(db, date)];
  }
  if (method === 'PUT' && pathname === '/api/profile') {
    const next = validateProfilePatch(db, body);
    saveProfile(db, next);
    return [200, buildState(db, date)];
  }
  if (method === 'GET' && pathname === '/api/foods') {
    const q = (query.get('q') ?? '').toLowerCase().trim();
    const slot = query.get('slot');
    let foods = getFoods(db);
    if (q) foods = foods.filter((f) => f.name.toLowerCase().includes(q) || f.tags.includes(q));
    if (slot) foods = foods.filter((f) => f.slots.includes(slot));
    return [200, { foods }];
  }
  if (method === 'GET' && pathname === '/api/log') {
    return [200, { date, entries: getEntries(db, date) }];
  }
  if (method === 'POST' && pathname === '/api/log') {
    const entry = createEntry(db, body);
    return [201, { entry, state: buildState(db, entry.log_date) }];
  }
  if (method === 'DELETE' && pathname === '/api/log') {
    const id = Number(query.get('id'));
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'A numeric entry id is required.', 'id');
    const entry = deleteEntry(db, id);
    return [200, { deleted: entry.id, state: buildState(db, entry.log_date) }];
  }
  if (method === 'GET' && pathname === '/api/suggestions') {
    return [200, suggestionsFor(db, query.get('slot') ?? 'lunch', date)];
  }
  if (method === 'POST' && /^\/api\/suggestions\/[^/]+\/dismiss$/.test(pathname)) {
    const foodId = decodeURIComponent(pathname.split('/')[3]);
    const slot = body?.slot;
    if (!isSlot(slot)) throw new HttpError(400, 'Choose a meal slot.', 'slot');
    const food = getFoods(db).find((f) => f.id === foodId);
    if (!food) throw new HttpError(404, 'That meal is not in the catalog.', 'foodId');
    db.prepare('INSERT INTO suggestion_dismissal (log_date, slot, food_id, created_at) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .run(date, slot, foodId, new Date().toISOString());
    return [200, suggestionsFor(db, slot, date)];
  }
  if (method === 'POST' && /^\/api\/quests\/[^/]+\/claim$/.test(pathname)) {
    const code = decodeURIComponent(pathname.split('/')[3]);
    const periodStart = body?.periodStart;
    if (!isValidISODate(periodStart)) throw new HttpError(400, 'periodStart must be a date.', 'periodStart');
    const result = claimQuest(db, code, periodStart);
    return [200, { ...result, state: buildState(db, date) }];
  }
  if (method === 'POST' && pathname === '/api/reset') {
    resetDemoData(db);
    return [200, buildState(db, todayISO())];
  }
  throw new HttpError(404, 'Unknown API route.');
}

export { listQuests };
