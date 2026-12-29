<template>
    <span class="plate-thumb" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.45)}px` }">
        <img v-if="food && food.thumbURL && !failed" :src="food.thumbURL" alt="" @error="failed = true" />
        <span v-else class="initial">{{ initial }}</span>
    </span>
</template>

<script>
/* A food's photo in the plate sheet, or its first letter when it has none */
export default {
    name: 'PlateThumb',
    props: {
        food: Object,
        size: { type: Number, default: 28 }
    },
    data: function () {
        return { failed: false }
    },
    computed: {
        initial() {
            return ((this.food && this.food.name) || '?').trim().charAt(0).toUpperCase();
        }
    },
    watch: {
        food() { this.failed = false; }
    }
}
</script>

<style scoped>
.plate-thumb {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    border-radius: 50%;
    overflow: hidden;
    background-color: #ECEAE3;
    color: #55584F;
    font-weight: 600;
}

.plate-thumb img {
    width: 100%;
    height: 100%;
    object-fit: cover;
}
</style>
