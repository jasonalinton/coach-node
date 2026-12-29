import { defineStore, acceptHMRUpdate } from 'pinia'
import { markRaw } from 'vue'
import { getMetrics, getLogItems, deleteLogEntry, getMetricKanban as fetchMetricKanban } from '../api/metricAPI'
import { replaceOrAddItem, sortAsc, clone, capitalize, indexByID, pickByID, getByID } from '../../utility';
import { getSocketConnection, deferUpdate, withUpdatedItems } from './socket'
import { useGoalStore } from '@/store/goalStore'
import { useTodoStore } from '@/store/todoStore'
import { useRoutineStore } from '@/store/routineStore'
import { postEndpoint } from '../api/api';

let initialized = false;

export const useMetricStore = defineStore('metric', {
    state: () => ({
        metrics: [],
        logItems: [],
        draggedKanbanTask: null
    }),
    getters: {
        getDraggedKanbanTask: (state) => state.draggedKanbanTask,
        // id -> [index, item]; rebuilt only when the list changes
        metricIndex: (state) => indexByID(state.metrics)
    },
    actions: {
        async initialize() {
            let promise = this.fill();
            this.connectSocket();
            initialized = true;
            return promise;
        },
        async fill() {
            return getMetrics().then(res => this.metrics = res);
        },
        initializeItems(metrics, allMetrics, updates) {
            let goalStore = useGoalStore();
            let todoStore = useTodoStore();
            let routineStore = useRoutineStore();

            allMetrics = allMetrics || this.metrics;
            metrics = metrics || allMetrics;
            let metricIndex  = indexByID(allMetrics);
            let goalIndex    = withUpdatedItems(goalStore.goals, goalStore.goalIndex, updates?.goals);
            let todoIndex    = withUpdatedItems(todoStore.todos, todoStore.todoIndex, updates?.todos);
            let routineIndex = withUpdatedItems(routineStore.routines, routineStore.routineIndex, updates?.routines);
            metrics.forEach(metric => {
                metric.parents  = markRaw(pickByID(metric.parentIDs, metricIndex));
                metric.children = markRaw(pickByID(metric.childIDs, metricIndex));
                metric.goals    = markRaw(pickByID(metric.goalIDs, goalIndex));
                metric.todos    = markRaw(pickByID(metric.todoIDs, todoIndex));
                metric.routines = markRaw(pickByID(metric.routineIDs, routineIndex));
            })
        },
        getItems() {
            return this.metrics;
        },
        getItem(id) {
            return getByID(id, this.metricIndex);
        },
        repositionItem(parentType, itemType, parentID, itemID, newPosition) {
            var data = { newPosition };
            data[`${parentType}ID`] = parentID;
            data.itemID = itemID;
        
            itemType = capitalize(itemType);
            parentType = capitalize(parentType);

            return postEndpoint(parentType, `Reposition${itemType}In${parentType}`, data);
        },
        createAndMapItem(metricID, itemType, itemText) {
            let data = { metricID, itemType, itemText };
            return postEndpoint("Metric", "CreateAndMapItemToMetric", data)
            .then(response => response.result);
        },
        mapItems(metricID, itemType, addedIDs, removedIDs) {
            let data = { metricID, itemType, addedIDs, removedIDs };
            return postEndpoint("Metric", "MapItemsToMetric", data)
            .then(response => response.result);
        },
        saveMetric(model) {
            return postEndpoint("Metric", "SaveMetric", model)
            .then(response => response.result);
        },
        saveDescription(metricID, description) {
            let model = {
                id: metricID,
                description: {
                    value: description
                }
            };
            this.saveMetric(model);
        },
        addBlurb(idMetric, blurb) {
            let data = {
                ...blurb,
                idMetric,
                idBlurbType: blurb.idType,
            }
            return postEndpoint("Metric", "AddBlurbToMetric", data)
            .then(response => response.result);
        },
        updateBlurb(blurb) {
            let data = {
                idBlurb: blurb.id,
                idBlurbType: blurb.idType,
                ...blurb
            }
            return postEndpoint("Metric", "UpdateBlurbInMetric", data)
            .then(response => response.result);
        },
        setDraggedKanbanTask(item) {
            this.draggedKanbanTask = item;
        },
        clearDraggedKanbanTask() {
            this.draggedKanbanTask = null;
        },
        getMetricKanban(idMetric) {
            return fetchMetricKanban(idMetric);
        },
        // MetricController's SetMetricKanbanTaskProps names the goal slot "idGoal" (not
        // "idDescendant" like the Goal-owned kanban) - idDescendant here is just the
        // shared cross-store parameter name KanbanColumn calls positionally.
        setKanbanTask(idParent, idDescendant, idTodo, idIteration, idColumn, idTimeframe, positionDescendant, date, dateAdded, dateRemoved) {
            let data = { idParent, idGoal: idDescendant, idTodo, idIteration, idColumn, idTimeframe, positionDescendant, date, dateAdded, dateRemoved };
            return postEndpoint("Metric", "SetMetricKanbanTask", data)
            .then(response => response.result);
        },
        removeKanbanTask(id, dateRemoved) {
            return postEndpoint("Metric", "RemoveMetricKanbanTask", { id, dateRemoved })
            .then(response => response.result);
        },
        initializeLogItems() {
            let _this = this;
            getLogItems()
            .then(logItems => {
                _this.logItems = logItems;
            })
        },
        getLogItems() {
            return clone(this.logItems);
        },
        getLogItem(id) {
            let logItem = this.logItems.find(x => x.id == id)
            return logItem ? clone(this.logItems.find(x => x.id == id)) : undefined;
        },
        async logLogItem(model) {
            let _this = this;
            // Resolves to the saved log item, or undefined when it didn't save
            return postEndpoint("Metric", "LogLogItem", model)
                .then((response) => {
                    if (response?.result)
                        replaceOrAddItem(response.result, _this.logItems);
                    return response?.result;
                });
        },
        async deleteLogEntry(logEntryID) {
            let _this = this;
            return deleteLogEntry(logEntryID)
            .then((logItem) => {
                replaceOrAddItem(logItem, _this.logItems);
            });
        },
        runUpdates(updates) {
            if (!updates.metrics?.length) return;

            // Copy the list inside the deferred fn, so updates queued in the same tick build on each other
            // instead of each overwriting the list with its own stale copy
            deferUpdate(() => {
                let metrics = [...this.metrics];
                updates.metrics.forEach(metric => replaceOrAddItem(metric, metrics));
                this.initializeItems(updates.metrics, metrics, updates);
                this.metrics = sortAsc(metrics);
            });
        },
        connectSocket() {
            if (!initialized) {
                let coachConnection = getSocketConnection("coachHub");
                coachConnection.on("SendUpdates", updateModel => {
                    this.runUpdates(updateModel);
                });
            }
        }
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useMetricStore, import.meta.hot));
}
