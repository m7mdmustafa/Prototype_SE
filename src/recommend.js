/**
 * Rule-based meal suggestion engine ("simulated AI").
 *
 * This is NOT a trained machine-learning model. It is a transparent scoring
 * function over the local food catalog, and every suggestion carries the
 * reasons that produced it so the user can judge and override it.
 */

const DIET_RANK = { vegan: 0, vegetarian: 1, pescatarian: 2, omnivore: 3 };

export function dietAllows(pattern, itemDiet) {
  const p = DIET_RANK[pattern];
  const d = DIET_RANK[itemDiet];
  if (p === undefined || d === undefined) return false;
  return d <= p;
}

export function conflictsWithAllergies(food, allergies) {
  return food.allergens.some((a) => allergies.includes(a));
}

export function isDisliked(food, dislikes) {
  const name = food.name.toLowerCase();
  return dislikes.some((d) => d && name.includes(d.trim().toLowerCase()));
}

/**
 * @param {Array} foods      catalog rows (objects with tags/allergens arrays)
 * @param {Object} ctx       { pattern, allergies, dislikes, slot, recentFoodIds, goals }
 * @param {number} limit
 */
export function rankFoods(foods, ctx, limit = 3) {
  const { pattern = 'omnivore', allergies = [], dislikes = [], slot = 'lunch', recentFoodIds = [], goals = [] } = ctx;
  const recent = new Set(recentFoodIds);
  const pool = foods.filter((f) => f.slots.includes(slot));

  const meta = {
    considered: pool.length,
    excludedAllergen: 0,
    excludedDiet: 0,
    excludedDislike: 0,
    excludedRecent: 0
  };

  const scored = [];
  for (const food of pool) {
    if (conflictsWithAllergies(food, allergies)) { meta.excludedAllergen++; continue; }
    if (!dietAllows(pattern, food.dietary)) { meta.excludedDiet++; continue; }
    if (isDisliked(food, dislikes)) { meta.excludedDislike++; continue; }

    const reasons = [];
    let score = 50;

    if (pattern !== 'omnivore') {
      reasons.push(`Fits your ${pattern} preference`);
      score += 10;
    }
    if (food.veg > 0) {
      const word = food.veg === 1 ? 'portion' : 'portions';
      reasons.push(`Counts as ${food.veg} of your 5-a-day ${word}`);
      score += 4 + food.veg * 4;
    }
    if (food.fibre >= 8) {
      reasons.push(`High in fibre (${food.fibre} g)`);
      score += 8;
    }
    if (food.protein >= 20) {
      reasons.push(`${food.protein} g protein helps you stay full`);
      score += 6;
    }
    if (food.prep <= 15) {
      reasons.push(`Ready in ${food.prep} minutes`);
      score += 5;
    }
    if (goals.includes('more-protein') && food.protein >= 20) { score += 4; }
    if (goals.includes('more-fibre') && food.fibre >= 8) { score += 4; }
    if (goals.includes('quick-meals') && food.prep <= 20) { score += 4; }
    if (goals.includes('more-veg') && food.veg >= 2) { score += 3; }

    if (recent.has(food.id)) {
      meta.excludedRecent++;
      score -= 15;
    } else {
      reasons.push('You have not logged this in the last two days');
      score += 5;
    }

    scored.push({ food, score, reasons: reasons.slice(0, 4) });
  }

  scored.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
  return { suggestions: scored.slice(0, limit), meta };
}
