/** XP, levels, streaks, quests and badge rules. Kept in one place so the UI and docs agree. */

export const XP_RULES = {
  meal: 10,
  vegPerPortion: 5,
  vegPortionsPerMealCap: 2
};

export const LEVEL_SIZE = 250;

export const LEVEL_TITLES = ['Seedling', 'Sprout', 'Forager', 'Feaster', 'Steady Harvest', 'Legend'];

export function levelFor(xp) {
  const level = Math.floor(xp / LEVEL_SIZE) + 1;
  return {
    level,
    title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
    levelStartXp: (level - 1) * LEVEL_SIZE,
    nextLevelXp: level * LEVEL_SIZE
  };
}

export const QUEST_DEFS = [
  {
    code: 'daily-meals', period: 'day', metric: 'meals_today', unit: 'meals', target: 2, xpReward: 30,
    title: 'Log two meals', description: 'Any two meals, any time today.'
  },
  {
    code: 'daily-veg', period: 'day', metric: 'veg_today', unit: 'portions', target: 1, xpReward: 20,
    title: 'One veg portion today', description: 'Fruit or vegetables in any meal. One portion is enough.'
  },
  {
    code: 'weekly-veg', period: 'week', metric: 'veg_week', unit: 'portions', target: 5, xpReward: 100,
    title: 'Five a day, five for the week', description: 'Collect five fruit or vegetable portions between Monday and Sunday.'
  },
  {
    code: 'weekly-days', period: 'week', metric: 'days_logged_week', unit: 'days', target: 4, xpReward: 80,
    title: 'Show up four days', description: 'Log at least one meal on four different days this week.'
  },
  {
    code: 'weekly-new', period: 'week', metric: 'new_foods_week', unit: 'new meals', target: 3, xpReward: 60,
    title: 'Try three new meals', description: 'Log three meals you had never logged before this week.'
  }
];

/** Consecutive days (ending today, or yesterday if today is still empty) with >= 2 meals. */
export function computeStreak(countsByDate, todayIso, addDays) {
  const qualifies = (iso) => (countsByDate[iso] ?? 0) >= 2;
  let cursor = todayIso;
  if (!qualifies(cursor)) {
    cursor = addDays(todayIso, -1);
    if (!qualifies(cursor)) return 0;
  }
  let streak = 0;
  while (qualifies(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeLongestStreak(countsByDate, addDays) {
  const dates = Object.keys(countsByDate).filter((d) => countsByDate[d] >= 2).sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of dates) {
    if (prev && addDays(prev, 1) === d) run += 1;
    else run = 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export const BADGE_CRITERIA = {
  'first-quest': (s) => s.totals.allMeals >= 1,
  'veg-voyager': (s) => s.quests.some((q) => q.code === 'weekly-veg' && q.claimed),
  'three-in-a-row': (s) => s.progress.streak >= 3,
  explorer: (s) => s.totals.distinctFoods >= 5,
  'level-4': (s) => s.progress.level >= 4,
  'planner-picker': (s) => s.totals.fromPlanner >= 1
};
