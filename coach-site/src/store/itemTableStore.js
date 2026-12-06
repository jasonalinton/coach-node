import { defineStore, acceptHMRUpdate } from 'pinia'

export const useItemTableStore = defineStore('itemTable', {
    state: () => ({
        dragged: {
            item: undefined,
            parent: undefined
        },
        containerWidth: 0
    }),
    getters: {
        getDragged() {
            return this.dragged;
        }
    },
    actions: {
        setDraggedProps(item, parent) {
            this.dragged.item = item;
            this.dragged.parent = parent;
        },
        clearDraggedProps() {
            this.dragged.item = undefined;
            this.dragged.parent = undefined;
        }
    },
})

/* Hot-swap the store's actions and getters in dev, so components that hot-update don't call an outdated store */
if (import.meta.hot) {
    import.meta.hot.accept(acceptHMRUpdate(useItemTableStore, import.meta.hot));
}
