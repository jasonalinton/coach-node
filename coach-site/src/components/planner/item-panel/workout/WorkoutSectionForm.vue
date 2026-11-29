<template>
    <div class="workout-section-form d-flex flex-column flex-grow-1 position-relative overflow-hidden">
    <div class="sf-scroll d-flex flex-column flex-grow-1 overflow-scroll">
        <!-- Header -->
        <div class="sf-header d-flex flex-row align-items-center">
            <img class="icon-button me-2" src="/icon/previous.png" width="20" height="20" @click.prevent="back" />
            <div class="d-flex flex-column flex-grow-1 text-start">
                <span class="sf-title">{{ sectionName }}</span>
                <span class="sf-subtitle">{{ workout?.name }} · {{ exerciseCount }} {{ exerciseCount == 1 ? 'exercise' : 'exercises' }}</span>
            </div>
            <span class="sf-done" :class="{ disabled: isSaving }" @click="done">{{ isSaving ? 'Saving…' : 'Done' }}</span>
        </div>

        <!-- Mode -->
        <div class="sf-mode d-flex flex-row">
            <span v-for="option in modeOptions" :key="option.id"
                  class="sf-mode-option flex-grow-1" :class="{ selected: mode == option.id }"
                  @click="mode = option.id">{{ option.text }}</span>
        </div>

        <div class="sf-body d-flex flex-column">
            <span class="sf-hint text-start">{{ hint }}</span>

            <!-- Exercises mode: circuits with their exercises -->
            <template v-if="mode == 'exercises'">
                <template v-for="(circuit, circuitIndex) in renderedCircuits" :key="circuit.key">
                    <div v-if="drag" class="sf-gap" data-gap :data-before="circuit.key"
                         :class="{ active: target?.isNew && target.beforeKey == circuit.key }">New circuit</div>
                    <div class="sf-circuit d-flex flex-column" :data-circuit="circuit.key">
                        <div class="sf-circuit-head d-flex flex-row align-items-center">
                            <span class="sf-circuit-name">CIRCUIT {{ circuitIndex + 1 }}</span>
                            <span class="sf-circuit-label">{{ circuitLabel(circuit) }}</span>
                        </div>
                        <template v-for="item in circuit.items" :key="item.slot ? 'slot' : item.exercise.idWorkoutExercise">
                            <div v-if="item.slot" class="sf-slot"></div>
                            <div v-else class="sf-row d-flex flex-row align-items-center"
                                 :class="{ ghost: drag?.id == item.exercise.idWorkoutExercise, logged: isLogged(item.exercise), menu: menuID == item.exercise.idWorkoutExercise }"
                                 :data-row="item.exercise.idWorkoutExercise">
                                <span class="sf-grip" @pointerdown="startDrag($event, item.exercise.idWorkoutExercise)">
                                    <svg width="10" height="16" viewBox="0 0 10 16"><circle v-for="dot in GRIP_DOTS" :key="dot.join()" :cx="dot[0]" :cy="dot[1]" r="1.5"/></svg>
                                </span>
                                <span class="sf-position">{{ item.position }}</span>
                                <div class="d-flex flex-column flex-grow-1 text-start">
                                    <span class="sf-name">{{ exerciseName(item.exercise) }}</span>
                                    <span class="sf-detail">{{ exerciseDetail(item.exercise) }}</span>
                                </div>
                                <span class="sf-more" @click="menuID = item.exercise.idWorkoutExercise">⋯</span>
                            </div>
                        </template>
                    </div>
                </template>
                <div v-if="drag" class="sf-gap" data-gap data-before=""
                     :class="{ active: target?.isNew && !target.beforeKey }">New circuit</div>
                <div class="sf-add" @click="addExercise">+ Add exercise</div>
            </template>

            <!-- Circuits mode: one card per circuit -->
            <template v-else>
                <template v-for="item in renderedCards" :key="item.slot ? 'slot' : item.circuit.key">
                    <div v-if="item.slot" class="sf-slot sf-card-slot"></div>
                    <div v-else class="sf-card d-flex flex-row align-items-center"
                         :class="{ ghost: drag?.id == item.circuit.key, logged: isCircuitLogged(item.circuit) }"
                         :data-card="item.circuit.key">
                        <span class="sf-grip" @pointerdown="startDrag($event, item.circuit.key)">
                            <svg width="10" height="16" viewBox="0 0 10 16"><circle v-for="dot in GRIP_DOTS" :key="dot.join()" :cx="dot[0]" :cy="dot[1]" r="1.5"/></svg>
                        </span>
                        <span class="sf-circuit-number">C{{ item.number }}</span>
                        <div class="d-flex flex-column flex-grow-1 text-start">
                            <span class="sf-name">{{ item.circuit.exercises.map(exerciseName).join(', ') }}</span>
                            <span class="sf-detail">{{ circuitLabel(item.circuit) }}</span>
                        </div>
                    </div>
                </template>
            </template>
        </div>
    </div>

    <!-- Lifted copy that follows the pointer while dragging -->
    <div v-if="drag && draggedExercise" class="sf-row sf-lifted d-flex flex-row align-items-center" :style="liftedStyle">
        <span class="sf-grip"><svg width="10" height="16" viewBox="0 0 10 16"><circle v-for="dot in GRIP_DOTS" :key="dot.join()" :cx="dot[0]" :cy="dot[1]" r="1.5"/></svg></span>
        <div class="d-flex flex-column flex-grow-1 text-start">
            <span class="sf-name">{{ exerciseName(draggedExercise) }}</span>
            <span class="sf-detail">{{ exerciseDetail(draggedExercise) }}</span>
        </div>
    </div>
    <div v-if="drag && draggedCircuit" class="sf-card sf-lifted d-flex flex-row align-items-center" :style="liftedStyle">
        <span class="sf-grip"><svg width="10" height="16" viewBox="0 0 10 16"><circle v-for="dot in GRIP_DOTS" :key="dot.join()" :cx="dot[0]" :cy="dot[1]" r="1.5"/></svg></span>
        <div class="d-flex flex-column flex-grow-1 text-start">
            <span class="sf-name">{{ draggedCircuit.exercises.map(exerciseName).join(', ') }}</span>
            <span class="sf-detail">{{ circuitLabel(draggedCircuit) }}</span>
        </div>
    </div>

    <!-- Exercise menu sheet -->
    <div v-if="menuExercise" class="sheet-scrim d-flex flex-column justify-content-end" @click.self="menuID = undefined">
        <div class="sf-sheet d-flex flex-column">
            <div class="sheet-handle align-self-center"></div>
            <div class="d-flex flex-column text-start">
                <span class="sheet-title">{{ exerciseName(menuExercise) }}</span>
                <span class="sheet-subtitle">Circuit {{ menuPlace.circuitIndex + 1 }} · position {{ menuPlace.position + 1 }}</span>
            </div>
            <div class="d-flex flex-row sf-sheet-moves">
                <span class="sf-sheet-button flex-grow-1" :class="{ disabled: !canMove(-1) }" @click="moveByOne(-1)">↑ Move up</span>
                <span class="sf-sheet-button flex-grow-1" :class="{ disabled: !canMove(1) }" @click="moveByOne(1)">↓ Move down</span>
            </div>
            <span class="sheet-eyebrow text-start">MOVE TO CIRCUIT</span>
            <div class="d-flex flex-row sf-chips">
                <span v-for="(circuit, circuitIndex) in circuits" :key="circuit.key"
                      class="sf-chip flex-grow-1" :class="{ current: circuitIndex == menuPlace.circuitIndex }"
                      @click="moveToCircuit(circuitIndex)">{{ circuitIndex + 1 }}</span>
                <span class="sf-chip sf-chip-new" :class="{ disabled: menuCircuit.exercises.length == 1 }"
                      @click="moveToNewCircuit">+ New</span>
            </div>
            <span class="sf-hint text-start">“+ New” makes it its own circuit right after circuit {{ menuPlace.circuitIndex + 1 }}.</span>
            <span class="sf-remove" :class="{ disabled: isLogged(menuExercise) }" @click="removeExercise">
                {{ isLogged(menuExercise) ? 'Has logged sets — can’t remove' : 'Remove from section' }}
            </span>
        </div>
    </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { workoutSectionTypes } from '../../../../model/types';

const GRIP_DOTS = [[2, 3], [8, 3], [2, 8], [8, 8], [2, 13], [8, 13]];

export default {
    name: 'WorkoutSectionForm',
    data() {
        return {
            appStore: undefined,
            workoutStore: undefined,
            GRIP_DOTS,
            modeOptions: [{ id: 'exercises', text: 'Exercises' }, { id: 'circuits', text: 'Circuits' }],
            mode: 'exercises',
            /* Local copy, saved all at once on Done: [{ key, exercises: [workoutExercise] }] */
            circuits: [],
            removedIDs: [],
            initialOrder: undefined,
            nextKey: 1,
            /* exercises mode: id = idWorkoutExercise; circuits mode: id = circuit key */
            drag: undefined,
            target: undefined,
            rects: undefined,
            menuID: undefined,
            isSaving: false,
        };
    },
    created() {
        this.appStore = useAppStore();
        this.workoutStore = useWorkoutStore();
        this.init();
    },
    beforeUnmount() {
        this.removeDragListeners();
    },
    watch: {
        /* Store changes land after the fact (e.g. an exercise added from the picker arrives over SignalR) */
        sectionSignature() {
            if (!this.initialOrder || !this.isDirty) {
                this.init();
            } else {
                this.mergeNewExercises();
            }
        },
    },
    computed: {
        workout() {
            const id = this.appStore?.itemPanel.workout.selectedWorkoutID;
            return this.workoutStore?.workouts.find(x => x.id == id);
        },
        section() {
            const id = this.appStore?.itemPanel.workout.sectionFormID;
            return this.workout?.sections.find(x => x.id == id);
        },
        sectionSignature() {
            return (this.section?.exercises ?? []).map(x => `${x.idWorkoutExercise}:${x.circuit}:${x.position}`).join(',');
        },
        sectionName() {
            return workoutSectionTypes.find(x => x.id == this.section?.idSectionType)?.text ?? 'Section';
        },
        exerciseCount() {
            return this.circuits.reduce((count, circuit) => count + circuit.exercises.length, 0);
        },
        hint() {
            if (this.mode == 'circuits') return 'Drag a circuit to reorder. Its exercises move with it.';
            return this.drag ? 'Drop inside a circuit to join it, or in a gap for a new circuit.'
                             : 'Drag ⋮⋮ to reorder. Drop between circuits to start a new one.';
        },
        /* Circuits with a drop slot where the dragged exercise would land, and live position numbers */
        renderedCircuits() {
            return this.circuits.map(circuit => {
                const items = [];
                let index = 0;
                circuit.exercises.forEach(exercise => {
                    const isDragged = this.drag?.id == exercise.idWorkoutExercise;
                    if (!isDragged && this.isSlot(circuit.key, index)) items.push({ slot: true });
                    items.push({ exercise, position: isDragged ? '·' : index + 1 + (this.isSlotBefore(circuit.key, index) ? 1 : 0) });
                    if (!isDragged) index++;
                });
                if (this.isSlot(circuit.key, index)) items.push({ slot: true });
                return { ...circuit, items };
            });
        },
        renderedCards() {
            const items = [];
            let index = 0;
            this.circuits.forEach(circuit => {
                const isDragged = this.drag?.id == circuit.key;
                if (!isDragged && this.drag && this.target?.index == index) items.push({ slot: true });
                items.push({ circuit, number: index + 1 });
                if (!isDragged) index++;
            });
            if (this.drag && this.target?.index == index) items.push({ slot: true });
            return items;
        },
        draggedExercise() {
            if (this.drag?.type != 'exercise') return undefined;
            return this.circuits.flatMap(c => c.exercises).find(x => x.idWorkoutExercise == this.drag.id);
        },
        draggedCircuit() {
            if (this.drag?.type != 'circuit') return undefined;
            return this.circuits.find(c => c.key == this.drag.id);
        },
        liftedStyle() {
            return { top: this.drag.y + 'px', left: this.drag.left + 'px', width: this.drag.width + 'px' };
        },
        menuExercise() {
            return this.circuits.flatMap(c => c.exercises).find(x => x.idWorkoutExercise == this.menuID);
        },
        menuPlace() {
            const circuitIndex = this.circuits.findIndex(c => c.exercises.some(x => x.idWorkoutExercise == this.menuID));
            const position = this.circuits[circuitIndex].exercises.findIndex(x => x.idWorkoutExercise == this.menuID);
            return { circuitIndex, position };
        },
        menuCircuit() {
            return this.circuits[this.menuPlace.circuitIndex];
        },
        order() {
            return this.circuits.flatMap((circuit, circuitIndex) => circuit.exercises.map((exercise, position) => ({
                id: exercise.idWorkoutExercise, circuit: circuitIndex + 1, position: position + 1
            })));
        },
        isDirty() {
            return this.removedIDs.length > 0 || JSON.stringify(this.order) != this.initialOrder;
        },
    },
    methods: {
        init() {
            if (!this.section) return;
            const exercises = [...this.section.exercises]
                .sort((a, b) => (a.circuit ?? 0) - (b.circuit ?? 0) || (a.position ?? 0) - (b.position ?? 0));
            const circuits = [];
            exercises.forEach(exercise => {
                const last = circuits[circuits.length - 1];
                if (last && last.circuit == (exercise.circuit ?? 0)) {
                    last.exercises.push(exercise);
                } else {
                    circuits.push({ key: this.nextKey++, circuit: exercise.circuit ?? 0, exercises: [exercise] });
                }
            });
            this.circuits = circuits;
            this.removedIDs = [];
            this.initialOrder = JSON.stringify(this.order);
        },
        /* Keeps unsaved moves: exercises new to the section are appended as their own circuits */
        mergeNewExercises() {
            const localIDs = this.circuits.flatMap(c => c.exercises).map(x => x.idWorkoutExercise).concat(this.removedIDs);
            this.section.exercises
                .filter(x => !localIDs.includes(x.idWorkoutExercise))
                .forEach(exercise => this.circuits.push({ key: this.nextKey++, exercises: [exercise] }));
        },
        exerciseName(exercise) {
            return this.workoutStore.getExercise(exercise.idExercise)?.name ?? exercise.exercise?.name ?? 'Exercise';
        },
        exerciseDetail(exercise) {
            const sets = this.workoutStore.getSets(exercise.idWorkoutExercise);
            if (sets.length == 0) return 'No sets';
            const logged = sets.filter(s => s.iteration).length;
            const first = sets[0];
            const amount = first.reps ? `${sets.length} × ${first.reps}` : `${sets.length} sets`;
            const weight = first.weight ? ` · ${first.weight} lb` : '';
            return logged > 0 ? `${logged}/${sets.length} logged${weight}` : amount + weight;
        },
        isLogged(exercise) {
            return this.workoutStore.getSets(exercise.idWorkoutExercise).some(s => s.iteration);
        },
        isCircuitLogged(circuit) {
            return circuit.exercises.every(this.isLogged);
        },
        circuitLabel(circuit) {
            if (this.isCircuitLogged(circuit)) return 'Logged';
            return circuit.exercises.length > 1 ? `Superset · ${circuit.exercises.length}` : 'Single';
        },
        isSlot(key, index) {
            return this.drag?.type == 'exercise' && this.target?.intoKey == key && this.target.index == index;
        },
        isSlotBefore(key, index) {
            return this.drag?.type == 'exercise' && this.target?.intoKey == key && this.target.index <= index;
        },

        /* Drag (pointer events, so it works for touch and mouse) */
        startDrag(e, id) {
            e.preventDefault();
            const type = this.mode == 'exercises' ? 'exercise' : 'circuit';
            const el = e.target.closest(type == 'exercise' ? '.sf-row' : '.sf-card');
            const rect = el.getBoundingClientRect();
            const host = this.$el.getBoundingClientRect();
            this.drag = {
                type, id, pointerId: e.pointerId,
                grabY: e.clientY - rect.top,
                left: rect.left - host.left, width: rect.width, y: rect.top - host.top
            };
            this.target = undefined;
            window.addEventListener('pointermove', this.onDragMove);
            window.addEventListener('pointerup', this.endDrag);
            window.addEventListener('pointercancel', this.cancelDrag);
            /* Measure once the gap zones have rendered, so targets don't jump as slots open */
            this.$nextTick(() => {
                this.measure();
                this.onDragMove(e);
            });
        },
        measure() {
            const box = el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, mid: (r.top + r.bottom) / 2 }; };
            const all = selector => [...this.$el.querySelectorAll(selector)];
            if (this.drag.type == 'exercise') {
                this.rects = {
                    gaps: all('[data-gap]').map(el => ({ before: el.dataset.before, ...box(el) })),
                    circuits: all('[data-circuit]').map(el => ({
                        key: el.dataset.circuit, ...box(el),
                        rows: [...el.querySelectorAll('[data-row]')].filter(r => r.dataset.row != this.drag.id).map(r => box(r).mid)
                    })),
                };
            } else {
                this.rects = { cards: all('[data-card]').filter(el => el.dataset.card != this.drag.id).map(el => box(el).mid) };
            }
        },
        onDragMove(e) {
            if (!this.drag || e.pointerId != this.drag.pointerId || !this.rects) return;
            const host = this.$el.getBoundingClientRect();
            this.drag.y = e.clientY - host.top - this.drag.grabY;
            const y = e.clientY;
            if (this.drag.type == 'circuit') {
                this.target = { index: this.rects.cards.filter(mid => mid < y).length };
                return;
            }
            const gap = this.rects.gaps.find(g => y >= g.top - 4 && y <= g.bottom + 4);
            const circuit = this.rects.circuits.find(c => y >= c.top && y <= c.bottom);
            if (gap) {
                this.target = { isNew: true, beforeKey: gap.before || undefined };
            } else if (circuit) {
                this.target = { intoKey: circuit.key, index: circuit.rows.filter(mid => mid < y).length };
            }
        },
        endDrag(e) {
            if (!this.drag || e.pointerId != this.drag.pointerId) return;
            if (this.target) {
                if (this.drag.type == 'exercise') this.moveExercise(this.drag.id, this.target);
                else this.moveCircuit(this.drag.id, this.target.index);
            }
            this.cancelDrag();
        },
        cancelDrag() {
            this.drag = undefined;
            this.target = undefined;
            this.rects = undefined;
            this.removeDragListeners();
        },
        removeDragListeners() {
            window.removeEventListener('pointermove', this.onDragMove);
            window.removeEventListener('pointerup', this.endDrag);
            window.removeEventListener('pointercancel', this.cancelDrag);
        },

        /* Moves. target: { intoKey, index } joins a circuit; { isNew, beforeKey } starts one (no key = at the end) */
        moveExercise(id, target) {
            const source = this.circuits.find(c => c.exercises.some(x => x.idWorkoutExercise == id));
            const exercise = source.exercises.splice(source.exercises.findIndex(x => x.idWorkoutExercise == id), 1)[0];
            if (target.intoKey) {
                const dest = this.circuits.find(c => c.key == target.intoKey);
                dest.exercises.splice(Math.min(target.index, dest.exercises.length), 0, exercise);
            } else {
                const at = target.beforeKey ? this.circuits.findIndex(c => c.key == target.beforeKey) : this.circuits.length;
                this.circuits.splice(at, 0, { key: this.nextKey++, exercises: [exercise] });
            }
            this.circuits = this.circuits.filter(c => c.exercises.length > 0);
        },
        moveCircuit(key, index) {
            const from = this.circuits.findIndex(c => c.key == key);
            const [circuit] = this.circuits.splice(from, 1);
            this.circuits.splice(index, 0, circuit);
        },

        /* Menu: up/down moves within the circuit; an exercise alone in its circuit moves the whole circuit */
        canMove(direction) {
            const { circuitIndex, position } = this.menuPlace;
            if (this.menuCircuit.exercises.length > 1) {
                const next = position + direction;
                return next >= 0 && next < this.menuCircuit.exercises.length;
            }
            const next = circuitIndex + direction;
            return next >= 0 && next < this.circuits.length;
        },
        moveByOne(direction) {
            if (!this.canMove(direction)) return;
            const { circuitIndex, position } = this.menuPlace;
            if (this.menuCircuit.exercises.length > 1) {
                const exercises = this.menuCircuit.exercises;
                [exercises[position], exercises[position + direction]] = [exercises[position + direction], exercises[position]];
            } else {
                this.moveCircuit(this.menuCircuit.key, circuitIndex + direction);
            }
        },
        moveToCircuit(circuitIndex) {
            if (circuitIndex == this.menuPlace.circuitIndex) return;
            this.moveExercise(this.menuID, { intoKey: this.circuits[circuitIndex].key, index: Infinity });
        },
        moveToNewCircuit() {
            if (this.menuCircuit.exercises.length == 1) return;
            this.moveExercise(this.menuID, { isNew: true, beforeKey: this.circuits[this.menuPlace.circuitIndex + 1]?.key });
        },
        removeExercise() {
            if (this.isLogged(this.menuExercise)) return;
            this.removedIDs.push(this.menuID);
            const circuit = this.menuCircuit;
            circuit.exercises.splice(this.menuPlace.position, 1);
            this.circuits = this.circuits.filter(c => c.exercises.length > 0);
            this.menuID = undefined;
        },

        /* Save */
        async save() {
            if (!this.isDirty) return;
            this.isSaving = true;
            try {
                await this.workoutStore.saveSectionOrder(this.section.id, this.order, this.removedIDs);
                this.initialOrder = JSON.stringify(this.order);
                this.removedIDs = [];
            } finally {
                this.isSaving = false;
            }
        },
        async done() {
            if (this.isSaving) return;
            await this.save();
            this.back();
        },
        back() {
            this.appStore.onBackWorkoutPanel();
        },
        async addExercise() {
            /* The picker returns here and reloads from the store, so keep pending moves by saving first */
            await this.save();
            this.appStore.onAddExerciseToSection(this.section.id);
        },
    },
};
</script>

<style scoped>
.workout-section-form {
    color: #18181b;
    user-select: none;
}

.sf-header {
    padding: 12px 20px 10px 12px;
}

.sf-title {
    font-size: 20px;
    font-weight: 700;
}

.sf-subtitle {
    font-size: 13px;
    color: #71717a;
}

.sf-done {
    font-size: 15px;
    font-weight: 600;
    color: #0f766e;
    cursor: pointer;
}

.sf-done.disabled {
    opacity: 0.5;
    pointer-events: none;
}

.sf-mode {
    margin: 0 20px 8px;
    padding: 3px;
    gap: 2px;
    border-radius: 10px;
    background-color: #f4f4f0;
}

.sf-mode-option {
    padding: 6px 0;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    color: #71717a;
    cursor: pointer;
}

.sf-mode-option.selected {
    color: #18181b;
    background-color: #fff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
}

.sf-body {
    gap: 10px;
    padding: 8px 20px 20px;
}

.sf-hint {
    font-size: 12px;
    color: #71717a;
}

.sf-circuit {
    gap: 6px;
    padding: 8px;
    border-radius: 14px;
    background-color: #f4f4f0;
}

.sf-circuit-head {
    gap: 8px;
    padding: 2px 4px;
}

.sf-circuit-name {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
}

.sf-circuit-label {
    font-size: 12px;
    color: #71717a;
}

.sf-row,
.sf-card {
    gap: 10px;
    padding: 10px 8px 10px 10px;
    border-radius: 10px;
    background-color: #fff;
}

.sf-card {
    gap: 12px;
    padding: 12px;
    border-radius: 14px;
    background-color: #f4f4f0;
}

.sf-row.ghost,
.sf-card.ghost {
    opacity: 0.35;
}

.sf-row.menu {
    box-shadow: inset 0 0 0 1.5px #0f766e;
}

.sf-grip {
    display: flex;
    padding: 4px 2px;
    fill: #a1a1aa;
    cursor: grab;
    touch-action: none;
}

.logged .sf-grip {
    fill: #e4e4e7;
}

.sf-position,
.sf-circuit-number {
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    line-height: 24px;
    border-radius: 12px;
    font-family: ui-monospace, Menlo, monospace;
    font-size: 12px;
    color: #71717a;
    background-color: #f4f4f0;
}

.sf-circuit-number {
    width: 32px;
    height: 32px;
    line-height: 32px;
    border-radius: 8px;
    color: #18181b;
    background-color: #fff;
}

.logged .sf-position,
.logged .sf-circuit-number {
    color: #0f766e;
    background-color: #ccfbf1;
}

.sf-name {
    font-size: 15px;
    font-weight: 600;
}

.sf-card .sf-name {
    font-size: 14px;
}

.sf-detail {
    font-size: 12px;
    color: #71717a;
}

.logged .sf-detail {
    color: #0f766e;
}

.sf-more {
    padding: 0 6px;
    font-size: 18px;
    color: #a1a1aa;
    cursor: pointer;
}

.sf-slot {
    height: 52px;
    flex-shrink: 0;
    border: 1.5px dashed #0f766e;
    border-radius: 10px;
    background-color: rgba(204, 251, 241, 0.6);
}

.sf-card-slot {
    height: 58px;
    border-radius: 14px;
}

.sf-gap {
    padding: 8px 0;
    border: 1.5px dashed #e4e4e7;
    border-radius: 10px;
    font-size: 12px;
    font-weight: 500;
    color: #a1a1aa;
}

.sf-gap.active {
    border-color: #0f766e;
    color: #0f766e;
    background-color: #ccfbf1;
}

.sf-add {
    padding: 12px 0;
    border: 1px dashed #e4e4e7;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    color: #0f766e;
    cursor: pointer;
}

.sf-lifted {
    position: absolute;
    z-index: 10;
    pointer-events: none;
    background-color: #fff;
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18), inset 0 0 0 1.5px #0f766e;
    transform: rotate(-1.5deg);
}

/* Sheet (same look as WorkoutExercise2's sheets) */
.sheet-scrim {
    position: absolute;
    inset: 0;
    z-index: 20;
    background-color: rgba(24, 24, 27, 0.45);
}

.sf-sheet {
    gap: 14px;
    padding: 10px 20px 24px;
    background-color: #fff;
    border-radius: 24px 24px 0 0;
}

.sheet-handle {
    width: 36px;
    height: 4px;
    border-radius: 2px;
    background-color: #e4e4e7;
}

.sheet-title {
    font-size: 18px;
    font-weight: 700;
}

.sheet-subtitle {
    font-size: 13px;
    font-weight: 500;
    color: #71717a;
}

.sheet-eyebrow {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    color: #71717a;
}

.sf-sheet-moves,
.sf-chips {
    gap: 8px;
}

.sf-sheet-button,
.sf-chip {
    padding: 11px 0;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    background-color: #f4f4f0;
    cursor: pointer;
}

.sf-chip {
    padding: 10px 0;
    border: 1px solid #f4f4f0;
    border-radius: 10px;
    font-family: ui-monospace, Menlo, monospace;
}

.sf-chip.current {
    color: #0f766e;
    border-color: #0f766e;
    background-color: #ccfbf1;
}

.sf-chip-new {
    flex: 0 0 auto;
    padding: 10px 14px;
    font-family: inherit;
    color: #0f766e;
}

.sf-remove {
    padding: 12px 0;
    border: 1px solid #e4e4e7;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 600;
    color: #b91c1c;
    cursor: pointer;
}

.disabled {
    opacity: 0.4;
    pointer-events: none;
}
</style>
