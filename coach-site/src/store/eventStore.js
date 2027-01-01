import { defineStore, acceptHMRUpdate } from 'pinia'
import { postEndpoint } from '../api/api'
import { getEvent, getEvents } from '../api/eventAPI'
import { removeItemByID, replaceOrAddItem, sortAsc } from '../../utility'
import { getSocketConnection, deferUpdate } from './socket'

let initialized = false;
const pendingSaves = new Map();

export const useEventStore = defineStore('event', {
    state: () => ({
        events: [],
        mouseX: undefined,
        mouseY: undefined,
        startY: undefined,
        // The calendar resize in progress: { id, edge: 'top' | 'bottom', initialStart, initialEnd }. Kept here, not in the
        // event's component: the calendar draws an event in its hour's cell, so crossing an hour replaces the component
        resize: undefined
    }),
    getters: {
    },
    actions: {
        async initialize() {
            this.connectSocket();
            initialized = true;
        },
        async fill() {
            this.events = await getEvents();
        },
        setMouseXY(x, y) {
            this.mouseX = x;
            this.mouseY = y;
        },
        getEvent(id, shouldRequestServer) {
            const _this = this;
            if (shouldRequestServer) {
                getEvent(id)
                .then(event => {
                    replaceOrAddItem(event, _this.events);
                })
            }
            return this.events.find(_event => _event.id == id);
        },
        getEvents(start, end, shouldRequestServer) {
            const _this = this;
            if (shouldRequestServer) {
                getEvents(start, end)
                .then(events => {
                    events.forEach(event => {
                        replaceOrAddItem(event, _this.events);
                    });
                })
            }
            let events = this.events.filter(event => {
                return (new Date(event.startAt)).getTime() >= start && (new Date(event.startAt)).getTime() <= end;
            });
            return events;
        },
        newID() {
            let negativeIDs = this.events.filter(x => x.id < 0).map(x => x.id);
            let nextID = (negativeIDs.length > 0) ? Math.min(...negativeIDs) + - 1 : -1;
            return nextID;
        },
        async saveEvent(clientId, text, start, end, { idType, idRepeat, isAllDay, isRecommended } = {}) {
            const response = await postEndpoint("Event", "SaveEvent", 
                { clientId, text, start, end, idType, idRepeat, isAllDay: !!isAllDay, isRecommended: !!isRecommended });
            if (!response?.status?.success) return;

            const saved = response.result.event;
            let events = [...this.events];
            removeItemByID(response.result.clientId, events);
            replaceOrAddItem(saved, events);
            this.events = sortAsc(events);
            return saved;
        },
        /* Creates the event if it only exists client-side (negative ID), otherwise updates it. Resolves to the saved event.
         * Saves of the same unsaved event share one request, so e.g. Start + a task toggle don't create two events */
        async saveOrUpdateEvent(event, { idType, idRepeat } = {}) {
            if (event.id > 0) {
                await this.updateEvent(event.id, event.text, event.startAt, event.endAt);
                return event;
            }

            const key = idRepeat ?? event.id;
            if (!pendingSaves.has(key)) {
                const promise = this.saveEvent(event.id, event.text, event.startAt, event.endAt, 
                    { idType, idRepeat, isAllDay: event.isAllDay, isRecommended: event.isRecommended })
                    .finally(() => pendingSaves.delete(key));
                pendingSaves.set(key, promise);
            }
            return pendingSaves.get(key);
        },
        async mapIterationToEvent(idEvent, idIteration) {
            return postEndpoint("Event", "MapIterationToEvent", { idEvent, idIteration })
            .then(response => response?.result);
        },
        /* Maps the iteration to the event, taking it off any other event (e.g. a task moved into a block) */
        async moveIterationToEvent(idEvent, idIteration) {
            return postEndpoint("Event", "MoveIterationToEvent", { idEvent, idIteration })
            .then(response => response?.result);
        },
        /* Takes the iteration off the event; the iteration itself stays */
        async unmapIterationFromEvent(idEvent, idIteration) {
            return postEndpoint("Event", "UnmapIterationFromEvent", { idEvent, idIteration })
            .then(response => response?.result);
        },
        /* Takes a task out of a block's plan: deleted when it only existed for the block, otherwise just unmapped.
         * Resolves to true when it was deleted */
        async removeTaskFromBlock(idEvent, idIteration) {
            return postEndpoint("Event", "RemoveTaskFromBlock", { idEvent, idIteration })
            .then(response => response?.result);
        },
        async updateEvent(eventID, text, start, end) {
            return postEndpoint("Event", "UpdateEvent", {eventID, text, start, end});
        },
        replaceOrAddEvent(event) {
            replaceOrAddItem(event, this.events);
        },
        /* Saves an approved replan in one request, all or nothing: event time changes ({ eventID, start, end }), new block
         * events ({ clientKey, text, start, end, idType, idRepeat }) and the day plan. Resolves to
         * { createdEvents: [{ clientKey, event }], plan }; throws with the server's message if nothing was saved */
        async applyDayPlan(date, eventUpdates, newEvents, plan) {
            const response = await postEndpoint("Event", "ApplyDayPlan", { date, eventUpdates, newEvents, plan });
            if (!response?.status?.success) throw new Error(response?.status?.message || "Couldn't save the plan");

            let events = [...this.events];
            eventUpdates.forEach(update => {
                let event = events.find(e => e.id == update.eventID);
                if (event) {
                    event.startAt = update.start;
                    event.endAt = update.end;
                }
            });
            response.result.createdEvents.forEach(created => replaceOrAddItem(created.event, events));
            this.events = sortAsc(events);
            return response.result;
        },
        /* Loads the events in the range into the store; resolves once they're in */
        async fetchEvents(start, end) {
            let fetched = await getEvents(start, end);
            let events = [...this.events];
            (fetched || []).forEach(event => replaceOrAddItem(event, events));
            this.events = sortAsc(events);
            return fetched;
        },
        /* Schedules sprint planning's blocks, with their tasks, in one request (all or nothing). Resolves to the created
         * events ([{ clientKey, event }]), or undefined if it failed (the error is shown) */
        async scheduleBlocks(blocks) {
            const response = await postEndpoint("Event", "ScheduleBlocks", { blocks });
            if (!response?.status?.success) return;

            let events = [...this.events];
            response.result.createdEvents.forEach(created => replaceOrAddItem(created.event, events));
            this.events = sortAsc(events);
            return response.result.createdEvents;
        },
        /* Moves or resizes a block from sprint planning. Its unfinished tasks go with it; moveOut ([{ idIteration, idEvent }])
         * sends some to other blocks. Resolves to the changed events (the block first), or undefined if it failed (the
         * error is shown) */
        async moveBlock(idEvent, start, end, moveOut = []) {
            const response = await postEndpoint("Event", "MoveBlock", { idEvent, start, end, moveOut });
            if (!response?.status?.success) return;

            let events = [...this.events];
            response.result.events.forEach(event => replaceOrAddItem(event, events));
            this.events = sortAsc(events);
            return response.result.events;
        },
        async deleteEvent(eventID) {
            return postEndpoint("Event", "DeleteEvent", { eventID });
        },
        runUpdates(updates) {
            let _this = this;
            const deferred = [];

            const hasEvents = updates.events?.length > 0;
            const hasEventsRemoved = updates.eventIDRemoved?.length > 0;
            if (hasEvents || hasEventsRemoved) {
                let events = [..._this.events];
                if (hasEvents) updates.events.forEach(event => replaceOrAddItem(event, events));
                if (hasEventsRemoved) updates.eventIDRemoved.forEach(id => removeItemByID(id, events));
                deferred.push(() => { _this.events = sortAsc(events); });
            }
            // Iterations updated inside events
            if (updates.iterations?.length > 0) {
                updates.iterations.forEach(iteration => {
                    _this.events.forEach(_event => {
                        if (_event.iterations.some(i => i.id == iteration.id)) {
                            let iters = [..._event.iterations];
                            replaceOrAddItem(iteration, iters);
                            deferred.push(() => { _event.iterations = sortAsc(iters); });
                        }
                    });
                });
            }
            // Iteration IDs removed from events
            if (updates.iterationIDsRemoved?.length > 0) {
                updates.iterationIDsRemoved.forEach(iterationID => {
                    _this.events.forEach(_event => {
                        if (_event.iterations.some(i => i.id == iterationID)) {
                            let iters = [..._event.iterations];
                            removeItemByID(iterationID, iters);
                            deferred.push(() => { _event.iterations = sortAsc(iters); });
                        }
                    });
                });
            }

            deferred.forEach(fn => deferUpdate(fn));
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
    import.meta.hot.accept(acceptHMRUpdate(useEventStore, import.meta.hot));
}
