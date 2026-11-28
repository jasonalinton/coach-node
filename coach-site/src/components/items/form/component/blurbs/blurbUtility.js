import { BLURB_MAPPING_TYPE } from '../../../../../model/constants';
import { blurbMappingTypes } from '../../../../../model/types';

const T = BLURB_MAPPING_TYPE;

// Entity ID lists on a blurb, by mapping type
export const BLURB_ID_LISTS = {
    [T.METRIC]: blurb => blurb.metricIDs,
    [T.GOAL]: blurb => blurb.goalIDs,
    [T.TODO]: blurb => blurb.todoIDs,
    [T.ITERATION]: blurb => blurb.iterationIDs,
    [T.FITNESSGOAL]: blurb => blurb.fitnessGoalIDs,
    [T.GOALTIMEPAIR]: blurb => blurb.goalTimePairs,
    [T.GOALTIMEPAIRTODO]: blurb => blurb.goalTimePairTodos,
    [T.TODOTIMEPAIR]: blurb => blurb.todoTimePairIDs,
    [T.TODOREPEAT]: blurb => blurb.todoRepeatIDs,
    [T.FOODITEM]: blurb => blurb.foodItemIDs,
    [T.MEAL]: blurb => blurb.mealIDs,
    [T.WORKOUT]: blurb => blurb.workoutIDs,
    [T.EXERCISE]: blurb => blurb.exerciseIDs,
    [T.LOGENTRY]: blurb => blurb.logEntryIDs,
};

/* A blurb's links as a flat [{ mappingType, idEntity }] list */
export function getBlurbMappings(blurb) {
    return Object.entries(BLURB_ID_LISTS).flatMap(([type, getIDs]) =>
        (getIDs(blurb) || []).map(x => ({ mappingType: Number(type), idEntity: x.id })));
}

export function mappingKey(mapping) {
    return `${mapping.mappingType}|${mapping.idEntity}`;
}

/* Name of a mapped entity, or undefined when it can't be looked up.
 * stores: { goalStore, todoStore, metricStore, iterationStore, workoutStore, physicalStore } */
export function mappingText(stores, idMappingType, id) {
    if (!stores?.goalStore) return undefined;
    switch (idMappingType) {
        case T.METRIC: return stores.metricStore.getItem(id)?.text;
        case T.GOAL:
        case T.FITNESSGOAL: return stores.goalStore.getItem(id)?.text;
        case T.TODO: return stores.todoStore.getItem(id)?.text;
        case T.ITERATION: return stores.iterationStore.getIteration(id)?.text;
        case T.FOODITEM: return stores.physicalStore.getFoodItem(id)?.name;
        case T.WORKOUT: return stores.workoutStore.getWorkout(id)?.name;
        case T.EXERCISE: return stores.workoutStore.getExercise(id)?.name;
        case T.LOGENTRY: return stores.metricStore.getLogItem(id)?.name;
        case T.GOALTIMEPAIR: {
            let goal = stores.goalStore.getItems().find(g => (g.timePairs || []).some(tp => tp.id == id));
            return goal?.text;
        }
        case T.GOALTIMEPAIRTODO: {
            for (let goal of stores.goalStore.getItems()) {
                for (let timePair of goal.timePairs || []) {
                    let gtpt = (timePair.goalTimePairTodos || []).find(x => x.id == id);
                    if (gtpt) return stores.todoStore.getItem(gtpt.todoID)?.text;
                }
            }
            return undefined;
        }
        default: return undefined;
    }
}

export function mappingTypeText(idMappingType) {
    return blurbMappingTypes.find(x => x.id == idMappingType)?.text ?? 'Item';
}

/* Chip/accent look per kind of link (Figma: Rethink / Link Chip) */
export const LINK_KINDS = {
    goal: {
        color: '#4285F4',
        icon: '<circle cx="6" cy="6" r="5"/><circle cx="6" cy="6" r="3"/><circle cx="6" cy="6" r="1"/>'
    },
    todo: {
        color: '#F4511E',
        icon: '<path d="M4.5 5.5L6 7L11 2"/><path d="M10.5 6V9.5a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1H8"/>'
    },
    metric: {
        color: '#00897B',
        icon: '<path d="M11 6H9L7.5 10.5L4.5 1.5L3 6H1"/>'
    },
    workout: {
        color: '#E25555',
        icon: '<path d="M3.25 3.25L8.75 8.75M10.5 10.5L10 10M1.5 1.5L2 2M9 11L11 9M1 3L3 1M1.5 5L5 1.5M7 10.5L10.5 7"/>'
    },
    timePair: {
        color: '#8E6CEF',
        icon: '<circle cx="6" cy="6" r="5"/><path d="M6 3V6L8 7"/>'
    },
    other: {
        color: '#6B7280',
        icon: '<path d="M5 6.5a2.5 2.5 0 0 0 3.8.3l1.5-1.5a2.5 2.5 0 0 0-3.5-3.5l-.9.9"/><path d="M7 5.5a2.5 2.5 0 0 0-3.8-.3L1.7 6.7a2.5 2.5 0 0 0 3.5 3.5l.9-.9"/>'
    },
};

const KIND_BY_TYPE = {
    [T.GOAL]: 'goal',
    [T.FITNESSGOAL]: 'goal',
    [T.TODO]: 'todo',
    [T.ITERATION]: 'todo',
    [T.METRIC]: 'metric',
    [T.LOGENTRY]: 'metric',
    [T.WORKOUT]: 'workout',
    [T.EXERCISE]: 'workout',
    [T.GOALTIMEPAIR]: 'timePair',
    [T.GOALTIMEPAIRTODO]: 'timePair',
    [T.TODOTIMEPAIR]: 'timePair',
    [T.TODOREPEAT]: 'timePair',
};

export function linkKind(idMappingType) {
    return LINK_KINDS[KIND_BY_TYPE[idMappingType] ?? 'other'];
}

/* A 12px stroked icon for a link kind, as an SVG string for v-html */
export function linkIconSvg(kind, size = 12) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 12 12" fill="none" stroke="${kind.color}" ` +
        `stroke-linecap="round" stroke-linejoin="round">${kind.icon}</svg>`;
}
