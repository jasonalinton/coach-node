<template>
    <div class="types-manager">
        <div class="types-view">
            <!-- Header -->
            <div class="types-header d-flex flex-row align-items-center">
                <div>
                    <h1 class="title">Types</h1>
                    <div class="subtitle">Groups and options used across the planner</div>
                </div>
                <div class="flex-grow-1"></div>
                <input class="textbox search" type="search" v-model="search" placeholder="Search types"
                       @keydown.esc="search = ''">
            </div>

            <div class="types-body d-flex flex-row">
                <!-- Top-level groups -->
                <nav class="group-list">
                    <div class="section-label">GROUPS</div>
                    <button v-for="group in groups" :key="group.id" type="button" class="group-item"
                            :class="{ selected: group.id == topGroupID }" @click="selectType(group.id)">
                        <span class="text-truncate">{{ group.text }}</span>
                        <span class="count">{{ childCount(group.id) }}</span>
                    </button>
                    <button type="button" class="add-btn" @click="startCreate(TYPE.ROOT)">
                        <img src="/icon/button/add.png" width="10" height="10"/>Add group
                    </button>
                </nav>

                <section class="type-list">
                    <!-- Search results, across every group -->
                    <template v-if="search.trim()">
                        <div class="section-label">{{ searchResults.length }} {{ searchResults.length == 1 ? 'match' : 'matches' }}</div>
                        <button v-for="result in searchResults" :key="result.id" type="button" class="search-result"
                                @click="openSearchResult(result)">
                            <span>{{ result.text }}</span>
                            <span class="muted path">{{ result.path }}</span>
                            <span class="flex-grow-1"></span>
                            <span class="id">{{ result.id }}</span>
                        </button>
                    </template>

                    <div v-else-if="!typesLoaded" class="muted">Loading types…</div>

                    <template v-else>
                        <!-- New top-level group -->
                        <template v-if="creating && creating.parentID == TYPE.ROOT">
                            <div class="group-title">New group</div>
                            <TypeForm :type="creating" :parentOptions="parentOptions()" :isSaving="isSaving"
                                      @save="save" @cancel="creating = null" />
                        </template>

                        <template v-if="selected">
                            <!-- Ancestors of the selected type -->
                            <div v-if="path.length > 1" class="breadcrumb-row">
                                <template v-for="(ancestor, index) in path.slice(0, -1)" :key="ancestor.id">
                                    <button type="button" class="crumb" @click="selectType(ancestor.id)">{{ ancestor.text }}</button>
                                    <span class="muted"> › </span>
                                </template>
                            </div>

                            <!-- Selected type: its own details, or the form editing them -->
                            <TypeForm v-if="editingID == selected.id" :type="selected" :parentOptions="parentOptions(selected.id)"
                                      :isSaving="isSaving" @save="save" @cancel="editingID = null" />
                            <template v-else>
                                <div class="group-header d-flex flex-row align-items-center">
                                    <span class="group-title">{{ selected.text }}</span>
                                    <span class="meta">id {{ selected.id }} · {{ children.length }} {{ children.length == 1 ? 'type' : 'types' }}</span>
                                    <span class="flex-grow-1"></span>
                                    <button type="button" class="link-btn" @click="startEdit(selected.id)">
                                        <img src="/icon/edit-button.png" width="12" height="12"/>Edit group
                                    </button>
                                </div>
                                <div v-if="selected.description || selected.altText" class="group-description">
                                    <span v-if="selected.altText" class="alt-pill">{{ selected.altText }}</span>
                                    {{ selected.description }}
                                </div>
                            </template>

                            <!-- Children -->
                            <div class="column-header d-flex flex-row">
                                <span>NAME · alt text</span>
                                <span class="flex-grow-1"></span>
                                <span>ID</span>
                            </div>
                            <template v-for="child in children" :key="child.id">
                                <TypeForm v-if="editingID == child.id" :type="child" :parentOptions="parentOptions(child.id)"
                                          :isSaving="isSaving" @save="save" @cancel="editingID = null" />
                                <div v-else class="type-row" draggable="true"
                                     :class="dropClass(child.id)"
                                     @click="startEdit(child.id)"
                                     @dragstart="dragStart($event, child.id)" @dragover="dragOver($event, child.id)"
                                     @drop="drop($event, child.id)" @dragend="drag = null">
                                    <span class="grip" title="Drag to reorder">⠿</span>
                                    <span class="text-truncate">{{ child.text }}</span>
                                    <span v-if="child.altText" class="muted alt">{{ child.altText }}</span>
                                    <span class="flex-grow-1"></span>
                                    <button v-if="childCount(child.id)" type="button" class="drill-btn"
                                            :title="`Open ${child.text}`" @click.stop="selectType(child.id)">
                                        {{ childCount(child.id) }} ›
                                    </button>
                                    <span class="id">{{ child.id }}</span>
                                    <button type="button" class="edit-btn" title="Edit" @click.stop="startEdit(child.id)">
                                        <img src="/icon/edit-button.png" width="14" height="14"/>
                                    </button>
                                </div>
                            </template>
                            <div v-if="!children.length && !(creating && creating.parentID == selected.id)" class="muted empty">
                                Nothing in {{ selected.text }} yet.
                            </div>

                            <TypeForm v-if="creating && creating.parentID == selected.id" :type="creating"
                                      :parentOptions="parentOptions()" :isSaving="isSaving"
                                      @save="save" @cancel="creating = null" />
                            <button v-else type="button" class="add-btn add-type" @click="startCreate(selected.id)">
                                <img src="/icon/button/add.png" width="10" height="10"/>Add type
                            </button>
                        </template>
                    </template>
                </section>
            </div>
        </div>
    </div>
</template>

<script>
import { useUniversalStore } from '@/store/universalStore'
import { TYPE } from '../../model/constants';
import TypeForm from './TypeForm.vue';

const SELECTED_KEY = 'types-selected-id';

/** Creates, edits and reorders rows of the Type table. Types are a tree: top-level groups
 *  (children of TYPE.ROOT) on the left, the selected type's children on the right */
export default {
    name: 'TypesManager',
    components: { TypeForm },
    data: function() {
        return {
            TYPE,
            universalStore: useUniversalStore(),
            selectedID: Number(localStorage.getItem(SELECTED_KEY)) || undefined,
            editingID: null,
            creating: null,    // { id: 0, parentID } while a new type's form is open
            isSaving: false,
            search: '',
            drag: null         // { id, overID, after } while a row is dragged
        }
    },
    computed: {
        typesLoaded() {
            return this.universalStore.typesLoaded;
        },
        /* parentID -> children, in position order (types without a position last, by ID) */
        childrenByParent() {
            let map = {};
            this.universalStore.types.forEach(type => {
                (map[type.parentID] = map[type.parentID] || []).push(type);
            });
            Object.values(map).forEach(list => list.sort(comparePosition));
            return map;
        },
        typesByID() {
            let map = {};
            this.universalStore.types.forEach(type => map[type.id] = type);
            return map;
        },
        groups() {
            return this.childrenByParent[TYPE.ROOT] || [];
        },
        selected() {
            return this.typesByID[this.selectedID] || this.groups[0];
        },
        /* The selected type and its ancestors, top-level group first */
        path() {
            return this.pathTo(this.selected);
        },
        topGroupID() {
            return this.path.length ? this.path[0].id : undefined;
        },
        children() {
            return this.selected ? (this.childrenByParent[this.selected.id] || []) : [];
        },
        searchResults() {
            let query = this.search.trim().toLowerCase();
            if (!query) return [];
            return this.universalStore.types
                .filter(type => (type.text || '').toLowerCase().includes(query) || (type.altText || '').toLowerCase().includes(query))
                .slice(0, 100)
                .map(type => ({
                    ...type,
                    path: this.pathTo(this.typesByID[type.parentID]).map(x => x.text).join(' › ')
                }));
        }
    },
    methods: {
        childCount(id) {
            return (this.childrenByParent[id] || []).length;
        },
        pathTo(type) {
            let path = [];
            while (type && path.length < 50) {
                path.unshift(type);
                type = this.typesByID[type.parentID];
            }
            return path;
        },
        selectType(id) {
            this.selectedID = id;
            this.editingID = null;
            this.creating = null;
            localStorage.setItem(SELECTED_KEY, id);
        },
        openSearchResult(result) {
            this.search = '';
            this.selectType(this.childCount(result.id) ? result.id : result.parentID);
        },
        startEdit(id) {
            this.creating = null;
            this.editingID = id;
        },
        startCreate(parentID) {
            this.editingID = null;
            this.creating = { id: 0, parentID, text: '', altText: '', description: '' };
        },
        /* Every type as an indented tree, for the parent select. excludeID and its descendants are left out,
         * since a type can't move inside itself */
        parentOptions(excludeID) {
            let options = [{ id: TYPE.ROOT, label: 'None (top-level group)' }];
            let addChildren = (parentID, depth) => {
                (this.childrenByParent[parentID] || []).forEach(type => {
                    if (type.id == excludeID) return;
                    options.push({ id: type.id, label: `${'\u2003'.repeat(depth)}${type.text}` });
                    addChildren(type.id, depth + 1);
                });
            };
            addChildren(TYPE.ROOT, 0);
            return options;
        },
        async save(draft) {
            let isNewGroup = !draft.id && draft.parentID == TYPE.ROOT;
            this.isSaving = true;
            let saved = await this.universalStore.saveType(draft);
            this.isSaving = false;
            if (!saved) return;
            this.editingID = null;
            this.creating = null;
            if (isNewGroup) this.selectType(saved.id);
        },
        /* Drag to reorder */
        dragStart(e, id) {
            this.editingID = null;
            this.creating = null;
            this.drag = { id, overID: null, after: false };
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', String(id));
        },
        dragOver(e, id) {
            if (!this.drag) return;
            e.preventDefault();
            let rect = e.currentTarget.getBoundingClientRect();
            this.drag.overID = id;
            this.drag.after = e.clientY > rect.top + rect.height / 2;
        },
        dropClass(id) {
            if (!this.drag) return {};
            return {
                dragging: this.drag.id == id,
                'drop-before': this.drag.overID == id && !this.drag.after && this.drag.id != id,
                'drop-after': this.drag.overID == id && this.drag.after && this.drag.id != id
            };
        },
        drop(e, id) {
            e.preventDefault();
            let drag = this.drag;
            this.drag = null;
            if (!drag || drag.id == id) return;
            let ids = this.children.map(x => x.id).filter(x => x != drag.id);
            let index = ids.indexOf(id) + (drag.after ? 1 : 0);
            ids.splice(index, 0, drag.id);
            this.universalStore.setTypePositions(this.selected.id, ids);
        }
    },
    mounted() {
        if (!this.universalStore.typesLoaded) this.universalStore.loadTypes();
    }
}

function comparePosition(a, b) {
    let positionA = a.position ?? Number.MAX_SAFE_INTEGER;
    let positionB = b.position ?? Number.MAX_SAFE_INTEGER;
    return (positionA - positionB) || (a.id - b.id);
}
</script>

<style scoped>
.types-manager {
    padding: 16px 24px 32px;
    text-align: left;
}

.types-view {
    max-width: 960px;
    margin: 0 auto;
    background-color: white;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, .08);
    overflow: hidden;
}

.types-header {
    padding: 16px 24px;
    border-bottom: 1px solid rgba(0, 0, 0, .08);
}

.title {
    font-size: 20px;
    font-weight: 600;
    margin: 0;
}

.subtitle, .muted {
    font-size: 12px;
    color: var(--gray-text);
}

.search {
    width: 220px;
    border-color: rgba(0, 0, 0, .15) !important;
}

.group-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    width: 220px;
    flex-shrink: 0;
    padding: 12px;
    border-right: 1px solid rgba(0, 0, 0, .08);
}

.section-label {
    font-size: 11px;
    font-weight: 600;
    color: var(--gray-text);
    padding: 0 0 4px;
}

.group-item {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border: none;
    border-radius: 4px;
    background: transparent;
    font-size: 14px;
    text-align: left;
    color: #212529;
}

.group-item:hover {
    background-color: var(--hover-gray);
}

.group-item.selected {
    background-color: #DEECF9;
    color: var(--form-header-hover);
    font-weight: 500;
}

.count, .id, .meta {
    font-size: 12px;
    color: #9AA0A6;
}

.type-list {
    flex-grow: 1;
    min-width: 0;
    padding: 16px 24px 24px;
}

.breadcrumb-row {
    font-size: 12px;
    margin-bottom: 2px;
}

.crumb, .link-btn, .drill-btn, .edit-btn {
    border: none;
    background: transparent;
    padding: 0;
}

.crumb {
    color: var(--form-header-hover);
}

.crumb:hover {
    text-decoration: underline;
}

.group-header {
    gap: 8px;
}

.group-title {
    font-size: 16px;
    font-weight: 600;
}

.link-btn {
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border-radius: 4px;
    font-size: 12px;
    color: var(--gray-text);
}

.link-btn:hover, .edit-btn:hover, .drill-btn:hover {
    background-color: #E8E8E8;
}

.group-description {
    font-size: 13px;
    color: var(--gray-text);
}

.alt-pill {
    font-size: 11px;
    padding: 1px 6px;
    margin-right: 4px;
    border-radius: 4px;
    background-color: var(--pill-default);
}

.column-header {
    padding: 16px 44px 6px 28px;
    font-size: 11px;
    font-weight: 600;
    color: var(--gray-text);
    border-bottom: 1px solid rgba(0, 0, 0, .08);
}

.type-row, .search-result {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 8px 0 4px;
    border-bottom: 1px solid rgba(0, 0, 0, .06);
    font-size: 14px;
    cursor: pointer;
}

.search-result {
    width: 100%;
    border-top: none;
    border-left: none;
    border-right: none;
    background: transparent;
    text-align: left;
    padding-left: 8px;
}

.type-row:hover, .search-result:hover {
    background-color: var(--hover-gray);
    border-radius: 4px;
}

.grip {
    width: 16px;
    color: #9AA0A6;
    cursor: grab;
    visibility: hidden;
}

.edit-btn {
    display: flex;
    padding: 5px;
    border-radius: 4px;
    visibility: hidden;
}

.type-row:hover .grip, .type-row:hover .edit-btn {
    visibility: visible;
}

.drill-btn {
    font-size: 12px;
    padding: 2px 6px;
    border-radius: 4px;
    color: var(--form-header-hover);
    background-color: var(--pill-default);
}

.type-row.dragging {
    opacity: .4;
}

.type-row.drop-before {
    box-shadow: inset 0 2px 0 var(--pill-border-hover);
}

.type-row.drop-after {
    box-shadow: inset 0 -2px 0 var(--pill-border-hover);
}

.empty {
    padding: 12px 8px;
}

.add-type {
    margin-top: 6px;
    width: auto;
}

.add-btn {
    text-align: left;
    color: #212529;
}
</style>
