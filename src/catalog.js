/**
 * Sample food catalog (42 items).
 *
 * Values are approximate per-serving teaching figures compiled from general
 * nutrition references (USDA FoodData Central averages, WHO healthy-diet guidance).
 * They are NOT a validated food database and must not be used for medical decisions.
 *
 * dietary: the minimum pattern the item fits — vegan < vegetarian < pescatarian < omnivore
 * veg: estimated portions of fruit/vegetables per serving (WHO recommends >= 5 a day)
 */
const raw = [
  ['overnight-oats', 'Overnight oats with berries', '🥣', ['breakfast'], 'grains', 380, 14, 58, 10, 9, 0, ['wholegrain', 'high-fibre', 'quick'], ['gluten', 'dairy'], 5, 'vegetarian'],
  ['greek-yoghurt-honey', 'Greek yoghurt with honey and walnuts', '🍯', ['breakfast', 'snack'], 'dairy', 300, 18, 22, 14, 2, 0, ['high-protein', 'quick'], ['dairy', 'nuts'], 3, 'vegetarian'],
  ['ful-medames', 'Ful medames with olive oil', '🫘', ['breakfast'], 'legumes', 340, 15, 40, 12, 11, 1, ['legumes', 'high-fibre'], [], 10, 'vegan'],
  ['shakshuka', 'Shakshuka with wholemeal pita', '🍳', ['breakfast'], 'eggs', 420, 20, 38, 20, 8, 2, ['high-protein', 'veggie'], ['egg', 'gluten'], 20, 'vegetarian'],
  ['banana-pb-toast', 'Banana and peanut butter toast', '🍌', ['breakfast', 'snack'], 'grains', 400, 13, 48, 18, 6, 0, ['quick'], ['gluten', 'nuts'], 4, 'vegan'],
  ['fruit-salad', 'Fruit salad with mint and lime', '🍉', ['breakfast', 'snack'], 'fruit', 160, 2, 38, 1, 6, 2, ['fruit', 'quick'], [], 5, 'vegan'],
  ['veggie-omelette', 'Veggie omelette', '🍳', ['breakfast'], 'eggs', 280, 19, 6, 19, 2, 1, ['high-protein', 'quick'], ['egg', 'dairy'], 10, 'vegetarian'],
  ['labneh-zaatar', 'Labneh with cucumber and za`atar pita', '🥒', ['breakfast'], 'dairy', 320, 16, 30, 14, 4, 1, ['quick'], ['gluten', 'dairy', 'sesame'], 8, 'vegetarian'],

  ['chicken-rice-salad', 'Grilled chicken with rice and salad', '🍗', ['lunch'], 'meat', 560, 40, 62, 16, 7, 2, ['high-protein'], [], 25, 'omnivore'],
  ['chickpea-spinach-stew', 'Chickpea and spinach stew', '🥬', ['lunch', 'dinner'], 'legumes', 430, 18, 55, 12, 13, 3, ['legumes', 'high-fibre', 'veggie'], [], 20, 'vegan'],
  ['falafel-wrap', 'Falafel wrap with tahini and tomato', '🌯', ['lunch'], 'legumes', 520, 17, 58, 22, 10, 2, ['legumes'], ['gluten', 'sesame'], 15, 'vegan'],
  ['tuna-white-bean-salad', 'Tuna and white bean salad', '🐟', ['lunch'], 'fish', 400, 32, 34, 14, 9, 3, ['high-protein', 'quick'], ['fish'], 10, 'pescatarian'],
  ['lentil-soup', 'Lentil soup with wholemeal bread', '🍲', ['lunch', 'dinner'], 'legumes', 380, 18, 55, 8, 14, 1, ['legumes', 'high-fibre'], ['gluten'], 12, 'vegan'],
  ['halloumi-quinoa', 'Grilled halloumi and quinoa bowl', '🧀', ['lunch'], 'dairy', 540, 24, 50, 26, 9, 2, ['high-protein', 'veggie'], ['dairy'], 18, 'vegetarian'],
  ['beef-kofta', 'Beef kofta with bulgur and yoghurt', '🍢', ['lunch', 'dinner'], 'meat', 580, 38, 52, 24, 8, 1, ['high-protein'], ['gluten', 'dairy'], 30, 'omnivore'],
  ['roast-veg-couscous', 'Roast vegetable couscous', '🥕', ['lunch', 'dinner'], 'grains', 460, 12, 72, 14, 12, 3, ['veggie', 'high-fibre'], ['gluten'], 20, 'vegan'],
  ['chicken-shawarma-bowl', 'Chicken shawarma bowl with pickles', '🥙', ['lunch'], 'meat', 600, 42, 55, 22, 8, 2, ['high-protein'], ['dairy'], 25, 'omnivore'],
  ['freekeh-chickpea-soup', 'Freekeh soup with chickpeas', '🌾', ['lunch', 'dinner'], 'grains', 350, 15, 52, 8, 12, 2, ['wholegrain', 'legumes'], ['gluten'], 15, 'vegan'],
  ['salmon-broccoli', 'Salmon with potatoes and broccoli', '🐟', ['lunch', 'dinner'], 'fish', 620, 38, 48, 28, 10, 3, ['high-protein'], ['fish'], 30, 'pescatarian'],
  ['bean-burrito-bowl', 'Bean burrito bowl', '🌽', ['lunch'], 'legumes', 520, 20, 68, 16, 15, 3, ['legumes', 'high-fibre'], ['dairy'], 15, 'vegetarian'],

  ['veg-lentil-soup', 'Vegetable and lentil soup', '🥣', ['dinner'], 'legumes', 300, 14, 42, 7, 12, 2, ['legumes'], [], 20, 'vegan'],
  ['chicken-salad-olive-oil', 'Grilled chicken salad with olive oil', '🥗', ['dinner'], 'meat', 380, 34, 16, 20, 8, 3, ['high-protein', 'quick'], [], 15, 'omnivore'],
  ['stuffed-peppers', 'Stuffed peppers with rice and herbs', '🫑', ['dinner'], 'veggie', 420, 12, 62, 14, 9, 3, ['veggie'], [], 35, 'vegan'],
  ['tomato-basil-pasta', 'Pasta with tomato and basil', '🍝', ['dinner'], 'grains', 520, 16, 78, 16, 8, 2, [], ['gluten'], 18, 'vegan'],
  ['baked-fish-lemon', 'Baked fish with lemon and herbs', '🍋', ['dinner'], 'fish', 340, 32, 12, 18, 4, 2, ['high-protein'], ['fish'], 25, 'pescatarian'],
  ['fattoush-chicken', 'Fattoush with grilled chicken', '🥗', ['dinner'], 'meat', 400, 28, 26, 20, 7, 3, ['quick'], ['gluten'], 15, 'omnivore'],
  ['mushroom-lentil-bolognese', 'Mushroom and lentil bolognese', '🍄', ['dinner'], 'legumes', 460, 20, 60, 14, 14, 3, ['legumes', 'high-fibre'], ['gluten'], 25, 'vegan'],
  ['spinach-feta-omelette', 'Omelette with spinach and feta', '🍳', ['dinner'], 'eggs', 330, 22, 8, 24, 4, 2, ['high-protein', 'quick'], ['egg', 'dairy'], 10, 'vegetarian'],
  ['tuna-baked-potato', 'Tuna baked potato with salad', '🥔', ['dinner'], 'fish', 440, 28, 48, 16, 8, 2, ['high-protein'], ['fish', 'dairy'], 15, 'pescatarian'],
  ['veg-tagine', 'Vegetable tagine with couscous', '🍛', ['dinner'], 'veggie', 430, 11, 70, 12, 11, 4, ['veggie'], ['gluten'], 35, 'vegan'],

  ['apple-almonds', 'Apple and a handful of almonds', '🍎', ['snack'], 'fruit', 210, 5, 25, 12, 5, 1, ['fruit', 'quick'], ['nuts'], 1, 'vegan'],
  ['hummus-carrots', 'Hummus with carrot sticks', '🥕', ['snack'], 'legumes', 190, 7, 18, 10, 7, 2, ['legumes', 'quick'], ['sesame'], 3, 'vegan'],
  ['yoghurt-berries', 'Greek yoghurt with berries', '🫐', ['snack'], 'dairy', 180, 12, 20, 4, 2, 1, ['quick'], ['dairy'], 2, 'vegetarian'],
  ['date-tahini-bites', 'Date and tahini energy bites', '🌰', ['snack'], 'fruit', 220, 6, 28, 11, 5, 1, ['quick'], ['sesame'], 2, 'vegan'],
  ['roasted-chickpeas', 'Roasted chickpeas', '🫛', ['snack'], 'legumes', 180, 9, 24, 6, 8, 1, ['legumes', 'high-fibre'], [], 5, 'vegan'],
  ['orange-walnuts', 'Orange and walnuts', '🍊', ['snack'], 'fruit', 200, 4, 22, 12, 4, 2, ['fruit', 'quick'], ['nuts'], 2, 'vegan'],

  ['chia-coconut-pudding', 'Chia pudding with coconut and mango', '🥭', ['breakfast', 'snack'], 'fruit', 300, 9, 30, 16, 10, 1, ['high-fibre', 'quick'], [], 5, 'vegan'],
  ['sweet-potato-hash', 'Sweet potato and pepper hash', '🍠', ['breakfast'], 'veggie', 360, 8, 45, 16, 8, 2, ['veggie', 'high-fibre'], [], 20, 'vegan'],
  ['quinoa-chickpea-salad', 'Quinoa and chickpea salad', '🥗', ['lunch', 'dinner'], 'legumes', 470, 19, 52, 18, 12, 2, ['legumes', 'high-fibre'], [], 15, 'vegan'],
  ['veg-rice-stirfry', 'Vegetable rice stir-fry', '🍚', ['lunch', 'dinner'], 'veggie', 440, 14, 60, 14, 9, 3, ['veggie', 'quick'], [], 18, 'vegan'],
  ['baked-aubergine-lentils', 'Baked aubergine with lentils', '🍆', ['dinner'], 'legumes', 390, 17, 45, 14, 13, 3, ['legumes', 'high-fibre'], [], 35, 'vegan'],
  ['plain-popcorn', 'Plain popcorn', '🍿', ['snack'], 'grains', 150, 3, 25, 5, 4, 0, ['wholegrain', 'quick'], [], 4, 'vegan']
];

export const CATALOG = raw.map(([id, name, emoji, slots, category, kcal, protein, carbs, fat, fibre, veg, tags, allergens, prep, dietary]) => ({
  id, name, emoji, slots, category, kcal, protein, carbs, fat, fibre, veg, tags, allergens, prep, dietary
}));

export const ALLERGENS = ['gluten', 'dairy', 'egg', 'nuts', 'soy', 'fish', 'shellfish', 'sesame'];

export const DIETARY_PATTERNS = [
  { id: 'omnivore', label: 'Omnivore (I eat everything)' },
  { id: 'pescatarian', label: 'Pescatarian (fish, no meat)' },
  { id: 'vegetarian', label: 'Vegetarian (no fish or meat)' },
  { id: 'vegan', label: 'Vegan (no animal products)' }
];

export const GOAL_OPTIONS = [
  { id: 'more-veg', label: 'Eat more vegetables and fruit' },
  { id: 'more-protein', label: 'Get more protein' },
  { id: 'more-fibre', label: 'Eat more fibre' },
  { id: 'quick-meals', label: 'Keep meals under 20 minutes' }
];

export const SLOTS = [
  { id: 'breakfast', label: 'Breakfast', icon: '☀️' },
  { id: 'lunch', label: 'Lunch', icon: '🥗' },
  { id: 'dinner', label: 'Dinner', icon: '🌙' },
  { id: 'snack', label: 'Snack', icon: '🍎' }
];
