import test from 'node:test';
import assert from 'node:assert/strict';
import { rankFoods, dietAllows, conflictsWithAllergies } from '../src/recommend.js';
import { levelFor, computeStreak, computeLongestStreak } from '../src/rewards.js';
import { addDays } from '../src/dates.js';
import { CATALOG } from '../src/catalog.js';

test('diet rank allows only what the pattern permits', () => {
  assert.equal(dietAllows('omnivore', 'vegan'), true);
  assert.equal(dietAllows('omnivore', 'pescatarian'), true);
  assert.equal(dietAllows('vegan', 'vegetarian'), false);
  assert.equal(dietAllows('vegetarian', 'pescatarian'), false);
  assert.equal(dietAllows('vegetarian', 'vegetarian'), true);
});

test('vegetarian suggestions never include meat or fish', () => {
  const { suggestions } = rankFoods(CATALOG, { pattern: 'vegetarian', slot: 'dinner' }, 4);
  assert.ok(suggestions.length > 0);
  for (const s of suggestions) {
    assert.ok(['vegan', 'vegetarian'].includes(s.food.dietary), `${s.food.name} is not vegetarian`);
  }
});

test('a declared allergy removes the meal from suggestions', () => {
  const nutty = CATALOG.find((f) => f.allergens.includes('nuts'));
  assert.equal(conflictsWithAllergies(nutty, ['nuts']), true);
  const { suggestions, meta } = rankFoods(CATALOG, { pattern: 'omnivore', slot: 'snack', allergies: ['nuts'] }, 10);
  assert.ok(meta.excludedAllergen >= 1);
  for (const s of suggestions) assert.ok(!s.food.allergens.includes('nuts'));
});

test('disliked words remove matching meals', () => {
  const { suggestions } = rankFoods(CATALOG, { pattern: 'omnivore', slot: 'dinner', dislikes: ['pasta'] }, 10);
  assert.ok(suggestions.every((s) => !s.food.name.toLowerCase().includes('pasta')));
});

test('recently logged meals score lower than fresh ones', () => {
  const slot = 'lunch';
  const base = rankFoods(CATALOG, { pattern: 'omnivore', slot }, 20).suggestions;
  const top = base[0].food.id;
  const after = rankFoods(CATALOG, { pattern: 'omnivore', slot, recentFoodIds: [top] }, 20).suggestions;
  assert.notEqual(after[0].food.id, top, 'the previously logged meal should drop out of first place');
});

test('every suggestion explains itself', () => {
  const { suggestions } = rankFoods(CATALOG, { pattern: 'omnivore', slot: 'breakfast', goals: ['more-fibre'] }, 3);
  for (const s of suggestions) {
    assert.ok(s.reasons.length >= 2, `${s.food.name} needs reasons`);
    assert.ok(s.reasons.every((r) => typeof r === 'string' && r.length > 4));
  }
});

test('levels follow the 250 XP curve', () => {
  assert.deepEqual(levelFor(0), { level: 1, title: 'Seedling', levelStartXp: 0, nextLevelXp: 250 });
  assert.equal(levelFor(240).level, 1);
  assert.equal(levelFor(250).level, 2);
  assert.equal(levelFor(1249).level, 5);
});

test('streak counts consecutive qualifying days only', () => {
  const today = '2026-03-10';
  const counts = { '2026-03-10': 2, '2026-03-09': 3, '2026-03-08': 2, '2026-03-06': 4 };
  assert.equal(computeStreak(counts, today, addDays), 3);
});

test('streak survives an empty morning by counting from yesterday', () => {
  const today = '2026-03-10';
  const counts = { '2026-03-09': 2, '2026-03-08': 2 };
  assert.equal(computeStreak(counts, today, addDays), 2);
  assert.equal(computeStreak({}, today, addDays), 0);
});

test('longest streak ignores gaps', () => {
  const counts = { '2026-03-01': 2, '2026-03-02': 2, '2026-03-03': 2, '2026-03-07': 2, '2026-03-08': 2 };
  assert.equal(computeLongestStreak(counts, addDays), 3);
});
