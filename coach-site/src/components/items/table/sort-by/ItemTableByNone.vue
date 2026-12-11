<template>
    <!-- Error -->
    <div v-if="errorMessage">{{ errorMessage }}</div>
   <!-- Loading -->
   <div v-else-if="isLoading == true && !parentItem">Loading...</div>
   <!-- Table -->
   <div v-else class="row g-0">
       <div :class="[itemType, 'table col-12']">
           <table :class="['item table table-sm table-borderless', (parentItem) ? 'child' : '']"
                  :style="{ 'width': `${tableWidth}px`}">
               <thead :class="[(!parentItem) ? 'sticky-top' : '']">
                    <tr>
                        <th v-for="column in columns" :key="column.position"
                            :style="{ 'min-width': `${column.setWidth}px`, 'max-width': `${column.setWidth}px`}">
                            {{ column.text }}
                        </th>
                        <!-- Action buttons -->
                        <th></th>
                    </tr>
               </thead>
               <tbody>
                   <template v-for="group in groups" :key="group.key">
                   <!-- Group header (only when the root table has pinned items) -->
                   <tr v-if="group.label" class="group-row">
                       <td :colspan="columns.length + 1">
                           <span class="group-label">{{ group.label }}</span>
                           <span class="group-count">{{ group.items.length }}</span>
                           <span v-if="group.hint" class="group-count">· {{ group.hint }}</span>
                       </td>
                   </tr>
                    <!-- eslint-disable-next-line vue/no-template-key -->
                   <template v-for="(item) in group.items" :key="item.id">
                        <!-- eslint-disable-next-line vue/valid-v-for -->
                        <ItemTableRow
                                     :item="item"
                                     :parent="parentItem"
                                     :canPin="!parentItem"
                                     :isPinned="isPinned(item)"
                                     @togglePin="togglePin(item)"
                                     :columns="columns"
                                     :states="states(item)"
                                     @showItems="showItems"
                                     @repositionItem="repositionItem"
                                     @openItemForm="$emit('openItemForm', $event)"
                                     @deleteItem="deleteItem(item.id)"/>
                        <!-- eslint-disable-next-line vue/require-v-for-key -->
                        <tr class="child-row">
                           <td :colspan="columns.length + 1">
                               <ItemTable v-if="options.dropItems.items.parents && states(item).text || states(item).parents"
                                          :itemType="itemType"
                                          property="parents"
                                          :parentItem="item"
                                          :selectedColumns="selectedColumns" 
                                          :isParent="true"
                                          :level="level + 1" 
                                          @openItemForm="$emit('openItemForm', $event)"/>
                               <ItemTable v-if="options.dropItems.items.children && states(item).text || states(item).children"
                                          :itemType="itemType"
                                          property="children"
                                          :parentItem="item"
                                          :selectedColumns="selectedColumns" 
                                          :isChild="true"
                                          :level="level + 1" 
                                          @openItemForm="$emit('openItemForm', $event)"/>
                               <ItemTable v-if="(options.dropItems.items.metrics && states(item).text 
                                          || states(item).metrics) && itemType != 'metric'"
                                          itemType="metric"
                                          property="metrics"
                                          :parentItem="item"
                                          :selectedColumns="getUpdatedSelectedColumns(selectedColumns, 'metric')" 
                                          :level="level + 1" 
                                          @openItemForm="$emit('openItemForm', $event)"/>
                               <ItemTable v-if="(options.dropItems.items.goals && states(item).text 
                                          || states(item).goals) && itemType != 'goal'"
                                          itemType="goal"
                                          property="goals"
                                          :parentItem="item"
                                          :selectedColumns="getUpdatedSelectedColumns(selectedColumns, 'goal')" 
                                          :level="level + 1" 
                                          @openItemForm="$emit('openItemForm', $event)"/>
                               <ItemTable v-if="(options.dropItems.items.routines && states(item).text 
                                          || states(item).routines) && itemType != 'routine'"
                                          itemType="routine"
                                          property="routines"
                                          :parentItem="item"
                                          :selectedColumns="getUpdatedSelectedColumns(selectedColumns, 'routine')" 
                                          :level="level + 1" 
                                          @openItemForm="$emit('openItemForm', $event)" />
                               <ItemTable v-if="(options.dropItems.items.todos && states(item).text 
                                          || states(item).todos) && itemType != 'todo'"
                                          itemType="todo"
                                          property="todos"
                                          :parentItem="item"
                                          :selectedColumns="getUpdatedSelectedColumns(selectedColumns, 'todo')" 
                                          :level="level + 1"
                                          @openItemForm="$emit('openItemForm', $event)" />
                           </td>
                       </tr>
                   </template>
                   </template>
               </tbody>
           </table>
       </div>
   </div>
</template>

<script>
import ItemTableRow from '../../component/ItemTableRow.vue'; 
import { sortDesc, capitalize, clone } from '../../../../../utility';
import { columnConfigs } from '../../../../config/item-table-column-config';
import { defineAsyncComponent } from 'vue'

// https://v3-migration.vuejs.org/breaking-changes/async-components.html
const ItemTable = defineAsyncComponent(() =>
  import('../ItemTable.vue')
)

export default {
    components: { 
        ItemTableRow,
        ItemTable
    },
    name: 'ItemTableByNone',
    props: {
        itemType: String,
        property: String,
        selectedColumns: Array,
        searchTerm: {
          type: String,
          default: ""
        },
        options: {
            type: Object,
            default: () => ({ 
            showRootOnly: true,
            dropItems: {
                items: {
                    parents: false,
                    children: true,
                    metrics: false,
                    goals: true,
                    routines: true,
                    todos: true
                },
                planner: {
                    events: false,
                    iterations: false
                }
            }
        })
        },
    },
    provide() {
        return {
            options: this.options,
        }
    },
    inject: [ 'level', 'levelPadding', 'parentItem', 'isParent', 'isChild'],
    data: function() {
        return {
            errorMessage: null,
            isLoading: false,
            itemTableVM: null,
            tableWidth: this.width,
            shownItems: [],
            store: null,
            appStore: null,
            metricStore: undefined,
            goalStore: undefined,
            routineStore: undefined,
            todoStore: undefined,
            universalStore: undefined,
        }
    },
    created: async function() {
        let appStore = await import(`@/store/appStore`);
        this.appStore = appStore.useAppStore();
        
        let metricStore = await import(`@/store/metricStore`);
        this.metricStore = metricStore.useMetricStore();
        
        let goalStore = await import(`@/store/goalStore`);
        this.goalStore = goalStore.useGoalStore();
        
        let routineStore = await import(`@/store/routineStore`);
        this.routineStore = routineStore.useRoutineStore();
        
        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();

        let universalStore = await import(`@/store/universalStore`);
        this.universalStore = universalStore.useUniversalStore();
        
        let storeObject = await import(`@/store/${this.itemType}Store.js`);
        let useStore = storeObject[`use${this.itemTypeCapitalized}Store`];
        this.store = useStore();
    },
    computed: {
        itemTypeCapitalized() { return capitalize(this.itemType); },
        /* Pinned items shown in the table (after search), in pinned order. Only the top-level table splits them out */
        pinnedItems() {
            if (this.parentItem) return [];
            return this.items.filter(x => this.isPinned(x)).sort((a, b) => a.pinPosition - b.pinPosition);
        },
        /* Every pinned item of this type, ignoring search and root-only. SetPinnedItems replaces the whole
           pinned list, so changes must start from this, not from what's on screen */
        allPinnedIDs() {
            if (!this.store) return [];
            return this.getStore(this.itemType).getItems()
                .filter(x => this.isPinned(x))
                .sort((a, b) => a.pinPosition - b.pinPosition)
                .map(x => x.id);
        },
        groups() {
            if (this.pinnedItems.length == 0) {
                return [{ key: 'all', label: null, items: this.items }];
            }
            return [
                { key: 'pinned', label: 'Pinned', hint: (this.pinnedItems.length > 1) ? 'drag to reorder' : null, items: this.pinnedItems },
                { key: 'all', label: `All ${this.itemType}s`, items: this.items.filter(x => !this.isPinned(x)) }
            ];
        },
        /* Search match count for the toolbar ("3 of 9") */
        counts() {
            if (this.parentItem || !this.store) return null;
            return { shown: this.items.length, total: this.getStore(this.itemType).getItems().length };
        },
        width() { return this.appStore?.bodyOuterWidth || 0; },
        shownItemsById() { return new Map(this.shownItems.map(x => [x.id, x])); },
        showRootOnly() { return (this.options.showRootOnly && this.searchTerm == "") ? true : false },
        columns() {
            let columns = [];
            let i = 1;
            let _this = this;
            this.selectedColumns.forEach(column => {
                let columnConfig = clone(columnConfigs.find(x => x.text == column));
                columnConfig.position = i++;
                if (column == "Text" && !_this.isParent && !_this.isChild) {
                    columnConfig.iconName = `${this.itemType}-icon`;
                }
                columns.push(columnConfig);
            })
            this.setColumnWidths(columns);
            return columns;
        },
        items() {
            if (this.store) {
                let items = this.getStore(this.itemType).getItems();

                if (this.parentItem) {
                    let parent = this[`${this.parentItem.itemType}Store`].getItem(this.parentItem.id);

                    let childIDs = parent[this.property].map(x => x.id);
                    items = items.filter(x => childIDs.includes(x.id));

                    items = items.sort((a, b) => {
                        let positionA = a.positions
                            .find(x => x.parentType == parent.itemType && x.parentID == parent.id).position;
                        let positionB = b.positions
                            .find(x => x.parentType == parent.itemType && x.parentID == parent.id).position;
                        return  positionA - positionB;
                    })


                } else {
                    if (this.showRootOnly && this.itemType != 'metric') {
                        items = items.filter(x => x.parentIDs.length == 0);
                    }
                    items = sortDesc(items, 'id');
                }

                this.refreshShownItems(items);

                if (this.searchTerm == "") {
                    return items;
                } else {
                    const searchTermLower = this.searchTerm.toLowerCase();
                    return items.filter(x => x.text.toLowerCase().includes(searchTermLower))
                }
            } else {
                return [];
            }
        }
    },
    watch: {
        counts: {
            handler(value) { if (value) this.$emit('setCounts', value); },
            immediate: true
        }
    },
    methods: {
        isPinned(item) { return item.pinPosition != null; },
        togglePin,
        setColumnWidths,
        refreshShownItems,
        newStateModel,
        getUpdatedSelectedColumns,
        getStore(itemType) { return this[`${itemType}Store`]; },
        states(item) { return this.shownItemsById.get(item.id).states; },
        showItems(id, prop) {
            let states = this.shownItemsById.get(id).states;
            let value = !states[prop.toLowerCase()];
            for (let _prop in states) { states[_prop] = false; }
            states[prop.toLowerCase()] = value;
        },
        itemPosition(item, parent) {
            return item.positions
                .find(x => x.parentType == parent.itemType && x.parentID == (parent.id || null)).position;
        },
        repositionItem,
        repositionPinnedItem,
        deleteItem,
    }
}

function setColumnWidths(columns) {
   let containerWidth = this.width;
   let minTableWidth = columns.map(x => x.minWidth).reduce((prev, curr) => prev + curr);

   if (containerWidth <= minTableWidth) {
       columns.forEach(column => {
           column.setWidth = (column.width != null) ? column.width : column.minWidth;
       });        
   } else if (containerWidth > minTableWidth) {
       /* Set widths of columns with a specified width */
       let colsWithWidth = columns.filter(x => x.width != null);
       colsWithWidth.forEach(x => x.setWidth = x.width);

       let knownWidth = colsWithWidth.map(x => x.width).reduce((prev, curr) => prev + curr);
       let remainingWidth = containerWidth - knownWidth;
       
       /* Set widths of columns without a specified width */
       let colsNoWidth = columns.filter(x => x.width == null);
       let dynamicWidth = remainingWidth / colsNoWidth.length;
       colsNoWidth.forEach(x => x.setWidth = dynamicWidth);
   }

   this.tableWidth = columns.map(x => x.setWidth).reduce((prev, curr) => prev + curr);
}

function refreshShownItems(items) {
   if (!this.showItems) {
       let shownItems = items.map(item => this.newStateModel(item))
       this.shownItems = sortDesc(shownItems, 'id'); 
   } else {
       let _this = this;
       items.forEach(item => {
           let shownItem = _this.shownItems.find(x => x.id == item.id);
           if (!shownItem) {
               _this.shownItems.push(this.newStateModel(item));
           }
       })
   }
}

function newStateModel(item) {
   let data = {
       id: item.id,
       states: {
           parents: false,
           children: false,
           metrics: false,
           routines: false,
           goals: false,
           todos: false,
           text: false
       }
   };
   delete data[`${this.itemType}s`];
   return data;
}

function getUpdatedSelectedColumns(selectedColumns, itemType) {
   let columns = [...selectedColumns];
   let index = columns.findIndex(x => x.toLowerCase() == `${itemType.toLowerCase()}s`);
   if (index >= 0) {
       columns[index] = `${capitalize(this.itemType)}s`;
   }
   return columns;
}

function repositionItem(item, sibling, isBefore) {
    if (!this.parentItem) {
        this.repositionPinnedItem(item, sibling, isBefore);
        return;
    }

    var position = this.itemPosition(sibling, this.parentItem);
    var newPosition = (isBefore) ? position : position + 1;

    if (this.parentItem) {
        let store = this.getStore(this.parentItem.itemType);
        store.repositionItem(this.parentItem.itemType, this.property, this.parentItem.id, item.id, newPosition);
    }
}

/* Top-level table: dropping onto a pinned row moves the dragged item to that spot in the pinned
   order (pinning it if it wasn't). Drops onto unpinned rows do nothing; they follow Sort By */
function repositionPinnedItem(item, sibling, isBefore) {
    if (!this.isPinned(sibling) || item.id == sibling.id) return;

    let pinnedIDs = this.allPinnedIDs.filter(id => id != item.id);
    let index = pinnedIDs.indexOf(sibling.id) + ((isBefore) ? 0 : 1);
    pinnedIDs.splice(index, 0, item.id);
    this.universalStore.setPinnedItems(this.itemType, pinnedIDs);
}

function togglePin(item) {
    let pinnedIDs = [...this.allPinnedIDs];
    if (this.isPinned(item)) {
        pinnedIDs = pinnedIDs.filter(id => id != item.id);
    } else {
        pinnedIDs.push(item.id);
    }
    this.universalStore.setPinnedItems(this.itemType, pinnedIDs);
}

function deleteItem(id) {
    if (this.itemType == "todo") {
        this.todoStore.deleteTodo(id);
    }
}
</script>

<style scoped>
   table {
       padding-left: 10px;
   }

   .table-borderless tr {
       border-bottom: 1px solid transparent; 
       border-top: 1px solid transparent; 
       /* border-bottom: none !important;  */
       vertical-align: middle;
       -webkit-box-sizing: border-box; /* Safari/Chrome, other WebKit */
       -moz-box-sizing: border-box;    /* Firefox, other Gecko */
       box-sizing: border-box;         /* Opera/IE 8+ */
   }

   .table-borderless tr.child-row {
       border: none;
   }

   .table {
       /* viewheight - navbar - tabstrip + toolbar */
       max-height: calc(100vh - 64px - 42px - 44px);
       overflow-y: scroll;
   }

   .table th {
       background-color: white;
       /* background-color: #F5F5F5; */
       color: #565656;
       font-weight: 300;
       /* font-size: 12px; */
       table-layout: fixed;
   }

   /* .table th:nth-child(1) {
       min-width: 40px;
   } */

   /* .table.child thead {
       display: none;
   } */

   .table.child {
       margin-top: -29px;
   }

   .table tbody tr.group-row td {
       padding: 8px 5px 4px;
       line-height: 16px;
       font-size: 11px;
   }

   .group-label {
       font-weight: 600;
       letter-spacing: .02em;
       text-transform: uppercase;
       color: #6C757D;
       margin-right: 8px;
   }

   .group-count {
       color: #ADB5BD;
       margin-right: 4px;
   }

</style>

<style>
   .item.table td, .item.table th {
       max-width: 150px;
       overflow: hidden;
       text-overflow: ellipsis;
       white-space: nowrap;
       padding: 0 5px;
       font-size: 14px;
       border: none;
   }

   .item.table td {
       font-weight: 400;
       line-height: 29px;
   }

   /* .item.table td.column-expanded {
       padding-left: 30px;
   } */

   .item.table .child-row > td {
       padding: 0px;
   }
</style>