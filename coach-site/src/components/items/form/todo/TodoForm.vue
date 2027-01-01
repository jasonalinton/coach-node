<template>
    <div v-if="todoClone" :id="`todo-form-${id}`" class="@container todo-form d-flex flex-column h-100">
        <!-- Header -->
        <div class="form-header d-flex flex-row justify-content-between">
            <div class="d-flex">
                <span class="me-2">Todo {{ (todo) ? todo.id : "" }}</span>
                <span class="activity-type" :style="{ 'background-color': activityTypeColor || 'lightskyblue' }">{{ activityType }}</span>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"
                    @click="close"></button>
        </div>
        <div v-if="!fullscreen" class="d-flex flex-column">
            <div class="d-flex flex-column">
                <!-- Text -->
                <div class="text-wrapper">
                    <input id="text" class="textbox" type="text" placeholder="Title"
                        v-model.lazy.trim="todoClone.text" 
                        spellcheck="true"/>
                </div>
                <!-- Toolbar -->
                <div class="toolbar flex flex-col @3xl:flex-row @3xl:items-center gap-2.5 @3xl:gap-6 mt-1">
                    <!-- Metrics -->
                    <div class="metrics flex flex-row items-center gap-1 overflow-scroll">
                        <span v-for="metric in metrics" :key="metric.id"
                                class="app-pill metric" :class="{ 'selected': hasMetric(metric.id)}"
                                @click="toggleMetric(metric.id)">{{ metric.text }}</span>
                    </div>
                    <div class="flex flex-wrap gap-x-4 gap-y-2">
                        <!-- Points -->
                        <div class="input-wrrapper d-flex flex-row">
                            <label :for="`todo-${id}-points`">Points</label>
                            <input type="number" class="form-control form-control-sm" :id="`todo-${id}-points`"
                                    :value="points.value"
                                    @blur="points.value = $event.target.value">
                        </div>
                        <!-- Time Estimate -->
                        <div class="input-wrrapper d-flex flex-row">
                            <label :for="`todo-${id}-time-estimate`">Time Estimate</label>
                            <input type="number" class="form-control form-control-sm" :id="`todo-${id}-time-estimate`"
                                    :value="todoClone.timeEstimate"
                                    @blur="saveTimeEstimate($event.target.value)">
                        </div>
                        <!-- Type -->
                        <div class="input-wrrapper d-flex flex-row">
                            <label :for="`todo-${id}-type`">Type</label>
                            <select :id="`todo-${id}-type`" class="form-select form-select-sm" aria-label="select" v-model="typeID.value"> 
                                <option :value="null">None</option> 
                                <option v-for="todoType in todoTypes" v-bind:key="todoType.id" :value="todoType.id">{{todoType.text}}</option> 
                            </select>
                        </div>
                        <!-- Meduim -->
                        <div class="input-wrrapper d-flex flex-row">
                            <label :for="`todo-${id}-type`">Meduim</label>
                            <select :id="`todo-${id}-type`" class="form-select form-select-sm" aria-label="select" v-model="mediumID.value"> 
                                <option :value="null">None</option> 
                                <option v-for="medium in mediums" v-bind:key="medium.id" :value="medium.id">{{medium.text}}</option>
                            </select>
                        </div>
                        <!-- Event Block Types -->
                        <div v-if="eventBlockType" class="input-wrrapper d-flex flex-row">
                            <label :for="`todo-${id}-event-block-types`">{{ eventBlockType.text }}</label>
                            <TypeMultiSelect :id="`todo-${id}-event-block-types`" :rootID="TYPE.EVENT_BLOCK"
                                             :typesByParent="universalStore.typesByParent" :selectedIDs="mappedTypeIDs"
                                             :disabled="!(id > 0)" disabledTitle="Save the todo first"
                                             @toggle="toggleEventBlockType" />
                        </div>
                    </div>
                </div>
            </div>
            <!-- Tabs -->
            <div class="form-tabs d-flex flex-row" role="tablist">
                <button v-for="tabOption in tabs" :key="tabOption.id" type="button" role="tab"
                        class="form-tab" :class="{ active: tab == tabOption.id }" :aria-selected="tab == tabOption.id"
                        @click="tab = tabOption.id">{{ tabOption.text }}</button>
            </div>
            <TodoPlanning v-if="tab == 'planning'" :todo="todo" :repeats="repeats.value" :timePairs="timePairs.value"
                          @saveRepeat="saveRepeat"/>
            <div v-if="tab == 'blurbs'" class="form-body pt-2">
                <BlurbNotes :blurbs="blurbs" :exclude="ownBlurbLink"
                    @addBlurb="addBlurb($event)" @saveBlurb="updateBlurb($event)" />
            </div>
            <div v-if="tab == 'details'" class="form-body flex flex-col @5xl:flex-row gap-4 @5xl:gap-6 pt-2">
                <div class="flex flex-col gap-2 min-w-0 @5xl:flex-[3]">
                    <!-- Description -->
                    <div class="d-flex flex-column">
                        <div class="header d-flex flex-column">
                            <div class="d-flex flex-row justify-content-between">
                                <span class="text-start">Description</span>
                                <img class="mt-auto mb-auto me-2" src="/icon/caret-right.png" width="5" height="8"/>
                            </div>
                            <hr/>
                        </div>
                        <textarea class="textarea" 
                                    v-model.lazy.trim="description.value"
                                    spellcheck="true"></textarea>
                    </div>
                    <!-- Blurbs -->
                    <BlurbFormControl header="Blurbs" placeholder="Click to add Blurb" :blurbs="blurbs" :showTitle="true"
                        @addBlurb="addBlurb($event)" @saveBlurb="updateBlurb($event)" />
                    <DescendantBlurbs header="Blurbs From Descendants" :descendants="descendantRefs" />
                    <!-- Media -->
                    <MediaGallery v-if="id" itemType="todo" :itemId="id" header="Photos & Videos" />
                    <DescendantMedia header="Media From Descendants" :descendants="descendantRefs" />
                </div>
                <div class="flex flex-col @xl:flex-row gap-4 @xl:gap-6 min-w-0 @5xl:flex-[4]">
                    <!-- Item Mapping -->
                    <div class="form-column flex flex-col gap-4 grow-1 min-w-0">
                        <!-- Parents -->
                        <FormItemList itemType="todo" :itemIDs="parentIDs" :isParent="true"
                                        parentType="todo" :parentID="id" :repeatIDs="repeatIDs"
                                        @addItemClicked="addItemClicked" @addItem="addItem"/>
                        <!-- Children -->
                        <FormItemList itemType="todo" :itemIDs="childIDs" :isChild="true"
                                        parentType="todo" :parentID="id" :repeatIDs="repeatIDs"
                                        @addItemClicked="addItemClicked" @addItem="addItem"/>
                        <!-- Goals -->
                        <FormItemList itemType="goal" :itemIDs="goalIDs" :isChild="false"
                                        parentType="todo" :parentID="id" :repeatIDs="repeatIDs"
                                        @addItemClicked="addItemClicked" @addItem="addItem"/>
                    </div>
                    <div class="flex flex-col gap-4 shrink-0 @xl:w-[260px]">
                        <!-- Repetition -->
                        <div>
                            <div class="header d-flex flex-column">
                                <div class="d-flex flex-row">
                                    <span class="text-start">Repetition</span>
                                    <img class="icon-button ms-1 my-auto" src="/icon/add-button.png" width="14" height="14"
                                         @click="addRepeatClicked"/>
                                </div>
                                <hr/>
                            </div>
                            <div>
                                <RepeatControl v-for="repeat in repeats.value" :key="repeat.id"
                                                :repeat="repeat" :itemID="id" itemType="todo" :canEdit="selectedRepeatID == undefined"
                                                @saveRepeat="saveRepeat" @setSelectedRepeat="setSelectedRepeat" @cancelRepeatEditing="cancelRepeatEditing"
                                                @refreshRepetition="refreshRepetitionForRepeat"
                                                @deleteFutureRepetitions="deleteFutureRepetitionsForRepeat"/>
                            </div>
                        </div>
                        <!-- Time -->
                        <div>
                            <div class="header d-flex flex-column">
                                <div class="d-flex flex-row">
                                    <span class="text-start">Time</span>
                                    <img class="icon-button ms-1 my-auto" src="/icon/add-button.png" width="14" height="14"
                                         @click="addTimeClicked"/>
                                </div>
                                <hr/>
                            </div>
                            <div>
                                <TimePairControl v-for="timePair in timePairs.value" :key="timePair.id"
                                                    :timePair="timePair" :itemID="id" itemType="todo" :canEdit="selectedTimePairID == undefined"
                                                    @saveTimePair="saveTimePair" @setSelectedTimePair="setSelectedTimePair" @cancelTimePairEditing="cancelTimePairEditing"/>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div v-if="fullscreen == 'mapper'" class="container">
            <div class="row g-2">
                <div class="col-12">
                    <ItemMapper v-if="mapper.type == 'parent'" 
                                itemType="todo" :selectedIDs="parentIDs" 
                                @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('parent', x, y)"/>
                    <ItemMapper v-if="mapper.type == 'child'" 
                                itemType="todo" :selectedIDs="childIDs" 
                                @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('child', x, y)"/>
                    <ItemMapper v-if="mapper.type == 'goal'" 
                                itemType="goal" :selectedIDs="goalIDs" 
                                @close="mapper.isShown=false" @cancel="cancelMapping" @select="(x,y) => selectItems('goal', x, y)"/>
                </div>
            </div>
        </div>
        <!-- Footer -->
        <div v-if="!fullscreen" class="form-footer flex gap-2 justify-content-end">
            <CreateTaskButton :selectedDate="selectedDate" :dateString="dateString" @create="createTask"/>
            <button type="button" class="form-btn primary" @click="save">Save</button>
        </div>
    </div>
</template>

<script>
import RepeatControl from '../component/RepeatControl2.vue';
import TimePairControl from '../component/TimePairControl.vue';
import FormItemList from '../component/FormItemList.vue';
import ItemMapper from '../component/ItemMapper.vue'
import BlurbFormControl from '../component/BlurbFormControl.vue';
import BlurbNotes from '../component/blurbs/BlurbNotes.vue';
import MediaGallery from '../component/media/MediaGallery.vue';
import DescendantBlurbs from '../component/DescendantBlurbs.vue';
import DescendantMedia from '../component/DescendantMedia.vue';
import CreateTaskButton from '../component/CreateTaskButton.vue';
import TodoPlanning from './planning/TodoPlanning.vue';
import TypeMultiSelect from '../component/TypeMultiSelect.vue';
import { clone, replaceItem, addOrReplaceItem, sortItems, sortAsc } from '../../../../../utility';
import { metrics, todoActivityTypes } from '../../../../model/types';
import { todoTypeOptions, mediumOptions } from './todoTypeOptions';
import { today, toShortWeekdayString } from '../../../../../utility/timeUtility';
import { BLURBTYPE, BLURB_MAPPING_TYPE, TYPE } from '../../../../model/constants';

export default {
    name: "TodoForm",
    components: { RepeatControl, TimePairControl, ItemMapper, FormItemList, BlurbFormControl, BlurbNotes, MediaGallery, DescendantBlurbs, DescendantMedia, CreateTaskButton, TodoPlanning, TypeMultiSelect },
    props: {
      id: Number
    },
    data: function() {
        return {
            store: null,
            appStore: null,
            plannerStore: null,
            universalStore: null,
            iterationStore: null,
            todoClone: undefined,
            mappedTypeIDs: [], // every type mapped to the todo (Todo_Type); the event block multiselect checks the ones it lists
            TYPE,
            metrics: clone(metrics),
            todoActivityTypes: clone(todoActivityTypes),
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
            points: {
                value: undefined,
                oldValue: undefined,
                isUpdated: false
            },
            typeID: {
                value: undefined,
                oldValue: undefined,
                isUpdated: false
            },
            mediumID: {
                value: undefined,
                oldValue: undefined,
                isUpdated: false
            },
            metricIDs: {
                value: [],
                oldValue: [],
                isUpdated: false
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
            todos: {
                ids: [],
                value: [],
                newItems: [],
                addedIDs: [],
                removedIDs: []
            },
            selectedRepeatID: undefined,
            selectedTimePairID: undefined,
            mapper: {
                isShown: false,
                type: undefined
            },
            fullscreen: undefined,
            tab: 'details',
            tabs: [
                { id: 'details', text: 'Details' },
                { id: 'planning', text: 'Planning' },
                { id: 'blurbs', text: 'Blurbs' }
            ]
        }
    },
    created: async function() {
        let todoStore = await import(`@/store/todoStore`);
        this.store = todoStore.useTodoStore();

        let appStore = await import(`@/store/appStore`);
        this.appStore = appStore.useAppStore();

        let plannerStore = await import(`@/store/plannerStore`);
        this.plannerStore = plannerStore.usePlannerStore();

        let universalStore = await import(`@/store/universalStore`);
        this.universalStore = universalStore.useUniversalStore();

        let iterationStore = await import(`@/store/iterationStore`);
        this.iterationStore = iterationStore.useIterationStore();
    },
    computed: {
        todoTypes() {
            return todoTypeOptions(this.universalStore);
        },
        mediums() {
            return mediumOptions(this.universalStore);
        },
        // The Event Block Type group itself; its descendants are the multiselect's options
        eventBlockType() {
            return this.universalStore?.types.find(type => type.id == TYPE.EVENT_BLOCK);
        },
        selectedDate() {
            return (this.plannerStore) ? this.plannerStore.selectedDate : today();
        },
        componentName() {
            return `todo-form-${this.id}`;
        },
        todoModel() {
            if (this.store) {
                return this.store.getItemModel(this.id);
            } else {
                return undefined;
            }
        },
        dateString() {
            if (+this.selectedDate != +today()) {
                return `(${toShortWeekdayString(this.selectedDate, true)})`;
            }
            return "";
        },
        todo() {
            if (this.store) {
                let todo = this.store.getItem(this.id);
                this.setProps(todo);
                return todo;
            } else {
                return null;
            }
        },
        parentIDs() {
            // Read IDs from the live store todo, not todoClone: the clone is a snapshot that
            // socket updates (runUpdates) never refresh, so new mappings wouldn't show until reload
            let parentIDs = this.todo?.parentIDs;
            if (parentIDs) {
                var parents = this.store.todos.filter(todo => parentIDs.includes(todo.id));
                parents = sortItems(parents, "todo", this.id);
                return parents.map(x => x.id);
            } else {
                return [];
            }
        },
        childIDs() {
            let childIDs = this.todo?.childIDs;
            if (childIDs) {
                var children = this.store.todos.filter(todo => childIDs.includes(todo.id));
                children = sortItems(children, "todo", this.id);
                return children.map(x => x.id);
            } else {
                return [];
            }
        },
        goalIDs() {
            if (this.todo) {
                var goals = sortItems(this.todo.goals, "todo", this.id);
                return goals.map(x => x.id);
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
        activityType() {
            if (this.todo && this.todo.activityTypeID)  {
                let activityType = this.todoActivityTypes.find(x => x.id == this.todo.activityTypeID);
                if (activityType) {
                    return activityType.text;
                }
            }
            return undefined;
        },
        activityTypeColor() {
            if (this.todo && this.todo.activityTypeID)  {
                let activityType = this.todoActivityTypes.find(x => x.id == this.todo.activityTypeID);
                if (activityType) {
                    return activityType.color;
                }
            }
            return undefined;
        },
        textUpdated() {
            if (this.todoClone.text != this.todoModel.data.text) {
                return true;
            }
            return false;
        },
        // Every blurb here links to this todo, so the Blurbs tab doesn't show that link as a chip
        ownBlurbLink() {
            return { mappingType: BLURB_MAPPING_TYPE.TODO, idEntity: this.id };
        },
        blurbs() {
            if (this.universalStore && this.todoClone?.blurbIds) {
                let blurbs = this.universalStore.getBlurbsWithID(this.todoClone.blurbIds);
                return blurbs;
            }
            return [];
        },
        /* Descendant todos/iterations for the "From Descendants" section - todo labels come for
         * free from todoStore (already loaded app-wide); iteration labels are resolved inside
         * DescendantContent itself once it lazily fetches those iterations. Iterations scheduled
         * directly from this todo count as descendant content too, not "own" content. */
        descendantRefs() {
            if (!this.store || !this.iterationStore || !this.id || !this.store.getItem(this.id)) return [];
            let descendantTodoIDs = this.store.getDescendantIDs(this.id);
            let refs = [];
            descendantTodoIDs.forEach(todoID => {
                let todo = this.store.getItem(todoID);
                if (todo) refs.push({ itemType: 'todo', itemId: todoID, label: todo.text });
            });
            [this.id, ...descendantTodoIDs].forEach(todoID => {
                this.iterationStore.getIterationsForTodo(todoID).forEach(iteration => {
                    refs.push({ itemType: 'iteration', itemId: iteration.id });
                });
            });
            return refs;
        }
    },
    methods: {
        setProps(todo) {
            this.text.value = todo.text;
            this.text.oldValue = todo.text;
            this.text.isUpdated = false;

            this.description.value = todo.description;
            this.description.oldValue = todo.description;
            this.description.isUpdated = false;

            this.points.value = todo.points;
            this.points.oldValue = todo.points;
            this.points.isUpdated = false;

            this.typeID.value = todo.typeID;
            this.typeID.oldValue = todo.typeID;
            this.typeID.isUpdated = false;

            this.mediumID.value = todo.mediumID;
            this.mediumID.oldValue = todo.mediumID;
            this.mediumID.isUpdated = false;

            this.mappedTypeIDs = (todo.types || []).map(type => type.id);

            this.metricIDs.value = clone(todo.metricIDs),
            this.metricIDs.oldValue = clone(todo.metricIDs),
            this.metricIDs.isUpdated = false;

            this.repeats.value = clone(todo.repeats),
            this.repeats.added = [];
            this.repeats.updated = [];
            this.repeats.deletedIDs = [];

            this.timePairs.value = clone(todo.timePairs),
            this.timePairs.added = [];
            this.timePairs.updated = [];
            this.timePairs.deletedIDs = [];

        },
        setSelectedRepeat(repeatID) {
            this.selectedRepeatID = repeatID;
        },
        setSelectedTimePair(timePairID) {
            this.selectedTimePairID = timePairID;
        },
        selectItems(itemType, addedIDs, removedIDs) {
            this.store.mapItems(this.id, itemType, addedIDs, removedIDs);

            this.mapper.isShown = false;
            this.mapper.type = undefined;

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
            _timePair.startTime = (_timePair.startTime) ? _timePair.startTime.value : null;
            _timePair.endTime = (_timePair.endTime) ? _timePair.endTime.value : null;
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
                text: this.text,
                timeEstimate: parseInt(this.todoClone.timeEstimate)
            };
            this.store.saveTodo(model);
            this.$emit("closeItemModal");
        },
        saveText() {
            if (this.id > 0) {
                if (this.text.value.trim() != "" && this.text.value != this.text.oldValue) {
                    this.store.saveText(this.id, this.text.value);
                }
            }
        },
        saveDescription() {
            if (this.id > 0) {
                if (this.description.value.trim() != "" && this.description.value != this.description.oldValue) {
                    this.store.saveDescription(this.id, this.description.value);
                }
            }
        },
        savePoints() {
            if (this.id > 0) {
                if (this.points.value.trim() != "" && this.points.value != this.points.oldValue) {
                    this.store.savePoints(this.id, this.points.value);
                }
            }
        },
        saveTimeEstimate(value) {
            let timeEstimate = (value === "" || value == null) ? null : parseInt(value);
            if (Number.isNaN(timeEstimate) || timeEstimate == this.todoClone.timeEstimate) return;
            this.todoClone.timeEstimate = timeEstimate;
            if (this.id > 0) {
                this.store.saveTimeEstimate(this.id, timeEstimate);
            }
        },
        saveType() {
            if (this.id > 0) {
                if (this.typeID.value != this.typeID.oldValue) {
                    this.store.saveType(this.id, this.typeID.value);
                }
            }
        },
        // Saves right away, like the Type and Meduim selects. Set locally first so the checkbox
        // doesn't flicker back; the todo update from the server then resyncs it through setProps
        toggleEventBlockType({ typeID, isChecked }) {
            if (!(this.id > 0)) return;
            if (isChecked) {
                if (this.mappedTypeIDs.includes(typeID)) return;
                this.mappedTypeIDs = [...this.mappedTypeIDs, typeID];
                this.store.mapTypes(this.id, [typeID], []);
            } else {
                this.mappedTypeIDs = this.mappedTypeIDs.filter(id => id != typeID);
                this.store.mapTypes(this.id, [], [typeID]);
            }
        },
        saveMedium() {
            if (this.id > 0) {
                if (this.mediumID.value != this.mediumID.oldValue) {
                    this.store.saveMedium(this.id, this.mediumID.value);
                }
            }
        },
        toggleMetric(metricID) {
            if (!this.metricIDs.value.includes(metricID)) { // Add metric
                this.metricIDs.value.push(metricID);
                this.store.mapItems(this.id, "metric", [metricID], []);
            } else { // Remove metric
                let index = this.metricIDs.value.indexOf(metricID);
                this.metricIDs.value.splice(index, 1);
                this.store.mapItems(this.id, "metric", [], [metricID]);
            }
        },
        hasMetric(metricID) {
            return (this.metricIDs.value.includes(metricID)) ? true : false;
        },
        createTask(date) {
            this.store.createTask(this.id, date || this.plannerStore.selectedDate);
        },
        addItem(itemType, itemText) {
            this.store.createAndMapItem(this.id, itemType, itemText);
        },
        addItemClicked(itemType) {
            this.mapper.isShown = true;
            this.mapper.type = itemType;
            this.fullscreen = "mapper";
        },
        addTimeClicked() {
            let timePairs = sortAsc(this.timePairs.value, 'id');
            let newTimePair = this.plannerStore.createTimePair();
            newTimePair.id = (timePairs.length > 0 && timePairs[0].id < 0) ? timePairs[0].id - 1 : -1;
            this.timePairs.value.unshift(newTimePair);
        },
        addRepeatClicked() {
            let repeats = sortAsc(this.repeats.value, 'id');
            let newRepeat = this.plannerStore.createRepeat();
            newRepeat.id = (repeats.length > 0 && repeats[0].id < 0) ? repeats[0].id - 1 : -1;
            this.repeats.value.unshift(newRepeat);
        },
        cancelMapping() {
            this.mapper.isShown = false;
            this.mapper.type = undefined;
            this.fullscreen = undefined;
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
        refreshRepetitionForRepeat(repeatID) {
            this.store.refreshRepetitionForRepeat(this.id, repeatID)
        },
        deleteFutureRepetitionsForRepeat(repeatID, selectedDate) {
            this.store.deleteFutureRepetitionsForRepeat(this.id, repeatID, selectedDate)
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
        close() {
            this.appStore.selectPage('items');
        }
    },
    watch: {
        todoModel(todo) {
            // handler(todo) {
                if (todo) {
                    this.todoClone = this.todoModel.clone(this.componentName).data;
                }
            // },
            // deep: true
        },
        'text.value'(value) {
            if (value != this.text.oldValue) {
                this.text.isUpdated = true;
                this.saveText();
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
        'points.value'(value) {
            if (value != this.points.oldValue) {
                this.points.isUpdated = true;
                this.savePoints();
            } else {
                this.isUpdated = false;
            }
        },
        'typeID.value'(value) {
            if (value != this.typeID.oldValue) {
                this.typeID.isUpdated = true;
                this.saveType();
            } else {
                this.isUpdated = false;
            }
        },
        'mediumID.value'(value) {
            if (value != this.mediumID.oldValue) {
                this.mediumID.isUpdated = true;
                this.saveMedium();
            } else {
                this.isUpdated = false;
            }
        },
    },
    unmounted() {
        if (this.todoModel) {
            this.todoModel.removeVersion(this.componentName);
        }
        if (this.todoModel && this.todoModel.id < 0) {
            this.store.removeNewTodo(this.todoModel.id);
        }
    }
}
</script>

<style scoped>
.todo-form {
    /* Tailwind's :root theme doesn't match under scoped styles, so its spacing scale is undefined here */
    --spacing: 0.25rem;
    padding: 16px 0;
}

.form-header {
    padding: 4px 16px 0 26px;
    border-bottom: none;
}

.form-body {
    padding: 0px 16px;
}

.modal-tital {
    font-size: 1rem;
}

.btn-close {
    width: 6px;
    height: 6px;
}

.activity-type {
    border-radius: 4px;
    color: white;
    padding: 0 4px;
    font-size: 14px;
}

.text-wrapper {
    padding-left: 16px;
    padding-right: 16px;
}

#text {
    height: 52px;
    font-size: 32px;
}

@container (max-width: 36rem) {
    #text {
        height: 40px;
        font-size: 24px;
    }
}

.input-wrrapper {
    height: 31px;
    line-height: 31px;
    gap: 6px;
}

.input-wrrapper label {
    color: #6C757D;
    white-space: nowrap;
}

.input-wrrapper .form-control {
    width: 64px;
}

.input-wrrapper .form-select {
    width: 110px;
}

.form-column {
    overflow: auto;
}

.toolbar {
    padding: 8px 16px;
    background-color: #F5F5F5;
}

.toolbar .metric {
    padding: 4px 8px;
    white-space: nowrap;
}

.icon-button {
    cursor: pointer;
}

.form-tabs {
    gap: 4px;
    padding: 0 16px;
    border-bottom: 1px solid #DEE2E6;
}

.form-tab {
    padding: 8px 12px 7px;
    border: none;
    border-bottom: 2px solid transparent;
    background: none;
    font-size: 16px;
    color: #6C757D;
}

.form-tab:hover {
    color: #212529;
}

.form-tab.active {
    border-bottom-color: #0D6EFD;
    color: #212529;
    font-weight: 500;
}

.form-footer {
    margin-top: 16px;
    padding: 12px 16px 0;
    border-top: 1px solid #DEE2E6;
}

.header {
    font-size: 20px;
    line-height: 24px;
    font-weight: 500;
}

.header:hover {
    color: #005A9E;
}

.header:hover hr{
    background-color: #005A9E;
}

hr {
    margin: 3px 0 4px 0;
}

.points {
    height: 30px;
}
</style>

<style scoped>
@import "tailwindcss";
</style>