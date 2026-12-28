import { currentKanbanRows } from '@/store/goalStore';
import { PRIORITY_GOAL, ITEMTYPES, TIMEFRAME, KANBAN_COLUMN } from '../../../../model/constants';

/* Todo IDs in priority order, from the priority goals' Day lanes: primary, then secondary, then tertiary, each in
 * lane order. A lane is each item's newest kanban row that's open and Active in the Day timeframe (as the priority
 * goal panel shows it). A todo in the lane counts as itself; a goal counts as its todos and its sub-goals' todos.
 * Returns { todoIDs, labels }, labels by todo ID saying where its priority came from ({ priority, position, goal }) */
export async function getTodosInOrder(goalStore) {
    if (!goalStore) return { todoIDs: [], labels: {} };

    let todoIDs = [];
    let labels = {};
    let priorities = [['PRIMARY', 'Primary'], ['SECONDARY', 'Secondary'], ['TERTIARY', 'Tertiary']];
    let rowsByPriority = await Promise.all(priorities.map(([key]) => goalStore.getGoalKanban(PRIORITY_GOAL[key])));

    priorities.forEach(([, name], index) => {
        let lane = Object.values(currentKanbanRows(rowsByPriority[index] || []))
            .filter(row => !row.dateRemoved && row.idColumn == KANBAN_COLUMN.ACTIVE && row.idTimeframe == TIMEFRAME.DAY)
            .sort((a, b) => a.positionDescendant - b.positionDescendant);

        lane.forEach((row, position) => {
            let isGoal = row.idType == ITEMTYPES.GOAL;
            let ids = isGoal ? goalStore.getDescendantIDs(row.idItem).todoIDs
                : (row.idType == ITEMTYPES.TODO ? [row.idItem] : []);
            let goal = isGoal ? goalStore.getItem(row.idItem) : undefined;
            ids.forEach(id => {
                if (labels[id]) return;
                todoIDs.push(id);
                labels[id] = { priority: name, position: position + 1, goal: goal ? goal.text : undefined };
            });
        });
    });

    return { todoIDs, labels };
}
