import { todoTypes, mediums } from '../../../../model/types';
import { ITEMTYPES, TODOTYPE, TYPE } from '../../../../model/constants';

/* Task and Event sit under Todo in the Type table, but they're item kinds, not types picked on the form */
const HIDDEN_TODO_TYPE_IDS = [TODOTYPE.TASK, TODOTYPE.EVENT];

/** Options for the todo form's Type dropdown: Todo's children from the store, so types made in the
 *  Types manager show up. Until types are loaded, the hard-coded list */
export function todoTypeOptions(universalStore) {
    if (!universalStore || !universalStore.typesLoaded) return todoTypes;
    let children = (universalStore.typesByParent[ITEMTYPES.TODO] || [])
        .filter(type => !HIDDEN_TODO_TYPE_IDS.includes(type.id))
        .map(type => ({ id: type.id, text: type.text }));

    // NOTE: types.js puts some physical activity types in this list until the todo form refactor. Keep them
    // (with their current names) so todos that use them don't show a blank Type
    let extras = todoTypes
        .filter(type => !children.some(child => child.id == type.id))
        .map(type => ({ ...type, text: universalStore.types.find(x => x.id == type.id)?.text || type.text }));
    return children.concat(extras);
}

/** TypePicker props for a todo's Type: Todo's children minus Task and Event, plus the types.js extras
 *  (physical activity types that live elsewhere in the tree) */
export const TODO_TYPE_PICKER = {
    rootID: ITEMTYPES.TODO,
    ignoreIDs: HIDDEN_TODO_TYPE_IDS,
    extraIDs: todoTypes.map(type => type.id)
};

/** Options for the todo form's Medium dropdown: Medium's children from the store */
export function mediumOptions(universalStore) {
    if (!universalStore || !universalStore.typesLoaded) return mediums;
    return (universalStore.typesByParent[TYPE.MEDIUM] || []).map(type => ({ id: type.id, text: type.text }));
}
