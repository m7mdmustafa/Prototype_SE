/**
 * Optional demo seed: fills the local database with a believable week of logging
 * so the dashboard, quests and badges can be reviewed without typing entries by hand.
 *
 *   npm run seed
 *
 * Sample data only. Every value is either catalog nutrition or a fixed test fixture;
 * no real user data is used.
 */
import { openDb, DEFAULT_DB_PATH, resetDemoData } from '../src/db.js';
import { addDays, todayISO } from '../src/dates.js';

const db = openDb(process.env.DB_PATH ?? DEFAULT_DB_PATH);
resetDemoData(db);

const today = todayISO();
const profile = {
  name: 'Salma',
  pattern: 'vegetarian',
  allergies: ['nuts'],
  dislikes: ['mushroom']
};
db.prepare(`UPDATE profile SET display_name = ?, dietary_pattern = ?, allergies = ?, dislikes = ?,
            goals = ?, onboarding_complete = 1, updated_at = ? WHERE id = 1`)
  .run(profile.name, profile.pattern, JSON.stringify(profile.allergies),
    JSON.stringify(profile.dislikes), JSON.stringify(['more-veg', 'quick-meals']), new Date().toISOString());

const foods = db.prepare('SELECT * FROM food').all();
const byId = Object.fromEntries(foods.map((f) => [f.id, f]));

const plan = [
  [6, [['breakfast', 'ful-medames'], ['lunch', 'chickpea-spinach-stew'], ['dinner', 'veg-lentil-soup']]],
  [5, [['breakfast', 'overnight-oats'], ['lunch', 'falafel-wrap'], ['snack', 'fruit-salad'], ['dinner', 'roast-veg-couscous']]],
  [4, [['breakfast', 'labneh-zaatar'], ['lunch', 'halloumi-quinoa'], ['dinner', 'stuffed-peppers']]],
  [3, [['breakfast', 'veggie-omelette'], ['lunch', 'freekeh-chickpea-soup'], ['snack', 'yoghurt-berries']]],
  [2, [['breakfast', 'ful-medames'], ['lunch', 'bean-burrito-bowl'], ['dinner', 'veg-tagine']]],
  [1, [['breakfast', 'yoghurt-berries'], ['lunch', 'chickpea-spinach-stew']]],
  [0, [['breakfast', 'banana-pb-toast']]]
];

const insert = db.prepare(`INSERT INTO log_entry
  (profile_id, log_date, slot, food_id, name, portion, kcal, protein_g, carbs_g, fat_g, fibre_g, veg_portions, source, created_at)
  VALUES (1, ?, ?, ?, ?, 'medium', ?, ?, ?, ?, ?, ?, ?, ?)`);
const xp = db.prepare('INSERT INTO xp_event (code, amount, reason, created_at) VALUES (?, ?, ?, ?)');

let inserted = 0;
for (const [daysAgo, meals] of plan) {
  const date = addDays(today, -daysAgo);
  for (const [slot, foodId] of meals) {
    const f = byId[foodId];
    if (!f) continue;
    const created = new Date(`${date}T12:${String(inserted % 60).padStart(2, '0')}:00`).toISOString();
    const info = insert.run(date, slot, f.id, f.name, f.kcal, f.protein_g, f.carbs_g, f.fat_g, f.fibre_g, f.veg_portions,
      slot === 'lunch' && inserted % 4 === 0 ? 'planner' : 'catalog', created);
    const id = Number(info.lastInsertRowid);
    xp.run(`meal:${id}`, 10, `Logged ${f.name}`, created);
    if (f.veg_portions > 0) {
      xp.run(`veg:${id}`, Math.min(f.veg_portions, 2) * 5, `${f.veg_portions} veg portions in ${f.name}`, created);
    }
    inserted += 1;
  }
}

console.log(`Seeded ${inserted} sample meals for profile "${profile.name}" across the last 7 days.`);

// Build the state once so badges earned by the sample week are recorded now.
const { buildState } = await import('../src/state.js');
const seeded = buildState(db);
console.log(`Dashboard preview: ${seeded.progress.xp} XP, level ${seeded.progress.level}, streak ${seeded.progress.streak}, badges ${seeded.badges.filter((b) => b.earned).length}.`);
db.close();
