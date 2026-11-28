<template>
    <div :id="`goal-form-modal-${id}`" class="modal-dialog modal-xl modal-fullscreen-md-down modal-dialog modal-dialog-centered modal-dialog-scrollable">
        <div class="modal-content">
        <div class="modal-header">
            <span class="me-2">Goal {{ (goal) ? goal.id : "" }}</span>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body" :class="{ 'kanban-body': isKanbanShown }">
            <div v-if="!mapper.isShown && !isKanbanShown" class="container-fluid">
                <div class="label row gx-0">
                    <div class="col">
                        <input id="text" class="textbox" type="text" placeholder="Title"
                               v-model.lazy.trim="text.value" 
                               v-on:keyup.enter="save()"
                               spellcheck="true"/>
                    </div>
                    <!-- <div class="col-sm-12 col-lg-5 col-xl-4 d-none d-lg-block">
                        <TimeframeControl v-if="timeframes.value" 
                                          :selectedTimeframes="timeframes.value"
                                          @toggleTimeframe="toggleTimeframe($event)"/>
                    </div> -->
                </div>
                <div class="body row gx-0">
                        <div class="blurb d-flex flex-column col-12 col-sm-12 col-md-4 col-lg-6 mt-2 gap-2">
                            <!-- Description -->
                            <div class="description d-flex flex-column">
                                <div class="header d-flex flex-column">
                                    <div class="d-flex flex-row justify-content-between">
                                        <span class="form-head text-start">Description</span>
                                        <img class="caret mt-auto mb-auto me-2" src="/icon/caret-right.png" width="5" height="8"/>
                                    </div>
                                    <hr/>
                                </div>
                                <textarea class="textarea" 
                                          v-model.lazy.trim="description.value"
                                          placeholder="Click to add Description"
                                          spellcheck="true"></textarea>
                            </div>
                            <!-- Photos & Videos -->
                            <MediaGallery v-if="id" class="mt-2" itemType="goal" :itemId="id" header="Photos & Videos" />
                            <DescendantMedia class="mt-2" header="Media From Descendants" :descendants="descendantRefs" />
                            <!-- Reasons -->
                            <BlurbFormControl header="Reasons" placeholder="Click to add Reason" :blurbs="reasons"
                                              @addBlurb="addReason($event)" @saveBlurb="updateBlurb($event)" />
                            <!-- Blurbs -->
                            <BlurbNotes header="Blurbs" :blurbs="blurbs_NotReasons" :exclude="ownBlurbLink"
                                        @addBlurb="addBlurb($event)" @saveBlurb="updateBlurb($event)" />
                            <DescendantBlurbs class="mt-2" header="Blurbs From Descendants" :descendants="descendantRefs" />
                        </div>
                        <div class="items col-12 col-sm-6 col-md-4 col-lg-3 mt-2 form-column">
                            <!-- Parents -->
                            <FormItemList itemType="goal" :itemIDs="parentIDs" :isParent="true"
                                          parentType="goal" :parentID="id" :repeatIDs="repeatIDs"
                                          @addItemClicked="addItemClicked" @addItem="addItem"/>
                            <!-- Children -->
                            <FormItemList itemType="goal" :itemIDs="childIDs" :isChild="true"
                                          parentType="goal" :parentID="id" :repeatIDs="repeatIDs"
                                          @addItemClicked="addItemClicked" @addItem="addItem"/>
                            <!-- Todos -->
                            <FormItemList itemType="todo" :itemIDs="todoIDs"
                                          parentType="goal" :parentID="id" :repeatIDs="repeatIDs"
                                          @addItemClicked="addItemClicked" @addItem="addItem"/>
                        </div>
                        <div class="time col-12 col-sm-6 col-md-4 col-lg-3 mt-2 d-flex flex-column">
                            <!-- Repetition -->
                            <div class="d-flex flex-column">
                                <div class="header d-flex flex-column"
                                    @click="isRepetitionShown = !isRepetitionShown">
                                    <div class="d-flex flex-row justify-content-between">
                                        <span class="form-head text-start">Repetition</span>
                                        <img v-if="!isRepetitionShown" class="caret mt-auto mb-auto me-2" 
                                                src='/icon/caret-right.png' width="5" height="8"/>
                                        <img v-if="isRepetitionShown" class="caret mt-auto mb-auto me-2" 
                                                src='/icon/caret-down.png' width="8" height="5"/>
                                        <!-- <img class="caret mt-auto mb-auto me-2" 
                                            :src="`/icon/caret-${(isVisible) ? 'down' : 'right' }.png`" width="5" height="8"/> -->
                                    </div>
                                    <hr/>
                                </div>
                                <div v-if="isRepetitionShown" class="d-flex flex-column">
                                    <!-- Quick Add Item -->
                                    <div class="d-flex justify-content-between mt-1 mb-1">
                                        <button class="add-btn my-auto" type="button" @click="addRepeatClicked">
                                            <img src="/icon/button/add.png" width="10" height="10"/>Add
                                        </button>
                                    </div>
                                    <div>
                                        <RepeatControl v-for="repeat in repeats.value" :key="repeat.id"
                                                       :repeat="repeat" :itemID="id" itemType="goal" :canEdit="selectedRepeatID == undefined"
                                                       @saveRepeat="saveRepeat" @setSelectedRepeat="setSelectedRepeat" @cancelRepeatEditing="cancelRepeatEditing"/>
                                    </div>
                                </div>
                            </div>
                            <!-- Time Pair -->
                            <div class="d-flex flex-column">
                                <div class="header d-flex flex-column"
                                    @click="isTimeShown = !isTimeShown">
                                    <div class="d-flex flex-row justify-content-between">
                                        <span class="form-head text-start">Time</span>
                                        <img v-if="!isTimeShown" class="caret mt-auto mb-auto me-2" 
                                                src='/icon/caret-right.png' width="5" height="8"/>
                                        <img v-if="isTimeShown" class="caret mt-auto mb-auto me-2" 
                                                src='/icon/caret-down.png' width="8" height="5"/>
                                    </div>
                                    <hr/>
                                </div>
                                <div v-if="isTimeShown" class="d-flex flex-column">
                                    <!-- Quick Add Item -->
                                    <div class="d-flex justify-content-between mt-1 mb-1">
                                        <button class="add-btn my-auto" type="button" @click="addTimeClicked">
                                            <img src="/icon/button/add.png" width="10" height="10"/>Add
                                        </button>
                                    </div>
                                    <div>
                                        <GoalTimePairControl v-for="timePair in timePairs.value" :key="timePair.id"
                                                             :timePair="timePair" :itemID="id" :canEdit="selectedTimePairID == undefined"
                                                             @saveTimePair="saveTimePair" @setSelectedTimePair="setSelectedTimePair" @cancelTimePairEditing="cancelTimePairEditing"/>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
            </div>
            <div v-if="mapper.isShown" class="container">
                <div class="row g-2">
                    <div class="col-12">
                        <ItemMapper v-if="mapper.type == 'parent'"
                                    itemType="goal" :selectedIDs="parentIDs"
                                    @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('parent', x, y)"/>
                        <ItemMapper v-if="mapper.type == 'child'"
                                    itemType="goal" :selectedIDs="childIDs"
                                    @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('child', x, y)"/>
                        <ItemMapper v-if="mapper.type == 'todo'"
                                    itemType="todo" :selectedIDs="todoIDs"
                                    @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('todo', x, y)"/>
                    </div>
                </div>
            </div>
            <div v-if="isKanbanShown" class="container-fluid kanban-container">
                <ItemKanban :idParent="id" :idKanbanType="ITEMTYPES.GOAL" />
            </div>
        </div>
        <div v-if="!mapper.isShown && !isKanbanShown" class="modal-footer">
            <button type="button" class="btn btn-info" @click="showKanban">Kanban</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
            <button type="button" class="btn btn-primary" @click="save()">Save changes</button>
        </div>
        <div v-if="isKanbanShown" class="modal-footer">
            <button type="button" class="btn btn-secondary" @click="isKanbanShown = false">Back</button>
        </div>
        </div>
    </div>
</template>

<script>
// import TimeframeControl from '../component/TimeframeControl.vue';
import RepeatControl from '../component/RepeatControl2.vue';
import GoalTimePairControl from '../component/GoalTimePairControl.vue';
import FormItemList from '../component/FormItemList.vue';
import ItemMapper from '../component/ItemMapper.vue';
import BlurbFormControl from '../component/BlurbFormControl.vue';
import BlurbNotes from '../component/blurbs/BlurbNotes.vue';
import MediaGallery from '../component/media/MediaGallery.vue';
import DescendantBlurbs from '../component/DescendantBlurbs.vue';
import DescendantMedia from '../component/DescendantMedia.vue';
import ItemKanban from '../component/ItemKanban.vue';
import { clone, replaceItem, addOrReplaceItem, sortItems, sortAsc } from '../../../../../utility';
import { getShortDateString } from '../../../../../utility/timeUtility';
import { INHERITANCE, BLURBTYPE, BLURB_MAPPING_TYPE, ITEMTYPES } from '../../../../model/constants'

export default {
    name: "GoalFormModal",
    components: { RepeatControl, GoalTimePairControl, ItemMapper, FormItemList, BlurbFormControl, BlurbNotes, ItemKanban, MediaGallery, DescendantBlurbs, DescendantMedia },
    props: {
      id: Number
    },
    data: function() {
        return {
            store: null,
            plannerStore: null,
            todoStore: null,
            BLURBTYPE: BLURBTYPE,
            ITEMTYPES: ITEMTYPES,
            text: {
                value: undefined,
                oldValue: undefined,
                isUpdated: false
            },
            description: {
                value: undefined,
                oldValue: undefined,
                isUpdated: false
            },
            timeframes: {
                value: undefined,
                original: undefined,
                addedIDs: undefined,
                removedIDs: undefined
            },
            repeats: {
                value: [],
                added: [],
                deletedIDs: []
            },
            timePairs: {
                value: [],
                added: [],
                deletedIDs: []
            },
            children: {
                ids: [],
                value: [],
                newItems: [],
                addedIDs: [],
                removedIDs: []
            },
            reasons: [],
            blurbs: [],
            selectedRepeatID: undefined,
            selectedTimePairID: undefined,
            mapper: {
                isShown: false,
                type: undefined
            },
            isKanbanShown: false,
            isRepetitionShown: true,
            isTimeShown: true
        }
    },
    created: async function() {
        let goalStore = await import(`@/store/goalStore`);
        this.store = goalStore.useGoalStore();

        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();

        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();

        let goal = this.store.getItem(this.id);
        this.setProps(goal);
    },
    computed: {
        // Every blurb here links to this goal, so the Blurbs section doesn't show that link as a chip
        ownBlurbLink() {
            return { mappingType: BLURB_MAPPING_TYPE.GOAL, idEntity: this.id };
        },
        // Reasons have their own section above
        blurbs_NotReasons() {
            return this.blurbs.filter(x => x.idType != BLURBTYPE.REASON);
        },
        goal() {
            if (this.store) {
                let goal = this.store.getItem(this.id);
                this.setProps(goal);
                return goal;
            } else {
                return null;
            }
        },
        parentIDs() {
            if (this.goal) {
                var parents = sortItems(this.goal.parents, "goal", this.id);
                return parents.map(x => x.id);
            } else {
                return [];
            }
        },
        childIDs() {
            if (this.goal) {
                var children = sortItems(this.goal.children, "goal", this.id);
                return children.map(x => x.id);
            } else {
                return [];
            }
        },
        todoIDs() {
            if (this.goal) {
                var todos = sortItems(this.goal.todos, "goal", this.id);
                return todos.map(x => x.id);
            } else {
                return [];
            }
        },
        repeatIDs() {
            if (this.repeats?.value) {
                return this.repeats.value.map(x => x.id);
            } else {
                return [];
            }
        },
        /* Descendant goals/todos/iterations for the "From Descendants" section - goal/todo labels
         * come for free from stores that are already loaded app-wide; iteration labels are resolved
         * inside DescendantContent itself once it lazily fetches those iterations. */
        descendantRefs() {
            if (!this.store || !this.todoStore || !this.id || !this.store.getItem(this.id)) return [];
            let { goalIDs, todoIDs, iterationIDs } = this.store.getDescendantIDs(this.id);
            let refs = [];
            goalIDs.forEach(goalID => {
                let goal = this.store.getItem(goalID);
                if (goal) refs.push({ itemType: 'goal', itemId: goalID, label: goal.text });
            });
            todoIDs.forEach(todoID => {
                let todo = this.todoStore.getItem(todoID);
                if (todo) refs.push({ itemType: 'todo', itemId: todoID, label: todo.text });
            });
            iterationIDs.forEach(iterationID => {
                refs.push({ itemType: 'iteration', itemId: iterationID });
            });
            return refs;
        }
    },
    methods: {
        setProps(goal) {
            this.text.value = goal.text;
            this.text.oldValue = goal.text;
            this.text.isUpdated = false;

            this.description.value = goal.description;
            this.description.oldValue = goal.description;
            this.description.isUpdated = false;

            this.timeframes = {
                value: [],
                original: [],
                addedIDs: [],
                removedIDs: []
            }
            goal.timeframes.forEach(x => {
                this.timeframes.value.push(x);
                this.timeframes.original.push(x);
            })

            this.repeats.value = clone(goal.repeats || []);
            this.repeats.added = [];
            this.repeats.updated = [];
            this.repeats.deletedIDs = [];

            this.timePairs.value = clone(goal.timePairs),
            this.timePairs.added = [];
            this.timePairs.updated = [];
            this.timePairs.deletedIDs = [];

            this.reasons = goal.blurbs.filter(x => x.idType == this.BLURBTYPE.REASON);
            this.blurbs = goal.blurbs;
        },
        setSelectedRepeat(repeatID) {
            this.selectedRepeatID = repeatID;
        },
        setSelectedTimePair(timePairID) {
            this.selectedTimePairID = timePairID;
        },
        toggleTimeframe(event) {
            if (event.isSelected) {
                this.addTimeframe(event);
            } else {
                this.removeTimeframe(event);
            }
        },
        addTimeframe(timeframe) {
            /* Add timeframe to array if not already there */
            let exists = this.timeframes.value.findIndex(x => x.id == timeframe.id);
            if (exists == -1) {
                this.timeframes.value.push(timeframe);

                /* If timeframe wasn't in original array, add ID to added ID's */
                if (this.timeframes.original.findIndex(x => x.id == timeframe.id) == -1) {
                    this.timeframes.addedIDs.push(timeframe.id);
                }

                /* Make sure ID in not marked as removed */
                var index_ID = this.timeframes.removedIDs.findIndex(x => x == timeframe.id);
                if (index_ID > -1)
                    this.timeframes.removedIDs.splice(index_ID, 1);
            }
        },
        removeTimeframe(timeframe) {
            let exists = this.timeframes.value.findIndex(x => x.id == timeframe.id);
            if (exists > -1) {
                this.timeframes.value.splice(exists, 1);
                
                /* If timeframe was in original array, add ID to removed ID's */
                if (this.timeframes.original.findIndex(x => x.id == timeframe.id) > -1) {
                    this.timeframes.removedIDs.push(timeframe.id);
                }
                
                /* Make sure ID in not marked as added */
                var index_ID = this.timeframes.addedIDs.findIndex(x => x == timeframe.id);
                if (index_ID > -1)
                    this.timeframes.addedIDs.splice(index_ID, 1);
            }
        },
        selectItems(itemType, addedIDs, removedIDs) {
            this.store.mapItems(this.id, itemType, addedIDs, removedIDs);

            this.mapper.isShown = false;
            this.mapper.type = undefined;
        },
        saveDescription() {
            if (this.id > 0) {
                if (this.description.value.trim() != "" && this.description.value != this.description.oldValue) {
                    this.store.saveDescription(this.id, this.description.value);
                }
            }
        },
        saveRepeat(repeat) {
            let _repeat = clone(repeat);
            replaceItem(_repeat, this.repeats.value);
            
            let savedRepeat = clone(repeat);
            if (repeat.id > 0) {
                addOrReplaceItem(savedRepeat, this.repeats.updated);
            } else {
                addOrReplaceItem(savedRepeat, this.repeats.added);
            }

            this.selectedRepeatID = undefined;
        },
        saveTimePair(timePair) {
            let _timePair = clone(timePair);
            _timePair.startAt = (_timePair.startAt) ? _timePair.startAt.value : null;
            _timePair.endAt = (_timePair.endAt) ? _timePair.endAt.value : null;
            replaceItem(_timePair, this.timePairs.value);
            
            let savedTimePair = clone(timePair);
            if (timePair.id > 0) {
                addOrReplaceItem(savedTimePair, this.timePairs.updated);
            } else {
                addOrReplaceItem(savedTimePair, this.timePairs.added);
            }

            this.selectedTimePairID = undefined;
        },
        save() {
            let model = {
                id: this.id,
                text: this.text
            };
            this.store.saveGoal(model);
            this.$emit("closeItemModal");
        },
        addItem(itemType, itemText) {
            this.store.createAndMapItem(this.id, itemType, itemText);
        },
        addItemClicked(itemType) {
            this.mapper.isShown = true;
            this.mapper.type = itemType;
        },
        addRepeatClicked() {
            let repeats = sortAsc(this.repeats.value, 'id');
            let newRepeat = this.plannerStore.createRepeat();
            newRepeat.idInheritance = INHERITANCE.SELF;
            newRepeat.idTodoMappingType = null;
            newRepeat.id = (repeats.length > 0 && repeats[0].id < 0) ? repeats[0].id - 1 : -1;
            this.repeats.value.unshift(newRepeat);
        },
        addTimeClicked() {
            let timePairs = sortAsc(this.timePairs.value, 'id');
            let newTimePair = this.plannerStore.createTimePair();
            newTimePair.idInheritance = INHERITANCE.SELF;
            newTimePair.id = (timePairs.length > 0 && timePairs[0].id < 0) ? timePairs[0].id - 1 : -1;
            this.timePairs.value.unshift(newTimePair);
        },
        addReason(blurb) {
            if (this.id > 0) {
                if (blurb.text.trim() != "") {
                    blurb.idType = BLURBTYPE.REASON;
                    return this.store.addBlurb(this.id, blurb);
                }
            }
        },
        addBlurb(blurb) {
            if (this.id > 0) {
                if (blurb.text.trim() != "") {
                    blurb.idType = BLURBTYPE.BLURB;
                    return this.store.addBlurb(this.id, blurb);
                }
            }
        },
        updateBlurb(blurb) {
            if (this.id > 0) {
                if (blurb.text.trim() != "") {
                    blurb.idType = BLURBTYPE.BLURB;
                    return this.store.updateBlurb(blurb);
                }
            }
        },
        cancelMapping() {
            this.mapper.isShown = false;
            this.mapper.type = undefined;
        },
        cancelRepeatEditing(id) {
            if (id < 0) {
                let index = this.repeats.value.findIndex(x => x.id == id);
                this.repeats.value.splice(index, 1)
            }
            this.selectedRepeatID = undefined;
        },
        cancelTimePairEditing(id) {
            if (id < 0) {
                let index = this.timePairs.value.findIndex(x => x.id == id);
                this.timePairs.value.splice(index, 1)
            }
            this.selectedTimePairID = undefined;
        },
        getDateString(datetime) {
            if (datetime) {
                let date = new Date(datetime);
                return getShortDateString(date);
            }
            return "";
        },
        showKanban() {
            this.isKanbanShown = true;
        }
    },
    watch: {
        'text.value'(value) {
            if (value != this.text.oldValue) {
                this.text.isUpdated = true;
            } else {
                this.isUpdated = false;
            }
        },
        'description.value'(value) {
            if (value != this.description.oldValue) {
                this.description.isUpdated = true;
                this.saveDescription();
            } else {
                this.isUpdated = false;
            }
        },
    }
}
</script>

<style scoped>
.modal-header {
    padding: 4px 16px 0 18px;
    border-bottom: none;
    border-left: var(--goal-color) solid 8px;
}

.modal-body {
    padding: 0px;
}

/* Kanban fills the modal at a fixed height so its columns scroll individually instead of the body */
.modal-body.kanban-body {
    height: 100vh;
    overflow: hidden;
    display: flex;
    flex-direction: column;
}

.kanban-container {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
}

.label.row {
    border-left: var(--goal-color) solid 8px;
    padding-left: 8px;
    padding-right: 16px;
}

.body.row {
    padding: 6px 16px;
}

#text {
    height: 52px;
    font-size: 32px;
}

.form-column {
    overflow: auto;
}

.form-head {
    font-size: 20px;
    text-align: start;
    width: 100%;
    display: inline-block;
    font-weight: 500;
}

.caret {
    visibility: hidden;
}

.header {
    cursor: default;
}

.header:hover .form-head {
    color: var(--form-header-hover);
}

.header:hover .caret {
    visibility: visible;
}

hr {
    margin-top: 3px;
    margin-bottom: 3px;
    color: #8A8A8A
}

.btn-close {
    font-size: 12px;
}

.blurb {
    padding-right: 8px;
    overflow: scroll;
}

.description {
    margin-bottom: 8px;
}

.items {
    padding-left: 8px;
    padding-right: 8px
}

.time {
    padding-right: 8px
}
</style>