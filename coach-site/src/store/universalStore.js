import { defineStore, acceptHMRUpdate } from 'pinia';
import moment from 'moment';
import { getSocketConnection, deferUpdate } from './socket';
import { replaceOrAddItem, sortAsc } from '../../utility';
import { getTimeframeEndpoints } from '../../utility/timeUtility';
import { postEndpoint } from '../api/api';
import { BLURBTYPE, ITEMTYPES } from '../model/constants';
import { useMetricStore } from '@/store/metricStore';
import { useGoalStore } from '@/store/goalStore';
import { useTodoStore } from '@/store/todoStore';
import { useRoutineStore } from '@/store/routineStore';

let initialized = false;

export const useUniversalStore = defineStore('universal', {
    state: () => ({
        blurbs: [],
        /* Every row of the Type table except the root, loaded by loadTypes */
        types: [],
        typesLoaded: false
    }),
    getters: {
        /* parentID -> child types, in position order (types without a position last, by ID) */
        typesByParent(state) {
            let map = {};
            state.types.forEach(type => {
                (map[type.parentID] = map[type.parentID] || []).push(type);
            });
            Object.values(map).forEach(list => list.sort(comparePosition));
            return map;
        }
    },
    actions: {
        async loadTypes() {
            let response = await postEndpoint("Universal", "GetTypes", {});
            if (response && response.status && response.status.success) {
                this.types = response.result;
                this.typesLoaded = true;
            }
        },
        /* Creates the type when id is 0, otherwise updates it. Resolves to the saved type, or undefined if it failed.
         * Other clients get the change through the universal updates; this one also applies the result right away,
         * so the caller can select a new type before the socket update arrives */
        async saveType({ id, parentID, text, altText, description }) {
            let response = await postEndpoint("Universal", "SaveType", { id: id || 0, parentID, text, altText, description });
            if (!response || !response.status || !response.status.success) return;
            replaceOrAddItem(response.result, this.types);
            return this.onResponse(response);
        },
        /* Orders the parent's children as ids. Positions change here first so the list doesn't jump while it saves */
        async setTypePositions(parentID, ids) {
            ids.forEach((id, index) => {
                let type = this.types.find(x => x.id == id);
                if (type) type.position = index + 1;
            });
            let response = await postEndpoint("Universal", "SetTypePositions", { parentID, ids });
            if (response && response.status && response.status.success) {
                this.onResponse(response);
            } else {
                await this.loadTypes();
            }
        },
        async initialize() {
            this.connectSocket();
            this.loadTypes();
            initialized = true;
        },
        getBlurb(id) {
            let blurb = this.blurbs.find(x => x.id == id);
            if (!blurb) {
                let _this = this;
                postEndpoint("Blurb", "GetBlurb", { id })
                    .then(response => {
                        replaceOrAddItem(response.result, _this.blurbs);
                    });
            }
            return blurb;
        },
        getBlurbsWithID(ids) {
            let blurbs = this.blurbs.filter(b => ids.includes(b.id))
            if (blurbs.length != ids.length) {
                postEndpoint("Blurb", "GetBlurbsWithIDs", { ids })
                    .then(response => {
                        response.result.forEach(blurb => {
                            replaceOrAddItem(blurb, this.blurbs);

                        })
                    });
            }
            return blurbs;
        },
        getBlurbs(idTimeframe, datetime) {
            let _this = this;
            postEndpoint("Blurb", "GetBlurbs", { idTimeframe, datetime})
                .then(response => {
                    response.result.forEach(blurb => {
                        replaceOrAddItem(blurb, _this.blurbs);
                    });
                    // sortAsc(_this.blurbs);
                });
            let {start, end} = getTimeframeEndpoints(idTimeframe, datetime);

            // Thread entries (idPrevious set) show inside their thread's root, not on their own
            return this.blurbs.filter(blurb => {
                if (blurb.idPrevious) return false;
                return (new Date(blurb.datetime)).getTime() >= start && (new Date(blurb.datetime)).getTime() <= end;
            });
        },
        /* Searches every blurb's title and text (all dates). Adds the matches to the store and resolves to their IDs,
         * newest first, plus the IDs that weren't in the store before (so timelines can hide them after the search).
         * A match in a thread entry returns the thread's root. idMetric limits it to one metric */
        async searchBlurbs(query, idMetric) {
            let response = await postEndpoint("Blurb", "SearchBlurbs", { query, idMetric });
            if (!response || !response.status || !response.status.success)
                throw new Error("Blurb search failed");
            let loadedIDs = new Set(this.blurbs.map(blurb => blurb.id));
            response.result.forEach(blurb => replaceOrAddItem(blurb, this.blurbs));
            let ids = response.result.map(blurb => blurb.id);
            return { ids, addedIDs: ids.filter(id => !loadedIDs.has(id)) };
        },
        getBlurbsInMetric(idMetric, idTimeframe, datetime) {
            let _this = this;
            postEndpoint("Blurb", "GetBlurbsInMetric", { idMetric, idTimeframe, datetime })
            .then(response => {
                let blurbs = [..._this.blurbs];
                response.result.forEach(blurb => replaceOrAddItem(blurb, blurbs));
                _this.blurbs = sortAsc(blurbs);
                return response.result;
            });

            let blurbs = this.blurbs.filter(blurb => blurb.idMetric == idMetric);
            return blurbs;
        },
        getBriefingBlurbs(idTimeframe, datetime) {
            let _this = this;
            postEndpoint("Blurb", "GetBriefingBlurbs", { idTimeframe, datetime })
            .then(response => {
                let blurbs = [..._this.blurbs];
                response.result.forEach(blurb => replaceOrAddItem(blurb, blurbs));
                _this.blurbs = sortAsc(blurbs);
                return response.result;
            });

            let blurbs = this.blurbs.filter(blurb => blurb.idType == BLURBTYPE.BRIEFING || blurb.idType == BLURBTYPE.DEBRIEFING);
            return blurbs;
        },
        // datetime: when the note was written. briefingDatetime: any date in the briefing's period,
        // sent as local wall-clock time so the server files it under the user's day, not the UTC one
        addBriefingBlurb(text, datetime, briefingDatetime, idBlurbType, idMetric, idTimeframe, json) {
            briefingDatetime = moment(briefingDatetime).format('YYYY-MM-DDTHH:mm:ss');
            let data = { text, json, datetime, briefingDatetime, idBlurbType, idMetric, idTimeframe };
            return postEndpoint("Blurb", "AddBriefingBlurb", data)
                .then(this.onResponse);
        },
        onResponse(response) {
            if (response.updates)
                this.runUpdates(response.updates);
            return response.result;
        },
        runUpdates(updates) {
            if (updates.types?.length > 0) {
                deferUpdate(() => {
                    let types = [...this.types];
                    updates.types.forEach(type => replaceOrAddItem(type, types));
                    this.types = types;
                });
            }

            const hasBlurbs = updates.blurbs?.length > 0;
            const hasRemovals = updates.blurbIDsRemoved?.length > 0;
            if (!hasBlurbs && !hasRemovals) return;

            // Copy the list inside the deferred fn, so updates queued in the same tick build on each other
            // instead of each overwriting the list with its own stale copy
            deferUpdate(() => {
                let blurbs = [...this.blurbs];
                if (hasBlurbs) updates.blurbs.forEach(blurb => replaceOrAddItem(blurb, blurbs));
                if (hasRemovals) updates.blurbIDsRemoved.forEach(id => removeItemByID(id, blurbs));
                this.blurbs = sortAsc(blurbs);
            });
        },
        addMetricBlurb(idMetric, datetime, text, title, json) {
            return postEndpoint("Blurb", "AddMetricBlurb", { idMetric, datetime, text, title, json })
                .then(response => response.result);
        },
        // idType: the blurb's primary type; undefined defaults to BLURBTYPE.BLURB
        addBlurb(idMappingType, typeIDs, text, title, datetime, mappings, json, idType) {
            let data = { idMappingType, idType, typeIDs, text, title, json, datetime, mappings };
            return postEndpoint("Blurb", "AddBlurb", data)
                .then(this.onResponse);
        },
        // idType: the blurb's primary type (e.g. BLURBTYPE.BRIEFING/DEBRIEFING); undefined leaves it unchanged
        // mappings_Updated: existing mapping rows (by id) to change in place; currently briefing mappings only
        updateBlurb(idBlurb, idMappingType, typeIDs_Added, typeIDs_Removed, text, title, datetime, mappings_Added, mappings_Removed, json, idType, mappings_Updated = []) {
            let data = {
                idBlurb, idMappingType, idType, text, title, json, datetime,
                typeIDs_Added, typeIDs_Removed,
                mappings_Added, mappings_Removed, mappings_Updated
            };
            return postEndpoint("Blurb", "UpdateBlurb", data)
                .then(this.onResponse);
        },
        /* Blurb threads: adds a new blurb to the thread idBlurb is in. The server places it by datetime */
        addThreadEntry(idBlurb, datetime, text, json) {
            return postEndpoint("Blurb", "AddThreadEntry", { idBlurb, datetime, text, json })
                .then(this.onResponse);
        },
        /* Deletes a thread entry; the server links the entries either side of it together */
        removeThreadEntry(idBlurb) {
            return postEndpoint("Blurb", "RemoveThreadEntry", { id: idBlurb })
                .then(this.onResponse);
        },
        /* Pins exactly these items of itemType ('metric' | 'goal' | 'todo' | 'routine'), in this order,
           and unpins the rest. Updates the store right away; the server's socket update confirms it */
        setPinnedItems(itemType, pinnedIDs) {
            let stores = { metric: useMetricStore, goal: useGoalStore, todo: useTodoStore, routine: useRoutineStore };
            let items = stores[itemType]().getItems();
            items.forEach(item => {
                let index = pinnedIDs.indexOf(item.id);
                let pinPosition = (index >= 0) ? index + 1 : null;
                if (item.pinPosition != pinPosition) item.pinPosition = pinPosition;
            });

            let idItemType = ITEMTYPES[itemType.toUpperCase()];
            return postEndpoint("Universal", "SetPinnedItems", { idItemType, ids: pinnedIDs });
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
    import.meta.hot.accept(acceptHMRUpdate(useUniversalStore, import.meta.hot));
}

function comparePosition(a, b) {
    let positionA = a.position ?? Number.MAX_SAFE_INTEGER;
    let positionB = b.position ?? Number.MAX_SAFE_INTEGER;
    return (positionA - positionB) || (a.id - b.id);
}
