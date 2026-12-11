import { addDays, weekStart, weekDates, lastNDates, todayISO } from './dates.js';
import { QUEST_DEFS, BADGE_CRITERIA, computeStreak, computeLongestStreak, levelFor } from './rewards.js';

const num = (row) => ({
  ...row,
  protein_g: Number(row.protein_g),
  carbs_g: Number(row.carbs_g),
  fat_g: Number(row.fat_g),
  fibre_g: Number(row.fibre_g)
});

export function getProfile(db) {
  const row = db.prepare('SELECT * FROM profile WHERE id = 1').get();
  if (!row) return null;
  return {
    displayName: row.display_name,
    dietaryPattern: row.dietary_pattern,
    allergies: JSON.parse(row.allergies),
    dislikes: JSON.parse(row.dislikes),
    goals: JSON.parse(row.goals),
    dailyMealGoal: row.daily_meal_goal,
    dailyVegGoal: row.daily_veg_goal,
    onboardingComplete: row.onboarding_complete === 1,
    memberSince: row.created_at
  };
}

export function getFoods(db) {
  return db.prepare('SELECT * FROM food ORDER BY name').all().map((row) => ({
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    slots: JSON.parse(row.slots),
    category: row.category,
    kcal: row.kcal,
    protein: row.protein_g,
    carbs: row.carbs_g,
    fat: row.fat_g,
    fibre: row.fibre_g,
    veg: row.veg_portions,
    tags: JSON.parse(row.tags),
    allergens: JSON.parse(row.allergens),
    prep: row.prep_minutes,
    dietary: row.dietary
  }));
}

export function getEntries(db, date) {
  return db.prepare(`SELECT le.*, f.emoji AS emoji FROM log_entry le
                     LEFT JOIN food f ON f.id = le.food_id
                     WHERE le.log_date = ? ORDER BY le.id`).all(date).map(num);
}

function totalsFor(entries) {
  const t = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, vegPortions: 0 };
  for (const e of entries) {
    t.kcal += e.kcal;
    t.protein += e.protein_g;
    t.carbs += e.carbs_g;
    t.fat += e.fat_g;
    t.fibre += e.fibre_g;
    t.vegPortions += e.veg_portions;
  }
  return {
    kcal: Math.round(t.kcal),
    protein: Math.round(t.protein),
    carbs: Math.round(t.carbs),
    fat: Math.round(t.fat),
    fibre: Math.round(t.fibre * 10) / 10,
    vegPortions: t.vegPortions
  };
}

function ensureQuests(db, date) {
  const monday = weekStart(date);
  const insert = db.prepare(`
    INSERT INTO quest (code, period, period_start, title, description, metric, unit, target, xp_reward)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code, period_start) DO NOTHING
  `);
  for (const q of QUEST_DEFS) {
    insert.run(q.code, q.period, q.period === 'day' ? date : monday,
      q.title, q.description, q.metric, q.unit, q.target, q.xpReward);
  }
}

function questMetrics(db, date) {
  const monday = weekStart(date);
  const sunday = addDays(monday, 6);
  const todayRows = db.prepare('SELECT COUNT(*) AS meals, COALESCE(SUM(veg_portions),0) AS veg FROM log_entry WHERE log_date = ?').get(date);
  const weekRows = db.prepare(`SELECT COUNT(DISTINCT log_date) AS days, COALESCE(SUM(veg_portions),0) AS veg
                               FROM log_entry WHERE log_date BETWEEN ? AND ?`).get(monday, sunday);
  const newFoods = db.prepare(`SELECT COUNT(*) AS n FROM (
      SELECT DISTINCT food_id FROM log_entry
      WHERE food_id IS NOT NULL AND log_date BETWEEN ? AND ?
        AND food_id NOT IN (SELECT DISTINCT food_id FROM log_entry WHERE log_date < ? AND food_id IS NOT NULL)
    )`).get(monday, sunday, monday);
  return {
    meals_today: todayRows.meals,
    veg_today: todayRows.veg,
    veg_week: weekRows.veg,
    days_logged_week: weekRows.days,
    new_foods_week: newFoods.n
  };
}

export function listQuests(db, date) {
  ensureQuests(db, date);
  const monday = weekStart(date);
  const metrics = questMetrics(db, date);
  const rows = db.prepare('SELECT * FROM quest WHERE (period = ? AND period_start = ?) OR (period = ? AND period_start = ?)')
    .all('day', date, 'week', monday);
  const order = QUEST_DEFS.map((q) => q.code);
  return rows
    .map((r) => {
      const value = Math.min(metrics[r.metric] ?? 0, r.target);
      return {
        code: r.code,
        title: r.title,
        description: r.description,
        period: r.period,
        periodStart: r.period_start,
        unit: r.unit,
        target: r.target,
        value,
        rawValue: metrics[r.metric] ?? 0,
        xpReward: r.xp_reward,
        completed: (metrics[r.metric] ?? 0) >= r.target,
        claimed: Boolean(r.claimed_at)
      };
    })
    .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code));
}

export function getXpTotal(db) {
  const row = db.prepare('SELECT COALESCE(SUM(amount), 0) AS xp FROM xp_event').get();
  return row.xp;
}

export function buildState(db, date = todayISO()) {
  const profile = getProfile(db);
  const entries = getEntries(db, date);
  const todaysMeals = entries.map((e) => ({
    id: e.id,
    slot: e.slot,
    name: e.name,
    foodId: e.food_id,
    portion: e.portion,
    kcal: e.kcal,
    protein: e.protein_g,
    carbs: e.carbs_g,
    fat: e.fat_g,
    fibre: e.fibre_g,
    vegPortions: e.veg_portions,
    source: e.source,
    createdAt: e.created_at
  }));

  const countsByDate = {};
  for (const row of db.prepare('SELECT log_date, COUNT(*) AS c FROM log_entry GROUP BY log_date').all()) {
    countsByDate[row.log_date] = row.c;
  }

  const streak = computeStreak(countsByDate, date, addDays);
  const longestStreak = computeLongestStreak(countsByDate, addDays);
  const xpTotal = getXpTotal(db);
  const level = levelFor(xpTotal);

  const agg = db.prepare(`SELECT COUNT(*) AS meals, COUNT(DISTINCT food_id) AS distinctFoods,
                                 SUM(CASE WHEN source = 'planner' THEN 1 ELSE 0 END) AS fromPlanner,
                                 COALESCE(SUM(veg_portions), 0) AS veg
                          FROM log_entry`).get();

  const quests = listQuests(db, date);

  const monday = weekStart(date);
  const weekCounts = {};
  for (const row of db.prepare(`SELECT log_date, COUNT(*) AS meals, COALESCE(SUM(veg_portions),0) AS veg
                                 FROM log_entry WHERE log_date BETWEEN ? AND ? GROUP BY log_date`)
    .all(monday, addDays(monday, 6))) {
    weekCounts[row.log_date] = row;
  }
  const week = weekDates(monday).map((d) => ({
    date: d,
    meals: weekCounts[d]?.meals ?? 0,
    veg: weekCounts[d]?.veg ?? 0,
    isToday: d === date,
    isFuture: d > date
  }));

  const byDate = {};
  for (const row of db.prepare(`SELECT log_date, COUNT(*) AS meals, COALESCE(SUM(veg_portions),0) AS veg,
                                       COALESCE(SUM(kcal),0) AS kcal
                                FROM log_entry GROUP BY log_date`).all()) {
    byDate[row.log_date] = row;
  }
  const history = lastNDates(14, date).map((d) => ({
    date: d,
    meals: byDate[d]?.meals ?? 0,
    veg: byDate[d]?.veg ?? 0,
    kcal: byDate[d]?.kcal ?? 0
  }));

  const xpHistory = db.prepare('SELECT amount, reason, created_at FROM xp_event ORDER BY id DESC LIMIT 8').all()
    .map((r) => ({ amount: r.amount, reason: r.reason, at: r.created_at }));

  const base = {
    date,
    profile,
    today: {
      entries: todaysMeals,
      totals: totalsFor(entries),
      goals: {
        meals: profile?.dailyMealGoal ?? 3,
        veg: profile?.dailyVegGoal ?? 5
      }
    },
    progress: {
      xp: xpTotal,
      ...level,
      streak,
      longestStreak,
      mealsToday: todaysMeals.length,
      vegToday: totalsFor(entries).vegPortions
    },
    quests,
    week,
    history,
    xpHistory,
    totals: {
      allMeals: agg.meals,
      distinctFoods: agg.distinctFoods,
      fromPlanner: agg.fromPlanner ?? 0,
      veg: agg.veg
    }
  };

  awardBadges(db, base);

  const badges = db.prepare(`SELECT b.*, a.earned_at FROM badge b
                             LEFT JOIN badge_award a ON a.code = b.code
                             ORDER BY b.rowid`).all()
    .map((r) => ({
      code: r.code,
      name: r.name,
      description: r.description,
      icon: r.icon,
      earned: Boolean(r.earned_at),
      earnedAt: r.earned_at
    }));

  return { ...base, badges, serverToday: todayISO() };
}

export function awardBadges(db, state) {
  const earn = db.prepare('INSERT INTO badge_award (code, earned_at) VALUES (?, ?) ON CONFLICT(code) DO NOTHING');
  const now = new Date().toISOString();
  const earned = [];
  for (const [code, test] of Object.entries(BADGE_CRITERIA)) {
    const row = db.prepare('SELECT code FROM badge_award WHERE code = ?').get(code);
    if (!row && test(state)) {
      earn.run(code, now);
      earned.push(code);
    }
  }
  return earned;
}
