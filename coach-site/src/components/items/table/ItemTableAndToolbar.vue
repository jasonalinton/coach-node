<template>
    <div class="d-flex flex-column">
        <ItemTableToolbar :itemType="itemType"
                          @setColumns="selectedColumns = $event" 
                          @setSortBy="sortBy = $event"
                          @setSearchTerm="searchTerm = $event"
                          :counts="counts"
                          @addItem="addItem"/>
        <ItemTable :itemType="itemType"
                   :sortBy="sortBy"
                   :searchTerm="searchTerm"
                   :selectedColumns="selectedColumns"
                   @setCounts="counts = $event"
                   @setDraggedItem="draggedItem = $event"
                   @openItemForm="openItemForm"/>
        <div v-if="form.id" class="item modal fade" :id="`${form.itemType}-${form.id}-Modal`" tabindex="-1" 
             :aria-labelledby="`${form.itemType}-${form.id}-ModalLabel`" aria-hidden="true" :ref="`${form.itemType}-${form.id}-Modal`">
            <GoalFormModal v-if="form.itemType == 'goal'" :id="form.id"
                           @closeItemModal="closeItemModal" />
            <RoutineFormModal v-if="form.itemType == 'routine'" :id="form.id"
                              @closeItemModal="closeItemModal" />
            <TodoFormModal v-if="form.itemType == 'todo'" :id="form.id"
                              @closeItemModal="closeItemModal" />
            <MetricFormModal v-if="form.itemType == 'metric'" :id="form.id"
                              @closeItemModal="closeItemModal" />
        </div>
    </div>
</template>

<script>
import ItemTableToolbar from './ItemTableToolbar.vue';
import ItemTable from './ItemTable.vue';
import GoalFormModal from '../form/goal/GoalFormModal.vue'
import RoutineFormModal from '../form/routine/RoutineFormModal.vue'
import TodoFormModal from '../form/todo/TodoFormModal.vue';
import MetricFormModal from '../form/metric/MetricFormModal.vue';
import { Modal } from 'bootstrap';

export default {
    name: 'ItemTableAndToolbar',
    components: { ItemTableToolbar, ItemTable, GoalFormModal, RoutineFormModal, TodoFormModal, MetricFormModal },
    props: {
      itemType: String
    },
    provide() {
        return {
            draggedItem: this.draggedItem,
        }
    },
    data: function() {
        return {
            appStore: undefined,
            sortBy: null,
            searchTerm: "",
            counts: null,
            selectedColumns: null,
            store: null,
            draggedItem: null,
            formItemID: undefined,
            form: {
                id: undefined,
                itemType: undefined
            },
            modal: undefined
        }
    },
    created: async function() {
        let appStore = await import(`@/store/appStore`);
        this.appStore = appStore.useAppStore();
    },
    methods: {
        async openItemForm(data) {
            if (data.itemType == "todo") {
                this.appStore.selectTodoForm(data.id);
            } else {
                this.form.id = undefined;
                this.form.itemType = undefined
                await this.$nextTick();
                this.form.id = data.id;
                this.form.itemType = data.itemType;
                await this.$nextTick();
                this.modal = new Modal(this.$refs[`${data.itemType}-${data.id}-Modal`]);
                if (data.itemType == "goal" || data.itemType == "todo" || data.itemType == "routine" || data.itemType == "metric") {
                    this.modal.show();
                } 
            }
        },
        async addItem(itemType) {
            this.form.id = undefined;
            this.form.itemType = undefined
            await this.$nextTick();
            this.form.id = -1;
            this.form.itemType = itemType;
            await this.$nextTick();
            this.modal = new Modal(this.$refs[`${itemType}-${this.form.id}-Modal`]);
            if (itemType == "goal" || itemType == "todo" || itemType == "routine" || itemType == "metric") {
                this.modal.show();
            } 
        },
        async closeItemModal() {
            this.modal.hide();
            this.modal = undefined;
            this.form.id = undefined;
            this.form.itemType = undefined;
        }
    }
}
</script>

<style>
.item .modal-lg {
    max-width: 950px;
}

.item .modal-xl {
    /* max-width: 1180px; */
    max-width: none;
    margin-left: 50px;
    margin-right: 50px;
}

@media (max-width: 767.98px) {
    .item .modal-xl {
        max-width: none;
        margin-left: 0px;
        margin-right: 0px;
    }
}

.item .modal-body .container {
    /* max-width: none; */
}
</style>