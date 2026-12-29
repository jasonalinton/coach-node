import { MEALS, NUTRITION_GOAL } from '../../../../../model/constants';

/* Helpers for the plate sheet (PlateSheet.vue). A food item from GetMealLogOptions or the food search has its nutrients
 * per gram, its units ({ id, unit, grams, isDefault }) and an amount (quantity of idUnit). A plate item is
 * { key, food, idUnit, quantity, usualQuantity, usualIdUnit } */

export function mealConfig(name) {
    return MEALS.find(m => m.name.toLowerCase() == (name || '').toLowerCase()) || MEALS[MEALS.length - 1];
}

// The meal that fits the time: the first whose `until` hour hasn't passed
export function mealForTime(date = new Date()) {
    let hour = date.getHours() + date.getMinutes() / 60;
    return (MEALS.find(m => hour < m.until) || MEALS[MEALS.length - 1]).name;
}

// The meal's calorie target: its share of the daily goal
export function mealTarget(name) {
    return Math.round(NUTRITION_GOAL.CALORIES_PER_DAY * mealConfig(name).share);
}

export function unitOf(food, idUnit) {
    let units = food?.units || [];
    return units.find(u => u.id == idUnit) || units.find(u => u.isDefault) || units[0];
}

// The default unit of a food that has never been logged (search results)
export function defaultUnit(food) {
    let units = food?.units || [];
    return units.find(u => u.isDefault) || units[0];
}

/* Nutrients of `quantity` of a food's unit: calories, protein, carbohydrates, fat */
export function nutrientsOf(food, idUnit, quantity) {
    let unit = unitOf(food, idUnit);
    let grams = (unit ? unit.grams : 1) * (quantity || 0);
    let per = key => (food && food[key] != null) ? food[key] * grams : 0;
    return { calories: per('calories'), protein: per('protein'), carbohydrates: per('carbohydrates'), fat: per('fat') };
}

export function plateTotals(items) {
    return items.reduce((totals, item) => {
        let n = nutrientsOf(item.food, item.idUnit, item.quantity);
        totals.calories += n.calories;
        totals.protein += n.protein;
        totals.carbohydrates += n.carbohydrates;
        totals.fat += n.fat;
        return totals;
    }, { calories: 0, protein: 0, carbohydrates: 0, fat: 0 });
}

const FRACTIONS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

// 1.5 → "1½"; other decimals keep up to 2 places
export function formatQuantity(quantity) {
    let q = Math.round((quantity || 0) * 100) / 100;
    let whole = Math.floor(q);
    let fraction = Math.round((q - whole) * 100) / 100;
    if (FRACTIONS[fraction]) return `${whole > 0 ? whole : ''}${FRACTIONS[fraction]}`;
    return `${q}`;
}

// "6 oz", "1½ cup"
export function formatAmount(food, idUnit, quantity) {
    let unit = unitOf(food, idUnit);
    return `${formatQuantity(quantity)} ${unit ? unit.unit : ''}`.trim();
}

/* The badge on a tile: servings of its usual amount (×1, ×1½) while the unit is the usual one, else the amount */
export function servingsText(item) {
    if (!item) return '';
    if (item.idUnit == item.usualIdUnit && item.usualQuantity > 0) {
        return `×${formatQuantity(item.quantity / item.usualQuantity)}`;
    }
    return formatAmount(item.food, item.idUnit, item.quantity);
}

export function foodKey(food) {
    return `food:${food.id}`;
}

/* A plate item for a food at its own amount (quantity, idUnit), or its default unit when it has none */
export function plateItem(food) {
    let unit = unitOf(food, food.idUnit) || defaultUnit(food);
    let quantity = food.quantity > 0 ? food.quantity : 1;
    return {
        key: foodKey(food), food,
        idUnit: unit ? unit.id : undefined, quantity,
        usualIdUnit: unit ? unit.id : undefined, usualQuantity: quantity,
    };
}

/* Adds a food to a plate (array of plate items): another serving of it when it's on the plate in the same unit */
export function addToPlate(plate, food) {
    let added = plateItem(food);
    let existing = plate.find(item => item.key == added.key);
    if (!existing) return [...plate, added];
    return plate.map(item => {
        if (item.key != added.key) return item;
        if (item.idUnit == added.idUnit) return { ...item, quantity: item.quantity + added.quantity };
        return { ...item, quantity: item.quantity + 1 };
    });
}

// The foods of a plate (usual, saved usual or past meal) added to the plate
export function addPlateFoods(plate, foods) {
    return foods.reduce((result, food) => addToPlate(result, food), plate);
}

// "Chicken breast, Brown rice & Protein shake"
export function plateName(items) {
    let names = items.map(item => item.food.name);
    if (names.length <= 1) return names[0] || '';
    return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
}

// Whether a set of foods is the same as a plate's (same foods, any amounts)
export function sameFoods(foods, items) {
    let a = [...new Set(foods.map(f => f.id))].sort().join(',');
    let b = [...new Set(items.map(i => i.food.id))].sort().join(',');
    return a == b;
}
