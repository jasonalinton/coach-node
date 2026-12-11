<template>
    <div ref="tableContainer">
        <div v-if="selectedColumns" class="w-100">
            <ItemTableByNone v-if="sortBy == 'None'"
                             :itemType="itemType"
                             :searchTerm="searchTerm"
                             :property="property"
                             :selectedColumns="selectedColumns"
                             @setCounts="$emit('setCounts', $event)"
                             @openItemForm="$emit('openItemForm', $event)"/>
        </div>
    </div>
</template>

<script>
import ItemTableByNone from './sort-by/ItemTableByNone.vue'

export default {
    components: { ItemTableByNone },
    name: 'ItemTable',
    props: {
        itemType: String,
        property: String,
        selectedColumns: Array,
        sortBy: {
          type: String,
          default: "None"
        },
        searchTerm: {
          type: String,
          default: ""
        },
        level: {
          type: Number,
          default: 0
        },
        parentItem: Object,
        isParent: Boolean, // Is item a parent of parent row
        isChild: Boolean // Is item a child of parent row
    },
    provide() {
        return {
            level: this.level,
            levelPadding: this.levelPadding,
            parentItem: this.parentItem,
            isParent: this.isParent,
            isChild: this.isChild
        }
    },
    data: function() {
        return {
            levelPadding: 18, // amount of left-padding added to of each child row
        }
    }
}
</script>