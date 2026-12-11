<template>
    <tr :key="item.id"
        ref="tr"
        draggable="true" @dragenter.prevent
        :class="position"
        @dragstart="onDragStart($event)" @dragend="onDragEnd($event)"
        @drop="onDrop($event)" @dragover="onDragOver($event)" @dragleave="onDragLeave($event)">
        <template v-for="column in columns">
            <TextItemTableCell v-if="column.type == 'Text'" :key="column.position"
                               :column="column"
                               :property="item"
                               :isExpanded="states.text"
                               @showItems="showItems"
                               @openItemForm="$emit('openItemForm', $event)" />
            <ArrayLengthItemTableCell v-if="column.type == 'ArrayLength'" :key="column.position"
                                      :column="column"
                                      :property="property(column)" />
            <!-- ID cell: swaps to the pin button (and drag grip, when pinned) while the row is hovered -->
            <td v-if="column.type == 'Number' && column.text == 'ID' && canPin" :key="`id-${column.position}`" class="id-cell">
                <span class="id-text">{{ item.id }}</span>
                <span class="pin-controls">
                    <svg v-if="isPinned" class="pin-grip" width="8" height="14" viewBox="0 0 8 14">
                        <g fill="#ADB5BD">
                            <circle cx="2" cy="3" r="1.2"/><circle cx="6" cy="3" r="1.2"/>
                            <circle cx="2" cy="7" r="1.2"/><circle cx="6" cy="7" r="1.2"/>
                            <circle cx="2" cy="11" r="1.2"/><circle cx="6" cy="11" r="1.2"/>
                        </g>
                    </svg>
                    <button class="pin-btn" :class="{ pinned: isPinned }" type="button"
                            :title="isPinned ? 'Unpin' : 'Pin'"
                            @click.prevent.stop="$emit('togglePin')">
                        <svg width="14" height="14" viewBox="0 0 14 14">
                            <path d="M5 1.5h4l-.6 3.6 2.4 2.2v1H3.2v-1l2.4-2.2z" :fill="isPinned ? '#0D6EFD' : 'none'"
                                  :stroke="isPinned ? '#0D6EFD' : '#6C757D'" stroke-width="1.2" stroke-linejoin="round"/>
                            <path d="M7 8.3v4.2" :stroke="isPinned ? '#0D6EFD' : '#6C757D'" stroke-width="1.3" stroke-linecap="round"/>
                        </svg>
                    </button>
                </span>
            </td>
            <NumberItemTableCell v-else-if="column.type == 'Number'" :key="column.position"
                                 :column="column"
                                 :property="property(column)"
                                 :showZero="(column.text == 'Order') ? false : true" />
            <StringItemTableCell v-if="column.type == 'String'" :key="column.position"
                                 :column="column"
                                 :property="property(column)"/>
            <ObjectArrayItemTableCell v-if="column.type == 'ObjectArray'" :key="column.position"
                                      :column="(column != undefined) ? column : { iconName: null }"
                                      :property="property(column)"
                                      :isExpanded="states[column.text.toLowerCase()]"
                                      @showItems="showItems"/>

        </template>
        <td>
            <div class="d-flex justufy-content-center">
                <button class="delete-btn btn btn-secondary btn-sm float-end" type="button" @click.prevent.stop="$emit('deleteItem')">
                    <i class="far fa-trash-alt"></i>
                </button>
            </div>
        </td>
    </tr>
</template>

<script>
import ArrayLengthItemTableCell from './table_cell/ArrayLengthItemTableCell.vue'
import NumberItemTableCell from './table_cell/NumberItemTableCell.vue'
import TextItemTableCell from './table_cell/TextItemTableCell.vue'
import StringItemTableCell from './table_cell/StringItemTableCell.vue'
import ObjectArrayItemTableCell from './table_cell/ObjectArrayItemTableCell.vue'
import { toCamelCase } from '../../../../utility';
import { useItemTableStore } from '@/store/itemTableStore'

export default {
    name: "ItemTableRow",
    components: { 
        ArrayLengthItemTableCell, 
        NumberItemTableCell, 
        TextItemTableCell, 
        StringItemTableCell, 
        ObjectArrayItemTableCell
    },
    props: {
        item: Object,
        parent: Object,
        columns: Array,
        states: Object,
        canPin: Boolean, // top-level rows can be pinned
        isPinned: Boolean
    },
    inject: [ 'draggedItem' ],
    data: function() {
        return {
            itemTableStore: undefined,
            position: ""
        }
    },
    created: function() {
        this.itemTableStore = useItemTableStore();
    },
    methods: {
        toCamelCase,
        getPosition,
        onDragStart,
        onDragOver,
        onDrop,
        onDragLeave,
        onDragEnd,
        hasSameParent,
        property(column) {
            if (column.text == 'ID') {
                return this.item.id;
            } else if (column.text == "Time") {
                return this.item.timePairs;
            } else if (column.text == "Order") {
                if (this.parent) {
                    return this.item.positions
                        .find(x => x.parentType == this.parent.itemType && x.parentID == this.parent.id).position;
                }
            } else if (column.text == "Repeat") {
                if (this.item.repeats) {
                    return this.item.repeats;
                } else {
                    return [];
                }
            } 
            else {
                return this.item[column.text.toLowerCase()];
            }
        },
        showItems(prop) {
            this.$emit('showItems', this.item.id, prop);
        },
    },
}

function onDragStart(ev) {
    console.log("Drag Started");
    ev.target.classList.add("drag");
    ev.dataTransfer.dropEffect = 'move';
    ev.dataTransfer.effectAllowed = 'move';

    this.itemTableStore.setDraggedProps(this.item, this.parent);

    // ev.setDragImage(canvas, 25, 25);
}

function onDragOver(ev) {
    ev.preventDefault();
    this.position = "";

    // var item = ev.currentTarget.__vue__.item;

    if (!ev.currentTarget.classList.contains("drag")) {
        ev.preventDefault();

        if (this.hasSameParent()) {
            var rect = this.$refs.tr.getBoundingClientRect();
            var offset = ev.clientY - rect.y;
            var percent = offset / rect.height;

            if ((percent < .50)) {
                this.position = "before";
            } else {
                this.position = "after";
            }
        }
    }
}

function getPosition(ev) {
    var rect = this.$refs.tr.getBoundingClientRect();
    var offset = ev.clientY - rect.y;
    var percent = offset / rect.height;
    
    if (percent < .50) {
        ev.currentTarget.classList.add("before");
    } else {
        ev.currentTarget.classList.add("after");
    }
}

function onDrop(ev) {
    ev.preventDefault();

    var dragged = this.itemTableStore.getDragged
    
    if (this.hasSameParent()) {
        this.$emit('repositionItem', dragged.item, this.item, (this.position == "before") ? true : false);
    }
    
    this.position = "";
}

function onDragLeave() {
    this.position = "";
}

function onDragEnd(ev) {
    ev.target.classList.remove("drag");
    this.position = "";

    this.itemTableStore.clearDraggedProps();
}

/* Do the dragged item and hoved item have the same parent? */
function hasSameParent() {
    var dragged = this.itemTableStore.getDragged;
    if ((this.parent == undefined && dragged.parent == undefined) ||
        ((this.parent && dragged.parent) && 
            this.parent.itemType == dragged.parent.itemType && this.parent.id == dragged.parent.id)) {
                return true;
    } else {
        return false;
    }
}
</script>

<style scoped>
.before {
    border-top: 2px solid #0D6EFD !important;
}

.after {
    border-bottom: 2px solid #0D6EFD !important;
}

/* Row hover. Colors the cells, not the tr: Bootstrap 5.3 gives every .table cell a white background */
tr:hover > td {
    background-color: #F5F5F5;
}

/* Delete only shows on the hovered row */
tr:not(:hover) .delete-btn {
    visibility: hidden;
}

/* ID cell / pin */
.pin-controls {
    display: none;
    align-items: center;
    gap: 4px;
    height: 29px;
}

tr:hover > .id-cell .id-text {
    display: none;
}

tr:hover > .id-cell .pin-controls {
    display: inline-flex;
}

.pin-grip {
    cursor: grab;
}

.pin-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background-color: #E9ECEF;
}

.pin-btn.pinned {
    background-color: #DEECF9;
}

.pin-btn:hover {
    background-color: #DEE2E6;
}

.pin-btn.pinned:hover {
    background-color: #CFE2F7;
}
</style>