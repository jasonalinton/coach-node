import { defineStore, acceptHMRUpdate } from 'pinia'
import { postEndpoint } from '../api/api'
import { replaceOrAddItem, removeItemByID } from '../../utility'

/* Pain & ailment tracker for the AvatarPanel's Body tab (api/Ailment). Each ailment carries its entries, oldest first */
export const useAilmentStore = defineStore('ailment', {
    state: () => ({
        ailments: [],
        isLoaded: false,
    }),
    getters: {
        activeAilments: (state) => state.ailments.filter(x => x.status != 'resolved'),
        resolvedAilments: (state) => state.ailments.filter(x => x.status == 'resolved'),
    },
    actions: {
        fill() {
            return postEndpoint("Ailment", "GetAilments", {})
                .then(response => {
                    if (response?.status?.success) {
                        this.ailments = response.result;
                        this.isLoaded = true;
                    }
                    return this.ailments;
                });
        },
        getAilment(id) {
            return this.ailments.find(x => x.id == id);
        },
        /* Creates the ailment when id is 0 */
        saveAilment(ailment) {
            return postEndpoint("Ailment", "SaveAilment", ailment)
                .then(response => this.onAilment(response));
        },
        deleteAilment(id) {
            return postEndpoint("Ailment", "DeleteAilment", { id })
                .then(response => {
                    if (response?.status?.success) removeItemByID(id, this.ailments);
                    return response?.status?.success;
                });
        },
        /* status is optional: also sets the ailment's status. isEarlierTime: a new entry for a time the spot felt off
           before the ailment (the server adds a completed iteration on the ailment's todo for it) */
        saveEntry(entry, status, isEarlierTime = false) {
            return postEndpoint("Ailment", "SaveAilmentEntry", { entry, status, isEarlierTime })
                .then(response => this.onAilment(response));
        },
        /* type: continues (idAilment continues from idLinkedAilment) | connected. Both ailments change, so the server
           returns them all */
        saveLink(idAilment, idLinkedAilment, type) {
            return postEndpoint("Ailment", "SaveAilmentLink", { idAilment, idLinkedAilment, type })
                .then(response => this.onAilments(response));
        },
        deleteLink(id) {
            return postEndpoint("Ailment", "DeleteAilmentLink", { id })
                .then(response => this.onAilments(response));
        },
        onAilments(response) {
            if (!response?.status?.success) return false;
            this.ailments = response.result;
            return true;
        },
        /* A PT exercise for an ailment (id 0 creates it). The server returns the ailment with each exercise's loggedDates */
        saveExercise(exercise) {
            return postEndpoint("Ailment", "SaveAilmentExercise", exercise)
                .then(response => this.onAilment(response));
        },
        deleteExercise(id) {
            return postEndpoint("Ailment", "DeleteAilmentExercise", { id })
                .then(response => this.onAilment(response));
        },
        deleteEntry(id) {
            return postEndpoint("Ailment", "DeleteAilmentEntry", { id })
                .then(response => this.onAilment(response));
        },
        onAilment(response) {
            if (!response?.status?.success) return undefined;
            replaceOrAddItem(response.result, this.ailments);
            return response.result;
        },
    }
})

/* Hot-swap the store's actions in dev. Without this, a page keeps the store it first loaded until it's reloaded,
   while its components hot-update - so a component can call an action argument the old store doesn't know about */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useAilmentStore, import.meta.hot));
}
