<template>
    <div v-if="goal" class="kanban-card d-flex flex-row">
        <!-- Accent: the item type's color -->
        <span class="accent"></span>
        <span class="text">{{ goal.text }}</span>
        <span class="id">{{ goal.id }}</span>
    </div>
</template>

<script>
export default {
    name: "GoalKanbanCard",
    props: {
        id: Number
    },
    data: function() {
        return {
            goalStore: null
        }
    },
    created: async function() {
        let goalStore = await import(`@/store/goalStore`);
        this.goalStore = goalStore.useGoalStore();
    },
    computed: {
        goal() {
            if (this.goalStore) {
                return this.goalStore.getItem(this.id);
            }
            return null;
        }
    }
}
</script>

<style scoped>
.kanban-card {
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px 12px 10px;
    background-color: var(--background-color);
    border: 1px solid #E0E0E0;
    border-radius: 8px;
    box-shadow: 0px 1px 2px rgba(0, 0, 0, 0.08);
}

.accent {
    align-self: stretch;
    width: 3px;
    flex-shrink: 0;
    border-radius: 2px;
    background-color: var(--goal-color);
}

.text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 14px;
    font-weight: 500;
    line-height: 19px;
    color: #1F2937;
}

.id {
    flex-shrink: 0;
    padding-top: 2px;
    margin-left: 2px;
    font-size: 11px;
    line-height: 15px;
    color: #ADB5BD;
}
</style>
