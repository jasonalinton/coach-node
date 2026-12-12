<template>
    <div class="blog-timeline px-3">
        <div class="d-flex flex-column py-4 gap-4">
            <BlurbSearch @results="onSearchResults" />
            <!-- Button - New Post -->
            <button v-if="!newPost.isShown" type="button" class="btn btn-primary" 
                    @click="onNewPost">
                    New Post
            </button>
            <!-- New Post -->
            <BlurbForm v-else-if="newPost.isShown" :datetime="newPost.datetime"
                       @saved="onBlurbSaved" @cancel="cancelBlurb"/>
            <BlurbCard v-for="blurbID in blurbIDs" :key="blurbID" :idBlurb="blurbID" :highlightTerms="searchTerms"
                       class="blurb d-flex flex-column" />
        </div>
    </div>
</template>

<script>
import { usePlannerStore } from '@/store/plannerStore'
import { useUniversalStore } from '@/store/universalStore'
import { useIterationStore } from '@/store/iterationStore'
import { TIMEFRAME } from '../../model/constants'
import { toLongDateString, toShortTimeString, formatInputDateTime, getTimeframeEndpoints, today } from '../../../utility/timeUtility'
import { sortDateDesc } from '../../../utility'
import BlurbCard from './BlurbTimelineCard.vue'
import BlurbForm from './BlurbForm.vue'
import BlurbSearch from './BlurbSearch.vue'

export default {
    name: 'BlogTimeline',
    components: { BlurbCard, BlurbForm, BlurbSearch },
    props: {

    },
    data: function () {
        return {
            plannerStore: undefined,
            universalStore: undefined,
            iterationStore: undefined,
            requestedIterationIDs: new Set(),
            blurbs: [],
            searchIDs: null, // the search's matches; null when not searching
            searchTerms: [], // the searched words, highlighted on the cards
            searchAddedIDs: new Set(), // blurbs only the search loaded, hidden again once it's cleared
            newPost: {
                isShown: false,
                datetime: undefined
            }
        }
    },
    created: async function() {
        this.plannerStore = usePlannerStore();
        this.universalStore = useUniversalStore();
        this.iterationStore = useIterationStore();

        // this.initBlurbs();
        this.universalStore.getBlurbs(TIMEFRAME.MONTH, this.selectedDate);
    },
    computed: {
        selectedDate() {
            return (this.plannerStore) ? this.plannerStore.selectedDate : today();
        },
        blurbIDs() {
            let blurbs = [];
            if (this.universalStore) {
                // Thread entries show inside their thread's card, not as cards of their own
                blurbs = this.universalStore.blurbs.filter(x => !x.idPrevious);
                // While searching, show the matches (from any date) instead of the month
                if (this.searchIDs) {
                    let searchIDs = new Set(this.searchIDs);
                    blurbs = blurbs.filter(x => searchIDs.has(x.id));
                } else {
                    blurbs = blurbs.filter(x => !this.isLoadedOnlyBySearch(x));
                }
                blurbs = sortDateDesc(blurbs, 'datetime');
            }
            return blurbs.map(x => x.id);
        }
    },
    methods: {
        initBlurbs,
        fetchBlurbIterations,
        onNewPost,
        onBlurbSaved,
        cancelBlurb,
        onSearchResults(ids, addedIDs, terms) {
            this.searchIDs = ids;
            this.searchTerms = ids ? (terms || []) : [];
            (addedIDs || []).forEach(id => this.searchAddedIDs.add(id));
        },
        /* A blurb the search brought in from another month: not part of the timeline once the search is cleared */
        isLoadedOnlyBySearch(blurb) {
            if (!this.searchAddedIDs.has(blurb.id)) return false;
            let { start, end } = getTimeframeEndpoints(TIMEFRAME.MONTH, this.selectedDate);
            let time = (new Date(blurb.datetime)).getTime();
            return time < start || time > end;
        }
    },
    watch: {
        selectedDate() {
            this.initBlurbs();
        },
        blurbIDs() {
            this.fetchBlurbIterations();
        }
    }
}

/* Fetch the iterations the blurb cards show, in one request, instead of one GetIteration per card lookup.
 * Skips iterations already loaded (e.g. by GetIterationsInRange) or already requested. */
function fetchBlurbIterations() {
    if (!this.universalStore || !this.iterationStore) return;

    let ids = [...new Set(this.universalStore.blurbs
        .flatMap(blurb => (blurb.iterationIDs || []).map(x => x.id)))];
    let loadedIDs = new Set(this.iterationStore.getLoadedIterationsWithIDs(ids).map(x => x.id));
    let missingIDs = ids.filter(id => !loadedIDs.has(id) && !this.requestedIterationIDs.has(id));
    if (missingIDs.length == 0) return;

    missingIDs.forEach(id => this.requestedIterationIDs.add(id));
    this.iterationStore.getIterationsWithIDs(missingIDs);
}

async function initBlurbs() {
    let blurbs = await this.universalStore.getBlurbs(TIMEFRAME.MONTH, this.selectedDate);

    // let {start, end} = getTimeframeEndpoints(TIMEFRAME.MONTH, this.selectedDate);

    blurbs = sortDateDesc(blurbs, 'datetime');

    blurbs.forEach(blurb => {
        let blurb_new = {
            id: blurb.id,
            date: toLongDateString(blurb.datetime),
            time: toShortTimeString(blurb.datetime),
            title:blurb.title,
            text: blurb.text,
            tags: []
        };
        this.blurbs.push(blurb_new);
    });
}

function onNewPost() {
    this.newPost.datetime = formatInputDateTime();
    this.newPost.isShown = true;
}

function onBlurbSaved() {
    this.newPost.isShown = false;
}

function cancelBlurb() {
    this.newPost.isShown = false;
}

</script>

<style scoped>
.blog-timeline {
    background-color: #F5F5F5;
}
</style>