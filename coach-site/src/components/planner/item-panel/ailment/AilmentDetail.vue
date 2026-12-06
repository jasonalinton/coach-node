<template>
    <div v-if="ailment" class="ailment-detail d-flex flex-column">
        <AilmentForm v-if="isEditing" :initial="ailment" @saved="isEditing = false" @cancel="isEditing = false"/>
        <template v-else>
            <div class="header d-flex flex-column">
                <div class="d-flex align-items-center gap-2">
                    <span class="title">{{ ailment.name }}</span>
                    <span class="status" :class="ailment.status">{{ statusText }}</span>
                    <span class="flex-grow-1"></span>
                    <span class="link" @click="isEditing = true">Edit</span>
                    <span class="link danger" @click="deleteAilment">Delete</span>
                </div>
                <span class="sub">{{ subText }}</span>
                <span v-if="ailment.howItHappened" class="how">How it happened: {{ ailment.howItHappened }}</span>
                <span v-if="doingText(ailment)" class="how">Doing when it happened: {{ doingText(ailment) }}</span>
            </div>

            <!-- Related ailments -->
            <template v-if="ailment.links.length || otherAilments.length">
                <div class="d-flex justify-content-between align-items-center">
                    <span class="section">Related</span>
                    <span v-if="otherAilments.length" class="link" @click="toggleLinking">{{ isLinking ? 'Close' : '+ Link' }}</span>
                </div>
                <div v-if="isLinking" class="link-form d-flex flex-column">
                    <TagChips :options="AILMENT.LINK_TYPES" v-model="newLink.type" required/>
                    <select class="textbox select" v-model="newLink.idLinkedAilment">
                        <option :value="undefined" disabled>Pick an ailment</option>
                        <option v-for="other in otherAilments" :key="other.id" :value="other.id">
                            {{ other.name }}{{ other.status == 'resolved' ? ' (resolved)' : '' }}
                        </option>
                    </select>
                    <div class="d-flex justify-content-end gap-1">
                        <button type="button" class="form-btn outline" @click="isLinking = false">Cancel</button>
                        <button type="button" class="form-btn primary" :disabled="!newLink.idLinkedAilment" @click="saveLink">Link</button>
                    </div>
                </div>
                <div v-for="link in ailment.links" :key="link.id" class="related d-flex align-items-center">
                    <span class="related-label">{{ linkLabel(link) }}</span>
                    <span class="link related-name" @click="appStore.openAilmentPanel('detail', link.linkedAilmentID)">{{ linkedName(link) }}</span>
                    <span class="flex-grow-1"></span>
                    <img class="icon-button delete" src="/icon/delete-dark.png" width="14" height="14" title="Remove link"
                         @click="removeLink(link)"/>
                </div>
                <span v-if="!ailment.links.length && !isLinking" class="sub">Not linked to other ailments.</span>
            </template>

            <div v-if="stats" class="stats d-flex">
                <div class="stat"><span class="big" :style="{ color: stats.trendColor }">{{ stats.firstAvg }} → {{ stats.lastAvg }}</span><span class="small">1st week → last 7 days</span></div>
                <div class="stat"><span class="big">{{ stats.flareUps }}</span><span class="small">flare-ups</span></div>
                <div class="stat"><span class="big">{{ stats.topTrigger || '–' }}</span><span class="small">top trigger</span></div>
            </div>

            <template v-if="painCount > 0">
                <span class="section">Pain over time</span>
                <PainChart :entries="ailment.entries"/>
            </template>

            <!-- PT exercises: days done counted from logged sets -->
            <div class="d-flex justify-content-between align-items-center">
                <span class="section">PT exercises</span>
                <span class="link" @click="isAddingExercise = !isAddingExercise; editingExerciseID = undefined">{{ isAddingExercise ? 'Close' : '+ Add' }}</span>
            </div>
            <AilmentExerciseForm v-if="isAddingExercise" :ailmentID="ailment.id"
                                 @saved="isAddingExercise = false" @cancel="isAddingExercise = false"/>
            <template v-for="exercise in shownExercises" :key="exercise.id">
                <AilmentExerciseForm v-if="editingExerciseID == exercise.id" :ailmentID="ailment.id" :initial="exercise"
                                     @saved="editingExerciseID = undefined" @cancel="editingExerciseID = undefined"/>
                <div v-else class="pt-exercise d-flex align-items-center" :class="{ stopped: exercise.stoppedAt }"
                     title="Click to edit" @click="editingExerciseID = exercise.id; isAddingExercise = false">
                    <div class="d-flex flex-column flex-grow-1 pt-text">
                        <span class="pt-name">{{ exerciseName(exercise.idExercise) }}</span>
                        <span class="sub">{{ exerciseSubText(exercise) }}</span>
                    </div>
                    <template v-if="!exercise.stoppedAt">
                        <div class="week d-flex" title="Last 7 days (from logged sets)">
                            <span v-for="day in lastSevenDays(exercise)" :key="day.date" class="day" :class="{ done: day.done }"
                                  :title="`${day.label}: ${day.done ? 'done' : 'not logged'}`"></span>
                        </div>
                        <span class="pt-count">{{ lastSevenDays(exercise).filter(x => x.done).length }}/7 days</span>
                    </template>
                    <span v-else class="sub">{{ exercise.loggedDates.length }} days done</span>
                </div>
            </template>
            <span v-if="!ailment.exercises.length && !isAddingExercise" class="sub">No PT exercises yet. Add the ones your PT gave you; days are counted from the sets you log.</span>
            <span v-if="stoppedExercises.length" class="link" @click="showStopped = !showStopped">
                {{ showStopped ? 'Hide' : 'Show' }} stopped ({{ stoppedExercises.length }})
            </span>

            <div class="d-flex justify-content-between align-items-center">
                <span class="section">Log</span>
                <div class="d-flex gap-3">
                    <span class="link" title="A time this spot felt off before the ailment started"
                          @click="isAddingEarlier = !isAddingEarlier; isLogging = false">{{ isAddingEarlier ? 'Close' : '+ Earlier time' }}</span>
                    <span class="link" @click="isLogging = !isLogging; isAddingEarlier = false">{{ isLogging ? 'Close' : '+ Log today' }}</span>
                </div>
            </div>
            <AilmentLogForm v-if="isLogging" :ailment="ailment" @saved="isLogging = false" @cancel="isLogging = false"/>
            <AilmentLogForm v-if="isAddingEarlier" class="entry-edit" :ailment="ailment" earlier
                            @saved="isAddingEarlier = false" @cancel="isAddingEarlier = false"/>
            <template v-for="entry in shownEntries" :key="entry.id">
            <AilmentLogForm v-if="editingEntryID == entry.id" class="entry-edit" :ailment="ailment" :editEntry="entry"
                            @saved="editingEntryID = undefined" @cancel="editingEntryID = undefined" @deleted="editingEntryID = undefined"/>
            <div v-else class="entry d-flex" title="Click to edit" @click="editingEntryID = entry.id">
                <div class="badge" :style="{ 'background-color': painColor(entry.pain) }">{{ entry.pain ?? '–' }}</div>
                <div class="d-flex flex-column flex-grow-1">
                    <div class="d-flex align-items-baseline gap-2">
                        <span class="date">{{ formatEntryDate(entry.dateTime) }}{{ entry.isPTVisit ? ' · PT visit' : '' }}</span>
                        <span v-if="entry.idIteration" class="earlier-tag" title="A time this spot felt off before the ailment started">Earlier</span>
                        <span class="tags">{{ tagText(entry) }}</span>
                    </div>
                    <span v-if="entry.note" class="note">{{ entry.note }}</span>
                </div>
                <img class="icon-button delete" src="/icon/delete-dark.png" width="14" height="14" title="Delete entry"
                     @click.stop="deleteEntry(entry)"/>
            </div>
            </template>
            <span v-if="ailment.entries.length == 0" class="sub">No check-ins yet.</span>
            <span v-if="ailment.entries.length > shownCount" class="link" @click="showAll = true">Show all {{ ailment.entries.length }} entries</span>
        </template>
    </div>
    <div v-else class="sub">That ailment no longer exists.</div>
</template>

<script>
import { useAilmentStore } from '../../../../store/ailmentStore';
import { useAppStore } from '../../../../store/appStore';
import { useWorkoutStore } from '../../../../store/workoutStore';
import { AILMENT } from '../../../../model/constants';
import { painColor, painEntries, daysSince, formatEntryDate } from '../../../avatar/body/ailmentUtility';
import AilmentForm from '../../../avatar/body/AilmentForm.vue';
import AilmentLogForm from '../../../avatar/body/AilmentLogForm.vue';
import TagChips from '../../../avatar/body/TagChips.vue';
import AilmentExerciseForm from './AilmentExerciseForm.vue';
import PainChart from './PainChart.vue';

/* One ailment: what happened, how pain has changed, and every check-in (newest first) */
export default {
    name: 'AilmentDetail',
    components: { AilmentForm, AilmentLogForm, PainChart, TagChips, AilmentExerciseForm },
    props: {
        ailmentID: Number,
    },
    setup() {
        return {
            ailmentStore: useAilmentStore(),
            appStore: useAppStore(),
            workoutStore: useWorkoutStore()
        };
    },
    created: function() {
        if (!this.workoutStore.exercises.length) this.workoutStore.getExercises(true);
    },
    data: function () {
        return {
            isEditing: false,
            AILMENT,
            isLogging: false,
            isAddingEarlier: false,
            isLinking: false,
            isAddingExercise: false,
            editingExerciseID: undefined,
            showStopped: false,
            newLink: { type: 'continues', idLinkedAilment: undefined },
            editingEntryID: undefined,
            showAll: false,
            shownCount: 5,
        }
    },
    computed: {
        ailment() {
            return this.ailmentStore.getAilment(this.ailmentID);
        },
        statusText() {
            return AILMENT.STATUSES.find(x => x.value == this.ailment.status)?.text;
        },
        subText() {
            let a = this.ailment;
            let parts = [a.detail, a.type, a.side ? AILMENT.SIDES.find(x => x.value == a.side)?.text : undefined, a.isBack ? 'back' : 'front'];
            if (a.startedAt) parts.push(`started ${a.startedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} (day ${daysSince(a.startedAt)})`);
            if (a.resolvedAt) parts.push(`resolved ${a.resolvedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`);
            return parts.filter(Boolean).join(' · ');
        },
        stoppedExercises() {
            return this.ailment.exercises.filter(x => x.stoppedAt);
        },
        shownExercises() {
            let active = this.ailment.exercises.filter(x => !x.stoppedAt);
            return this.showStopped ? [...active, ...this.stoppedExercises] : active;
        },
        otherAilments() {
            let linked = this.ailment.links.map(x => x.linkedAilmentID);
            return this.ailmentStore.ailments.filter(x => x.id != this.ailment.id && !linked.includes(x.id));
        },
        painCount() {
            return painEntries(this.ailment).length;
        },
        shownEntries() {
            let entries = [...this.ailment.entries].reverse();
            return this.showAll ? entries : entries.slice(0, this.shownCount);
        },
        stats() {
            // Earlier times (before the ailment started) don't count toward how it's changed
            let entries = painEntries(this.ailment).filter(x => !x.idIteration);
            if (entries.length < 2) return undefined;
            let first = new Date(entries[0].dateTime).getTime();
            let last = new Date(entries[entries.length - 1].dateTime).getTime();
            let week = 7 * 24 * 3600e3;
            let firstAvg = average(entries.filter(x => new Date(x.dateTime).getTime() < first + week).map(x => x.pain));
            let lastAvg = average(entries.filter(x => new Date(x.dateTime).getTime() > last - week).map(x => x.pain));
            // A flare-up: pain up 2 or more since the check-in before
            let flareUps = entries.filter((x, i) => i > 0 && x.pain - entries[i - 1].pain >= 2).length;
            return {
                firstAvg, lastAvg, flareUps,
                trendColor: lastAvg < firstAvg ? '#2F8F5B' : lastAvg > firstAvg ? '#E5484D' : '#212529',
                topTrigger: topTag(this.ailment.entries.flatMap(x => x.worseWith)),
            };
        }
    },
    methods: {
        painColor,
        formatEntryDate,
        tagText(entry) {
            let parts = [...entry.feels];
            if (entry.worseWith.length) parts.push(`worse: ${entry.worseWith.join(', ').toLowerCase()}`);
            if (entry.helped.length) parts.push(`helped: ${entry.helped.join(', ').toLowerCase()}`);
            let flaredBy = this.doingText(entry);
            if (flaredBy) parts.push(`flared up by: ${flaredBy}`);
            return parts.join(' · ');
        },
        /* "Exercise · dance move", either one, or "" */
        doingText(item) {
            let exercise = item.idExercise ? this.workoutStore.getExercise(item.idExercise)?.name : undefined;
            return [exercise, item.danceMove].filter(Boolean).join(' · ');
        },
        exerciseName(id) {
            return this.workoutStore.getExercise(id)?.name || 'Exercise';
        },
        exerciseSubText(exercise) {
            let parts = [exercise.prescription, exercise.frequency];
            if (exercise.stoppedAt) parts.push(`stopped ${exercise.stoppedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`);
            else parts.push(`since ${exercise.startedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`);
            return parts.filter(Boolean).join(' · ');
        },
        /* Today and the 6 days before it, and whether a set was logged on each */
        lastSevenDays(exercise) {
            let days = [];
            for (let i = 6; i >= 0; i--) {
                let date = new Date();
                date.setDate(date.getDate() - i);
                let key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
                days.push({ date: key, done: exercise.loggedDates.includes(key), label: date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) });
            }
            return days;
        },
        linkLabel(link) {
            if (link.type == 'connected') return 'Possibly connected to';
            return link.direction == 'from' ? 'Continues from' : 'Continued as';
        },
        linkedName(link) {
            let other = this.ailmentStore.getAilment(link.linkedAilmentID);
            return other ? `${other.name}${other.status == 'resolved' ? ' (resolved)' : ''}` : 'Unknown';
        },
        toggleLinking() {
            this.isLinking = !this.isLinking;
            this.newLink = { type: 'continues', idLinkedAilment: undefined };
        },
        async saveLink() {
            if (await this.ailmentStore.saveLink(this.ailment.id, this.newLink.idLinkedAilment, this.newLink.type)) this.isLinking = false;
        },
        removeLink(link) {
            if (confirm(`Remove the link to ${this.linkedName(link)}?`)) this.ailmentStore.deleteLink(link.id);
        },
        deleteEntry(entry) {
            let what = entry.idIteration ? 'this earlier time (and its task)' : 'this check-in';
            if (confirm(`Delete ${what}?`)) this.ailmentStore.deleteEntry(entry.id);
        },
        async deleteAilment() {
            if (!confirm(`Delete ${this.ailment.name} and all its check-ins? Mark it Resolved instead to keep its history.`)) return;
            if (await this.ailmentStore.deleteAilment(this.ailment.id)) this.appStore.openAilmentPanel('summary');
        }
    },
    watch: {
        ailmentID() {
            this.isEditing = false;
            this.isLogging = false;
            this.isAddingEarlier = false;
            this.isLinking = false;
            this.isAddingExercise = false;
            this.editingExerciseID = undefined;
            this.showStopped = false;
            this.editingEntryID = undefined;
            this.showAll = false;
        }
    }
}

function average(values) {
    return values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length * 10) / 10 : '–';
}

function topTag(tags) {
    let counts = {};
    tags.forEach(t => counts[t] = (counts[t] || 0) + 1);
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
}
</script>

<style scoped>
.ailment-detail {
    gap: 14px;
}
.title {
    font-size: 20px;
    font-weight: 600;
}
.status {
    font-size: 11px;
    font-weight: 600;
    padding: 2px 7px;
    border-radius: 4px;
    background-color: #F1F3F5;
    color: #495057;
}
.status.improving, .status.resolved {
    background-color: #E3F5EA;
    color: #2F8F5B;
}
.status.worse {
    background-color: #FDECEC;
    color: #C93C40;
}
.sub {
    font-size: 12px;
    color: #6C757D;
}
.how {
    font-size: 12px;
    color: #495057;
}
.link {
    font-size: 12px;
    font-weight: 500;
    color: #3B99FC;
    cursor: pointer;
}
.link.danger {
    color: #DC3545;
}
.stats {
    gap: 6px;
}
.stat {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    padding: 8px 10px;
    border-radius: 6px;
    background-color: #F8F9FA;
}
.stat .big {
    font-size: 17px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.stat .small {
    font-size: 11px;
    color: #6C757D;
}
.section {
    font-size: 13px;
    font-weight: 600;
}
.entry {
    gap: 10px;
    padding: 8px 0;
    border-bottom: 1px solid #E3E8EE;
    cursor: pointer;
}
.entry:hover {
    background-color: #F8F9FA;
}
.entry-edit {
    padding: 10px 0;
    border-bottom: 1px solid #E3E8EE;
}
.badge {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
    border-radius: 12px;
    color: white;
    font-size: 11px;
    font-weight: 700;
    line-height: 24px;
    text-align: center;
    padding: 0;
}
.date {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
}
.tags {
    font-size: 11px;
    color: #6C757D;
}
.note {
    font-size: 12px;
    color: #495057;
    white-space: pre-wrap;
}
.pt-exercise {
    gap: 10px;
    padding: 6px 0;
    border-bottom: 1px solid #E3E8EE;
    cursor: pointer;
}
.pt-exercise:hover {
    background-color: #F8F9FA;
}
.pt-exercise.stopped {
    opacity: .6;
}
.pt-text {
    min-width: 0;
}
.pt-name {
    font-size: 13px;
    font-weight: 500;
}
.week {
    gap: 2px;
}
.day {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    background-color: #E9ECEF;
}
.day.done {
    background-color: #3B99FC;
}
.pt-count {
    font-size: 11px;
    color: #6C757D;
    white-space: nowrap;
}
.earlier-tag {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 4px;
    background-color: #F1F3F5;
    color: #6C757D;
}
.link-form {
    gap: 8px;
    padding: 10px;
    border-radius: 6px;
    background-color: #F8F9FA;
}
.link-form .select {
    border: 1px solid rgba(0, 0, 0, .12) !important;
    border-radius: 4px;
    padding: 0 6px;
}
.related {
    gap: 6px;
    font-size: 13px;
}
.related-label {
    color: #6C757D;
}
.related-name {
    font-size: 13px;
}
.related:hover .delete {
    visibility: visible;
}
.delete {
    visibility: hidden;
    cursor: pointer;
    margin-top: 4px;
}
.entry:hover .delete {
    visibility: visible;
}
</style>
