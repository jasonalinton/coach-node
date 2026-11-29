<template>
    <div class="exercise-card"
         :class="[{ 'complete': isExerciseComplete, 'current': isCurrent }, dragPosition]"
         ref="item"
         draggable="true" @dragenter.prevent
         @dragstart="onDragStart($event)" @dragend="onDragEnd($event)"
         @drop="onDrop($event)" @dragover="onDragOver($event)" @dragleave="onDragLeave($event)"
         @click="$emit('selectExercise', exercise.idWorkoutExercise)">
        <div class="d-flex flex-row flex-grow-1 justify-content-between align-items-center position-relative">
            <div class="d-flex flex-row overflow-hidden">
                <img v-if="thumbnailUrl" class="image flex-shrink-0" :src="thumbnailUrl" :alt="exercise.name" />
                <span v-else class="image flex-shrink-0"></span>
                <div class="label d-flex flex-column" :class="{ 'loop': showLoop }">
                    <span class="name">{{ exercise.name }}</span>
                    <div class="d-flex flex-row">
                        <span class="set-count">
                              {{ setCount }} Sets
                        </span>
                    </div>
                </div>
            </div>
            <div class="controls d-flex flex-row align-items-center flex-shrink-0">
                <span v-if="isCurrent" class="current-badge">Current</span>
                <button v-else class="set-active" type="button"
                        @click.prevent.stop="setActive">
                    <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="7" cy="7" r="2.2" fill="currentColor"/></svg>
                    Set active
                </button>
                <button class="delete" type="button" title="Remove"
                        @click.stop="removeExercise">
                    <img src='/icon/delete-button.png' width="16" height="16"/>
                </button>
            </div>
        </div>
    </div>
</template>

<script>
import { useAppStore } from '@/store/appStore';
import { useWorkoutStore } from '@/store/workoutStore';
import { useMediaStore } from '@/store/mediaStore';

export default {
    name: '',
    components: {  },
    props: {
        exercise: Object,
        isActive: Boolean,
        /* Leaves room between the thumbnail and the text for the section's CircuitLoop */
        showLoop: Boolean
    },
    data: function () {
        return {
            appStore: undefined,
            workoutStore: null,
            /* Created here, not in created(): the immediate media watchers run before created() */
            mediaStore: useMediaStore(),
            dragPosition: ""
        }
    },
    created: function() {
        this.appStore = useAppStore();
        this.workoutStore = useWorkoutStore();
    },
    computed: {
        setCount() {
            let setCount = this.exercise.sets.length;
            let compledCount = this.exercise.sets.filter(x => x.iteration && x.iteration.completedAt).length;
            return `${compledCount}/${setCount}`;
        },
        isExerciseComplete() {
            let setCount = this.exercise.sets.length;
            if (this.isActive) {
                let compledCount = this.exercise.sets.filter(x => x.iteration && x.iteration.completedAt).length;
                return compledCount == setCount;
            } else {
                return false;
            }
        },
        /* The exercise the quick log is on; only marked while the workout is active */
        isCurrent() {
            return this.isActive && this.appStore?.itemPanel.workout.activeExerciseID == this.exercise.idWorkoutExercise;
        },
        /* Same fallback as WorkoutExercise2: the thumbnail, else the demo's poster frame */
        thumbnailUrl() {
            const thumbnail = this.mediaStore?.getMedia(this.exercise.idThumbnailMediaAsset);
            const demo = this.mediaStore?.getMedia(this.exercise.idDemoMediaAsset);
            return thumbnail?.posterUrl || thumbnail?.url || demo?.posterUrl || undefined;
        }
    },
    watch: {
        'exercise.idThumbnailMediaAsset': {
            handler(id) { this.mediaStore?.ensure(id); },
            immediate: true,
        },
        'exercise.idDemoMediaAsset': {
            handler(id) { this.mediaStore?.ensure(id); },
            immediate: true,
        },
    },
    methods: {
        setActive() {
            this.appStore.setActiveExercise(this.exercise.idWorkoutExercise);
        },
        removeExercise() {
            this.workoutStore.removeExerciseFromWorkout(this.exercise.idWorkoutExercise);
        },
        onDragStart,
        onDragOver,
        onDrop,
        onDragLeave,
        onDragEnd
    },
}

function onDragStart(ev) {
    console.log("Drag Started");
    ev.target.classList.add("drag");
    ev.dataTransfer.dropEffect = 'move';
    ev.dataTransfer.effectAllowed = 'move';

    this.workoutStore.setDraggedProps(this.exercise.idWorkoutExercise);
}

function onDragOver(ev) {
    ev.preventDefault();
    this.dragPosition = "";

    if (!ev.currentTarget.classList.contains("drag")) {
        ev.preventDefault();

        var rect = this.$refs.item.getBoundingClientRect();
        var offset = ev.clientY - rect.y;
        var percent = offset / rect.height;

        if ((percent < .50)) {
            this.dragPosition = "before";
        } else {
            this.dragPosition = "after";
        }
    }
}

function onDrop(ev) {
    ev.preventDefault();

    var dragged = this.workoutStore.getDragged;
    var position = (this.dragPosition == "before") ? this.exercise.position : this.exercise.position + 1;
    
    // this.$emit('repositionExercise', {exerciseID: dragged.exerciseID, this.exercise.idWorkoutSection, position});
    this.workoutStore.repositionExercise(dragged.exerciseID, this.exercise.idWorkoutSection, position);
    
    this.dragPosition = "";
}

function onDragLeave() {
    this.dragPosition = "";
}

function onDragEnd(ev) {
    ev.target.classList.remove("drag");
    this.dragPosition = "";

    this.workoutStore.clearDraggedProps();
}

</script>

<style scoped>
.exercise-card {
    /* background-color: #D8D8D8; */
    min-height: 60px;
    padding: 8px 12px;
    /* padding-right: 0px; */
    cursor: default;
    transition: background-color .3s ease-out, box-shadow .3s ease-out;
}

.exercise-card:hover {
    background-color: #F5F5F5;
}

.exercise-card.complete {
    opacity: .6;
}

.exercise-card.current {
    background-color: var(--pill-default);
    box-shadow: inset 3px 0 0 var(--pill-border-hover);
}

.controls {
    gap: 4px;
}

.exercise-card:not(:hover) .set-active,
.exercise-card:not(:hover) .delete {
    visibility: hidden;
}

.set-active {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--pill-border-hover);
    border-radius: 14px;
    background-color: var(--pill-default);
    color: #1C6FD1;
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
}

.set-active:hover {
    background-color: var(--pill-background-selected);
}

.current-badge {
    padding: 2px 8px;
    border-radius: 10px;
    background-color: var(--pill-border-hover);
    color: white;
    font-size: 11px;
    font-weight: 600;
    line-height: 14px;
}

.delete {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 6px;
    background-color: transparent;
}

.delete:hover {
    background-color: #E9ECEF;
}

.image {
    width: 40px;
    height: 40px;
    background-color: #E25555;
    border-radius: 4px;
}

/* Whole image, longest side at 100%; the leftover space is neutral rather than red */
img.image {
    object-fit: contain;
    background-color: #F1F3F5;
}

.label {
    margin: auto 0 auto 6px;
    text-align: start;
    overflow: hidden;
}

.label.loop {
    margin-left: 36px;
}

.name {
    font-size: 14px;
    line-height: 22px;
    white-space: nowrap;
    text-overflow: ellipsis;
    /* width: 203px; */
}

.set-count {
    font-size: 12px;
    line-height: 14px;
}

.before {
    border-top: 1px solid black !important;
}

.after {
    border-bottom: 1px solid black !important;
}
</style>