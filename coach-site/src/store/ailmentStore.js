import { defineStore } from 'pinia'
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
        /* status is optional: also sets the ailment's status */
        saveEntry(entry, status) {
            return postEndpoint("Ailment", "SaveAilmentEntry", { entry, status })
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
