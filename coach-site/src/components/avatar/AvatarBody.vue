<template>
    <div class="avatar-body w-100 d-flex flex-column">
        <!-- Body map: click the avatar to add an ailment there -->
        <div class="body-map" :class="{ compact: view != 'list' }">
            <div class="avatar" @click="onAvatarClick">
                <img src="/avatar/Avatar (Blue Underwear).jpg" :height="view == 'list' ? 330 : 200" draggable="false"/>
                <template v-for="pin in pins" :key="pin.key">
                    <div class="pin" :class="{ back: pin.isBack, resolved: pin.resolved, draft: pin.draft }"
                         :style="pinStyle(pin)" :title="pin.title"
                         @click.stop="pin.ailment && openLog(pin.ailment)"></div>
                    <div v-if="pin.label" class="pin-label" :class="pin.x < 0.5 ? 'left' : 'right'"
                         :style="labelStyle(pin)" @click.stop="pin.ailment && openLog(pin.ailment)">{{ pin.label }}</div>
                </template>
            </div>
            <div v-if="view == 'list'" class="legend d-flex align-items-center">
                <span class="dot"></span>front <span class="dot back"></span>back
            </div>
            <div v-else class="hint">{{ pins.length ? 'Click the avatar to move the pin' : 'Click the avatar to place a pin' }}</div>
        </div>

        <!-- List -->
        <div v-if="view == 'list'" class="ailments d-flex flex-column">
            <div class="section-head d-flex justify-content-between align-items-center">
                <span>Active ({{ activeAilments.length }})</span>
                <span class="link" @click="openNew()">+ Add</span>
            </div>
            <div v-if="ailmentStore.isLoaded && activeAilments.length == 0" class="empty">
                Nothing hurting. Click the avatar where it hurts to start tracking.
            </div>
            <div v-for="ailment in shownAilments" :key="ailment.id"
                 class="ailment-row d-flex align-items-center" :class="{ resolved: ailment.status == 'resolved' }"
                 @click="openLog(ailment)">
                <div class="badge" :style="{ 'background-color': painColor(latestPain(ailment)) }">{{ latestPain(ailment) ?? '–' }}</div>
                <div class="text d-flex flex-column flex-grow-1">
                    <span class="name" @click.stop="openDetail(ailment)">{{ ailment.name }}</span>
                    <span class="sub">{{ subText(ailment) }}</span>
                </div>
                <span v-if="trend(ailment)" class="trend" :style="{ color: trend(ailment).color }">{{ trend(ailment).text }}</span>
            </div>
            <div class="footer d-flex justify-content-between">
                <span v-if="resolvedAilments.length" class="link" @click="showResolved = !showResolved">
                    {{ showResolved ? 'Hide' : 'Show' }} resolved ({{ resolvedAilments.length }})
                </span>
                <span v-else></span>
                <span v-if="ailmentStore.ailments.length" class="link" @click="openSummary">PT summary →</span>
            </div>
        </div>

        <AilmentForm v-if="view == 'new'" :initial="draft" :position="draftPosition" @saved="view = 'list'" @cancel="view = 'list'"/>
        <AilmentLogForm v-if="view == 'log' && selectedAilment" :key="selectedAilment.id" :ailment="selectedAilment"
                        @saved="view = 'list'" @cancel="view = 'list'" @openDetail="openDetail(selectedAilment)"/>
    </div>
</template>

<script>
import { useAilmentStore } from '../../store/ailmentStore';
import { useAppStore } from '../../store/appStore';
import { painColor, latestPain, painTrend, daysSince, regionFromPoint } from './body/ailmentUtility';
import AilmentForm from './body/AilmentForm.vue';
import AilmentLogForm from './body/AilmentLogForm.vue';

/* Body tab: pain & ailment tracker. Pins on the avatar (solid = front, ring = back), the active list,
   new-ailment and log-today forms. Detail and PT summary open in the item panel */
export default {
    name: 'AvatarBody',
    components: { AilmentForm, AilmentLogForm },
    setup() {
        return {
            ailmentStore: useAilmentStore(),
            appStore: useAppStore()
        };
    },
    data: function () {
        return {
            view: 'list', // list | new | log
            draft: undefined,
            draftPosition: undefined, // { mapX, mapY, name, side } from clicking the avatar while adding
            selectedAilmentID: undefined,
            showResolved: false,
        }
    },
    created: function() {
        if (!this.ailmentStore.isLoaded) this.ailmentStore.fill();
    },
    computed: {
        activeAilments() {
            return this.ailmentStore.activeAilments;
        },
        resolvedAilments() {
            return this.ailmentStore.resolvedAilments;
        },
        shownAilments() {
            return this.showResolved ? [...this.activeAilments, ...this.resolvedAilments] : this.activeAilments;
        },
        selectedAilment() {
            return this.ailmentStore.getAilment(this.selectedAilmentID);
        },
        pins() {
            if (this.view == 'new') {
                return (this.draftPosition)
                    ? [{ key: 'draft', x: this.draftPosition.mapX, y: this.draftPosition.mapY, isBack: false, draft: true }]
                    : [];
            }
            let ailments = this.view == 'log' ? [this.selectedAilment].filter(Boolean) : this.shownAilments;
            return ailments.filter(x => x.mapX != undefined).map(ailment => {
                let pain = latestPain(ailment);
                return {
                    key: ailment.id, ailment, x: ailment.mapX, y: ailment.mapY, isBack: ailment.isBack,
                    resolved: ailment.status == 'resolved', color: painColor(pain),
                    title: `${ailment.name}${pain != undefined ? ` · ${pain}` : ''}`,
                    label: this.view == 'list' ? `${shortName(ailment.name)}${pain != undefined ? ` ${pain}` : ''}` : undefined,
                };
            });
        }
    },
    methods: {
        painColor,
        latestPain,
        onAvatarClick(e) {
            let rect = e.currentTarget.querySelector('img').getBoundingClientRect();
            let x = round((e.clientX - rect.left) / rect.width);
            let y = round((e.clientY - rect.top) / rect.height);
            if (x < 0 || x > 1 || y < 0 || y > 1) return;
            let region = regionFromPoint(x, y);
            let position = { mapX: x, mapY: y, name: region.name, side: region.side };
            if (this.view == 'new') {
                // Adding: move the new ailment's pin (the form keeps a name you've typed)
                this.draftPosition = position;
            } else if (this.view == 'log' && this.selectedAilment) {
                // Logging: place or move this ailment's pin
                let { entries, ...ailment } = this.selectedAilment;
                this.ailmentStore.saveAilment({ ...ailment, mapX: x, mapY: y });
            } else {
                this.openNew(position);
            }
        },
        openNew(initial) {
            this.draft = initial || {};
            this.draftPosition = initial?.mapX != undefined ? initial : undefined;
            this.view = 'new';
        },
        openLog(ailment) {
            this.selectedAilmentID = ailment.id;
            this.view = 'log';
        },
        openDetail(ailment) {
            this.appStore.openAilmentPanel('detail', ailment.id);
        },
        openSummary() {
            this.appStore.openAilmentPanel('summary');
        },
        subText(ailment) {
            let parts = [];
            if (ailment.detail) parts.push(ailment.detail);
            if (ailment.status == 'resolved') parts.push('resolved');
            else if (ailment.startedAt) parts.push(`day ${daysSince(ailment.startedAt)}`);
            return parts.join(' · ');
        },
        trend(ailment) {
            let trend = painTrend(ailment);
            if (!trend) return undefined;
            if (trend.to < trend.from) return { text: `↘ ${trend.from}→${trend.to}`, color: '#2F8F5B' };
            if (trend.to > trend.from) return { text: `↗ ${trend.from}→${trend.to}`, color: '#E5484D' };
            return { text: `→ ${trend.to}`, color: '#6C757D' };
        },
        pinStyle(pin) {
            let style = { left: `${pin.x * 100}%`, top: `${pin.y * 100}%` };
            if (pin.draft) return style;
            return pin.isBack ? { ...style, 'border-color': pin.color } : { ...style, 'background-color': pin.color };
        },
        labelStyle(pin) {
            return { top: `${pin.y * 100}%` };
        }
    },
}

function round(n) {
    return Math.round(n * 10000) / 10000;
}

/* "Right shoulder" -> "R shoulder" so pin labels fit beside the avatar */
function shortName(name) {
    return name.replace(/^Left /i, 'L ').replace(/^Right /i, 'R ');
}
</script>

<style scoped>
.avatar-body {
    padding: 0 14px 24px 0;
    gap: 10px;
    text-align: left;
}
.hint {
    font-size: 11px;
    color: #6C757D;
    margin-top: 4px;
}
.body-map {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
}
.avatar {
    position: relative;
    cursor: crosshair;
    line-height: 0;
}
.body-map.compact img {
    opacity: .55;
}
.pin {
    position: absolute;
    width: 18px;
    height: 18px;
    margin: -9px 0 0 -9px;
    border-radius: 50%;
    border: 2px solid white;
    box-shadow: 0 1px 3px rgba(0, 0, 0, .25);
    cursor: pointer;
}
.pin.back {
    background-color: rgba(255, 255, 255, .6) !important;
    border: 3px dashed;
    box-shadow: none;
}
.pin.resolved {
    opacity: .5;
    filter: grayscale(1);
}
.pin.draft {
    background-color: #3B99FC;
}
.pin-label {
    position: absolute;
    transform: translateY(-50%);
    font-size: 10px;
    font-weight: 500;
    line-height: 14px;
    padding: 1px 5px;
    white-space: nowrap;
    background-color: rgba(255, 255, 255, .92);
    border: 1px solid #E3E8EE;
    border-radius: 4px;
    cursor: pointer;
}
/* Labels sit outside the figure, on the side their pin is on */
.pin-label.right {
    left: calc(100% + 4px);
}
.pin-label.left {
    right: calc(100% + 4px);
}
.legend {
    align-self: flex-start;
    gap: 4px;
    font-size: 10px;
    color: #6C757D;
}
.legend .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #6C757D;
}
.legend .dot.back {
    background-color: transparent;
    border: 1.5px dashed #6C757D;
    margin-left: 4px;
}
.section-head {
    font-size: 13px;
    font-weight: 600;
}
.link {
    font-size: 12px;
    font-weight: 500;
    color: #3B99FC;
    cursor: pointer;
}
.empty {
    font-size: 12px;
    color: #6C757D;
    padding: 6px 0;
}
.ailment-row {
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid #E3E8EE;
    cursor: pointer;
}
.ailment-row:hover {
    background-color: #F8F9FA;
}
.ailment-row.resolved {
    opacity: .6;
}
.badge {
    width: 26px;
    height: 26px;
    flex-shrink: 0;
    border-radius: 13px;
    color: white;
    font-size: 12px;
    font-weight: 700;
    line-height: 26px;
    text-align: center;
    padding: 0;
}
.text {
    min-width: 0;
}
.name {
    font-size: 13px;
    font-weight: 500;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.name:hover {
    text-decoration: underline;
}
.sub {
    font-size: 11px;
    color: #6C757D;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.trend {
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
}
.footer {
    margin-top: 4px;
}
</style>
