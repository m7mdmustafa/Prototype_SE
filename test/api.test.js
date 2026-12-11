import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { handleApi, HttpError } from '../src/api.js';
import { todayISO, addDays } from '../src/dates.js';

function freshDb() {
  const db = openDb(':memory:');
  handleApi(db, 'GET', '/api/state', new URLSearchParams(), null); // creates the default profile
  return db;
}

function call(db, method, path, body, query = {}) {
  return handleApi(db, method, path, new URLSearchParams(query), body);
}

test('state starts empty with goals and quests defined', () => {
  const db = freshDb();
  const [status, state] = call(db, 'GET', '/api/state');
  assert.equal(status, 200);
  assert.equal(state.today.entries.length, 0);
  assert.equal(state.progress.xp, 0);
  assert.equal(state.progress.level, 1);
  assert.equal(state.quests.length, 5);
  assert.ok(state.quests.every((q) => q.completed === false));
  assert.ok(state.badges.length >= 6);
  assert.equal(state.totals.allMeals, 0);
});

test('profile updates persist and reject invalid input', () => {
  const db = freshDb();
  const [ok, state] = call(db, 'PUT', '/api/profile', {
    displayName: 'Nour', dietaryPattern: 'vegan', allergies: ['nuts'], goals: ['more-veg'], onboardingComplete: true
  });
  assert.equal(ok, 200);
  assert.equal(state.profile.displayName, 'Nour');
  assert.equal(state.profile.dietaryPattern, 'vegan');
  assert.deepEqual(state.profile.allergies, ['nuts']);
  assert.equal(state.profile.onboardingComplete, true);

  const [, reread] = call(db, 'GET', '/api/state');
  assert.equal(reread.profile.dietaryPattern, 'vegan');

  assert.throws(() => call(db, 'PUT', '/api/profile', { allergies: ['gluten-free'] }), (e) =>
    e instanceof HttpError && e.status === 400 && e.field === 'allergies');
  assert.throws(() => call(db, 'PUT', '/api/profile', { displayName: '' }), (e) => e.status === 400);
  assert.throws(() => call(db, 'PUT', '/api/profile', { dailyMealGoal: 99 }), (e) => e.status === 400);
});

test('logging a catalog meal scales nutrition and adds XP', () => {
  const db = freshDb();
  const [status, payload] = call(db, 'POST', '/api/log', { slot: 'lunch', foodId: 'chickpea-spinach-stew', portion: 'large' });
  assert.equal(status, 201);
  assert.equal(payload.entry.name, 'Chickpea and spinach stew');
  assert.equal(payload.entry.kcal, Math.round(430 * 1.35));
  assert.equal(payload.entry.veg_portions, Math.round(3 * 1.35));
  assert.equal(payload.state.progress.xp, 20); // 10 meal + 2 portions * 5
  assert.equal(payload.state.today.entries.length, 1);

  const [, state] = call(db, 'GET', '/api/state');
  assert.equal(state.today.entries[0].foodId, 'chickpea-spinach-stew');
  assert.equal(state.quests.find((q) => q.code === 'daily-veg').completed, true);
});

test('logging is validated', () => {
  const db = freshDb();
  assert.throws(() => call(db, 'POST', '/api/log', { slot: 'brunch', foodId: 'ful-medames' }), (e) => e.status === 400);
  assert.throws(() => call(db, 'POST', '/api/log', { slot: 'lunch', foodId: 'nope' }), (e) => e.status === 404);
  assert.throws(() => call(db, 'POST', '/api/log', { slot: 'lunch', name: 'x' }), (e) => e.field === 'name');
  assert.throws(() => call(db, 'POST', '/api/log', { slot: 'lunch', foodId: 'ful-medames', portion: 'huge' }), (e) => e.status === 400);
  assert.throws(() => call(db, 'POST', '/api/log', { slot: 'lunch', foodId: 'ful-medames', date: 'not-a-date' }), (e) => e.status === 400);
});

test('a custom meal is saved with an estimate and is deletable', () => {
  const db = freshDb();
  const [, created] = call(db, 'POST', '/api/log', { slot: 'dinner', name: 'Mum’s lentil bake', portion: 'medium' });
  assert.equal(created.entry.source, 'custom');
  assert.equal(created.entry.kcal, 400);
  const id = created.entry.id;

  const [delStatus, deleted] = call(db, 'DELETE', '/api/log', null, { id: String(id) });
  assert.equal(delStatus, 200);
  assert.equal(deleted.deleted, id);
  assert.equal(deleted.state.progress.xp, 0, 'XP from the deleted meal is removed');
  assert.equal(deleted.state.today.entries.length, 0);
  assert.throws(() => call(db, 'DELETE', '/api/log', null, { id: String(id) }), (e) => e.status === 404);
});

test('suggestions respect allergies, diet and dismissals', () => {
  const db = freshDb();
  call(db, 'PUT', '/api/profile', { dietaryPattern: 'vegan', allergies: ['gluten'] });
  const [status, body] = call(db, 'GET', '/api/suggestions', null, { slot: 'lunch' });
  assert.equal(status, 200);
  assert.ok(body.suggestions.length === 3);
  for (const s of body.suggestions) {
    assert.notEqual(s.food.dietary, 'omnivore');
    assert.ok(!s.food.allergens.includes('gluten'));
  }
  const first = body.suggestions[0].food.id;
  const [, after] = call(db, 'POST', `/api/suggestions/${first}/dismiss`, { slot: 'lunch' });
  assert.ok(after.suggestions.every((s) => s.food.id !== first));
});

test('quests pay out once and only when complete', () => {
  const db = freshDb();
  const [, state] = call(db, 'GET', '/api/state');
  const daily = state.quests.find((q) => q.code === 'daily-meals');
  assert.throws(() => call(db, 'POST', `/api/quests/${daily.code}/claim`, { periodStart: daily.periodStart }), (e) => e.status === 409);

  call(db, 'POST', '/api/log', { slot: 'breakfast', foodId: 'ful-medames' });
  const [, after] = call(db, 'POST', '/api/log', { slot: 'lunch', foodId: 'lentil-soup' });
  const ready = after.state.quests.find((q) => q.code === daily.code);
  assert.equal(ready.completed, true);
  const xpBefore = after.state.progress.xp;

  const [claimStatus, claim] = call(db, 'POST', `/api/quests/${daily.code}/claim`, { periodStart: ready.periodStart });
  assert.equal(claimStatus, 200);
  assert.equal(claim.state.progress.xp, xpBefore + 30);
  assert.equal(claim.state.quests.find((q) => q.code === daily.code).claimed, true);
  assert.throws(() => call(db, 'POST', `/api/quests/${daily.code}/claim`, { periodStart: ready.periodStart }), (e) => e.status === 409);
});

test('badges are awarded from real activity, not seeded blindly', () => {
  const db = freshDb();
  const [, state] = call(db, 'GET', '/api/state');
  assert.ok(state.badges.every((b) => b.earned === false));
  const [, logged] = call(db, 'POST', '/api/log', { slot: 'breakfast', foodId: 'ful-medames' });
  assert.equal(logged.state.badges.find((b) => b.code === 'first-quest').earned, true);
  assert.equal(logged.state.badges.find((b) => b.code === 'three-in-a-row').earned, false);
});

test('entries can be logged on a past date and are separated per day', () => {
  const db = freshDb();
  const yesterday = addDays(todayISO(), -1);
  call(db, 'POST', '/api/log', { slot: 'dinner', foodId: 'veg-tagine', date: yesterday });
  const [, today] = call(db, 'GET', '/api/state');
  const [, past] = call(db, 'GET', '/api/state', null, { date: yesterday });
  assert.equal(today.today.entries.length, 0);
  assert.equal(past.today.entries.length, 1);
  assert.equal(today.history.find((h) => h.date === yesterday).meals, 1);
});

test('reset clears logs and XP but keeps the profile', () => {
  const db = freshDb();
  call(db, 'PUT', '/api/profile', { displayName: 'Omar' });
  call(db, 'POST', '/api/log', { slot: 'snack', foodId: 'apple-almonds' });
  const [, state] = call(db, 'POST', '/api/reset', {});
  assert.equal(state.today.entries.length, 0);
  assert.equal(state.progress.xp, 0);
  assert.equal(state.profile.displayName, 'Omar', 'preferences survive a data reset');
  assert.ok(state.badges.every((b) => b.earned === false));
});

test('unknown routes return 404 through HttpError', () => {
  const db = freshDb();
  assert.throws(() => call(db, 'GET', '/api/nope'), (e) => e.status === 404);
});
