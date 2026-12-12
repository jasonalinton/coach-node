/* Highlights search words inside an element, using the CSS Custom Highlight API: the matches are styled with
 * ::highlight(blurb-search) (see App.vue) without changing the DOM, so it can't interfere with Vue's rendering.
 * Browsers without the API simply show no highlight.
 *
 * Usage: v-search-highlight="['word', 'other']" (an empty list or null clears it). Elements inside it with a
 * data-no-highlight attribute are skipped. */

const HIGHLIGHT_NAME = 'blurb-search';
const isSupported = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined';

let highlight;
function getHighlight() {
    if (!highlight) {
        highlight = new Highlight();
        CSS.highlights.set(HIGHLIGHT_NAME, highlight);
    }
    return highlight;
}

function normalizeTerms(terms) {
    return [...new Set((terms || []).map(x => String(x).toLowerCase()).filter(x => x.length > 0))];
}

function clearRanges(el) {
    let state = el.__searchHighlight;
    if (!state) return;
    state.ranges.forEach(range => highlight && highlight.delete(range));
    state.ranges = [];
}

function apply(el) {
    let state = el.__searchHighlight;
    clearRanges(el);
    if (state.terms.length == 0) return;

    let walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
            let parent = node.parentElement;
            if (parent && parent.closest('[data-no-highlight]')) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
        }
    });

    let target = getHighlight();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        let text = node.nodeValue.toLowerCase();
        // toLowerCase can change the length of some characters; skip those nodes rather than mis-place ranges
        if (text.length != node.nodeValue.length) continue;
        for (let term of state.terms) {
            for (let index = text.indexOf(term); index >= 0; index = text.indexOf(term, index + term.length)) {
                let range = new Range();
                range.setStart(node, index);
                range.setEnd(node, index + term.length);
                target.add(range);
                state.ranges.push(range);
            }
        }
    }
}

/* Re-applies after the content changes, e.g. when a child component renders or a socket update arrives */
function scheduleApply(el) {
    let state = el.__searchHighlight;
    if (state.isScheduled) return;
    state.isScheduled = true;
    requestAnimationFrame(() => {
        state.isScheduled = false;
        if (el.__searchHighlight) apply(el);
    });
}

export const vSearchHighlight = {
    mounted(el, binding) {
        if (!isSupported) return;
        el.__searchHighlight = { terms: normalizeTerms(binding.value), ranges: [], isScheduled: false };
        el.__searchHighlight.observer = new MutationObserver(() => scheduleApply(el));
        el.__searchHighlight.observer.observe(el, { childList: true, subtree: true, characterData: true });
        scheduleApply(el);
    },
    updated(el, binding) {
        if (!isSupported || !el.__searchHighlight) return;
        el.__searchHighlight.terms = normalizeTerms(binding.value);
        scheduleApply(el);
    },
    beforeUnmount(el) {
        if (!isSupported || !el.__searchHighlight) return;
        el.__searchHighlight.observer.disconnect();
        clearRanges(el);
        delete el.__searchHighlight;
    }
};
