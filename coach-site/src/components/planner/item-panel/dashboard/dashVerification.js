import { VERIFICATION_CATEGORY, VERIFICATION_SLOT } from '../../../../model/constants';

/* The dashboard sections that can be verified, by their DashboardV3 key */
export const SECTION_CATEGORY = {
    sleep: VERIFICATION_CATEGORY.SLEEP,
    routines: VERIFICATION_CATEGORY.ROUTINES,
    briefing: VERIFICATION_CATEGORY.BRIEFING,
    inventory: VERIFICATION_CATEGORY.INVENTORY,
    nutrition: VERIFICATION_CATEGORY.NUTRITION,
    exercise: VERIFICATION_CATEGORY.EXERCISE,
    dopamine: VERIFICATION_CATEGORY.DOPAMINE,
};

/* Requirement itemKeys. '' = the card is required to close the day; 'options' holds the card's switches */
export const CARD_KEY = '';
export const OPTIONS_KEY = 'options';
export const slotKey = idSlot => `slot:${idSlot}`;
export const itemKey = idLogItem => `item:${idLogItem}`;
export const itemSlotKey = (idLogItem, idSlot) => `item:${idLogItem}/slot:${idSlot}`;
export const routineKey = idRoutine => `routine:${idRoutine}`;

export const MEAL_SLOTS = [
    { id: VERIFICATION_SLOT.BREAKFAST, text: 'Breakfast' },
    { id: VERIFICATION_SLOT.LUNCH, text: 'Lunch' },
    { id: VERIFICATION_SLOT.DINNER, text: 'Dinner' },
    { id: VERIFICATION_SLOT.SNACK, text: 'Snack' },
];

/* The inventory times of day, with the window each has until one is saved */
export const TIME_SLOTS = [
    { id: VERIFICATION_SLOT.MORNING, text: 'Morning', startTime: '06:00', endTime: '11:00' },
    { id: VERIFICATION_SLOT.MIDDAY, text: 'Midday', startTime: '11:00', endTime: '16:00' },
    { id: VERIFICATION_SLOT.EVENING, text: 'Evening', startTime: '16:00', endTime: '21:00' },
    { id: VERIFICATION_SLOT.NIGHT, text: 'Night', startTime: '21:00', endTime: '23:59' },
];

/* A card's switches until its options row is saved */
export const DEFAULT_OPTIONS = {
    [VERIFICATION_CATEGORY.SLEEP]: { times: ['inBed', 'outOfBed', 'asleep', 'awake'] },
    [VERIFICATION_CATEGORY.NUTRITION]: { extraMeals: true },
    [VERIFICATION_CATEGORY.INVENTORY]: { autoVerify: true },
    [VERIFICATION_CATEGORY.BRIEFING]: { stepsVerifyThemselves: true },
    [VERIFICATION_CATEGORY.EXERCISE]: { plannedWorkouts: true, noWorkoutDays: false },
};

/* A card's switches in force on a day (requirements: the rows in force that day) */
export function cardOptions(requirements, idCategory) {
    let row = requirements.find(r => r.idCategory == idCategory && r.itemKey == OPTIONS_KEY);
    let saved = {};
    if (row && row.options) {
        try { saved = typeof row.options == 'string' ? JSON.parse(row.options) : row.options; } catch (e) { saved = {}; }
    }
    return { ...(DEFAULT_OPTIONS[idCategory] || {}), ...saved, startTime: row ? row.startTime : undefined };
}
