<template>
    <div class="replan-task-row d-flex flex-row align-items-center" :class="{ removed: !kept }">
        <div class="status-icon" :class="status">
            <img v-if="status === 'complete'" :src="iconStatusCheck" class="check-img" />
        </div>
        <div class="text-container d-flex flex-column flex-grow-1">
            <span v-if="points" class="points">{{ points }} pts</span>
            <span class="text">{{ text }}</span>
            <span v-if="note" class="note">{{ note }}</span>
        </div>
        <span v-if="pill" class="change-pill" :class="pill.tone">{{ pill.text }}</span>
        <button v-if="action" class="keep-button" type="button" @click="$emit(action.event)">{{ action.text }}</button>
    </div>
</template>

<script>
import iconStatusCheck from '@/assets/icons/icon-status-check.svg';

/* One task in the Replan review: the task as DyTaskItem shows it, plus what the new plan does to it */
export default {
    name: 'ReplanTaskRow',
    props: {
        // A task decision from proposePlan: { task, points, kept, byUser, reason, change, canKeep }
        item: { type: Object, required: true },
        text: { type: String, default: '' },
        // e.g. the block it's in, for rows listed outside their block
        context: { type: String, default: '' },
        showActions: { type: Boolean, default: false },
    },
    emits: ['keep', 'undo'],
    data: function () {
        return { iconStatusCheck };
    },
    computed: {
        kept() {
            return this.item.kept;
        },
        points() {
            return this.item.points;
        },
        status() {
            if (this.item.task.completedAt) return 'complete';
            if (!this.kept) return 'removed';
            return this.item.task.attemptedAt ? 'partial' : 'incomplete';
        },
        note() {
            let parts = [];
            if (this.context) parts.push(this.context);
            if (!this.kept && this.item.reason) parts.push(this.item.reason);
            if (this.item.byUser) parts.push('Kept by you');
            return parts.join(' · ');
        },
        pill() {
            if (this.item.byUser) return { text: 'Kept', tone: 'gray' };
            if (this.item.change == 'removed') return { text: "Won't fit", tone: 'red' };
            if (this.item.change == 'added') return { text: 'Added', tone: 'green' };
            return undefined;
        },
        action() {
            if (!this.showActions) return undefined;
            if (this.item.byUser) return { text: 'Undo', event: 'undo' };
            if (!this.kept && this.item.canKeep) return { text: 'Keep', event: 'keep' };
            return undefined;
        },
    },
}
</script>

<style scoped>
.replan-task-row {
    padding: 4px 0px;
    gap: 12px;
}

.status-icon {
    width: 18px;
    height: 18px;
    border-radius: 9px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: white;
    border: 2px solid #9CA3AF;
}

.status-icon.complete {
    background-color: #10B981;
    border: none;
}

.status-icon.partial {
    background-color: #F59E0B;
    border: none;
}

.status-icon.removed {
    border: 2px dashed #D1D5DB;
}

.check-img {
    width: 10px;
    height: 10px;
}

.text-container {
    min-width: 0;
}

.points {
    font-size: 11px;
    font-style: italic;
    color: #4B5563;
}

.text {
    font-size: 13px;
    color: #4B5563;
}

.removed .text {
    color: #9CA3AF;
    text-decoration: line-through;
}

.note {
    font-size: 11px;
    color: #6B7280;
}

.change-pill {
    flex-shrink: 0;
    font-size: 10px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 6px;
}

.change-pill.red { background-color: #FEE2E2; color: #B91C1C; }
.change-pill.green { background-color: #DCFCE7; color: #047857; }
.change-pill.gray { background-color: #F3F4F6; color: #4B5563; }

.keep-button {
    flex-shrink: 0;
    font-size: 11px;
    font-weight: 600;
    color: #3B5BDB;
    background-color: white;
    border: 1px solid #D1D5DB;
    border-radius: 6px;
    padding: 2px 8px;
}
</style>
