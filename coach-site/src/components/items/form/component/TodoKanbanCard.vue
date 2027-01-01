<template>
    <div v-if="todo" class="kanban-card d-flex flex-row">
        <!-- Accent: the item type's color -->
        <span class="accent"></span>
        <span class="text">{{ todo.text }}</span>
        <span class="id">{{ todo.id }}</span>
    </div>
</template>

<script>
export default {
    name: "TodoKanbanCard",
    props: {
        id: Number
    },
    data: function() {
        return {
            todoStore: null
        }
    },
    created: async function() {
        let todoStore = await import(`@/store/todoStore`);
        this.todoStore = todoStore.useTodoStore();
    },
    computed: {
        todo() {
            if (this.todoStore) {
                return this.todoStore.getItem(this.id);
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
    background-color: var(--task-color);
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
