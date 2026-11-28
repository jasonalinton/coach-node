<template>
    <!-- Figma: Blurbs rethink (v4) / Composer (collapsed) -->
    <div v-if="!isWriting" class="composer-rest d-flex align-items-center" role="button" tabindex="0"
         @click="open()" @keydown.enter.prevent="open()">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#3B99FC" stroke-width="1.33"
             stroke-linecap="round"><path d="M3.33 8H12.67M8 3.33V12.67"/></svg>
        <span class="placeholder flex-grow-1">{{ placeholder }}</span>
        <button type="button" class="rest-link d-flex" title="Write a linked blurb" @click.stop="open(true)">
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="#9CA3AF" stroke-width="1"
                 stroke-linecap="round" stroke-linejoin="round" v-html="LINK_KINDS.other.icon"></svg>
        </button>
    </div>

    <!-- Figma: Blurbs rethink (v4) / Composer (open) -->
    <div v-else class="composer-wrapper">
        <div class="composer-writing d-flex flex-column" @keydown.capture="onKeydown">
            <input ref="title" v-model.trim="title" class="title-input" type="text"
                   placeholder="Title (optional)" spellcheck="true" />
            <EditorJS ref="editor" class="editor" v-model="json" placeholder="Write something…" />
            <div class="separator"></div>
            <div class="footer d-flex align-items-start">
                <div class="linked d-flex flex-wrap align-items-center">
                    <BlurbLinkChip v-for="mapping in mappings" :key="mappingKey(mapping)" :mapping="mapping"
                                   :stores="stores" removable @remove="toggleMapping(mapping)" />
                    <button ref="linkButton" type="button" class="add-link d-flex align-items-center"
                            :class="{ active: isLinking }" @click="isLinking = !isLinking">
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor"
                             stroke-width="1" stroke-linecap="round" stroke-linejoin="round"
                             v-html="LINK_KINDS.other.icon"></svg>
                        Link
                    </button>
                </div>
                <div class="actions d-flex align-items-center">
                    <button type="button" class="cancel" @click="close">Cancel</button>
                    <button type="button" class="save d-flex align-items-center" :disabled="isSaving" @click="submit">
                        Save <span class="shortcut">⌘↵</span>
                    </button>
                </div>
            </div>
            <span v-if="error" class="error">{{ error }}</span>
        </div>
        <BlurbLinkPopover v-if="isLinking" ref="popover" class="popover" :stores="stores" :mappings="mappings"
                          :exclude="exclude" @toggle="toggleMapping" @close="closePopover" />
    </div>
</template>

<script>
import EditorJS from '../../../../controls/input/EditorJS.vue';
import BlurbLinkChip from './BlurbLinkChip.vue';
import BlurbLinkPopover from './BlurbLinkPopover.vue';
import { LINK_KINDS, getBlurbMappings, mappingKey } from './blurbUtility';
import { extractPlainText, legacyTextToOutputData } from '../../../../../../utility/editorjsUtility';

export default {
    name: 'BlurbComposer',
    components: { EditorJS, BlurbLinkChip, BlurbLinkPopover },
    emits: ['close'],
    props: {
        // Editing: the blurb to fill the composer with; it opens straight into writing
        blurb: Object,
        stores: Object,
        // A link kept off the chips and out of the picker, e.g. the item whose form this is
        exclude: Object,
        placeholder: { type: String, default: 'Write a blurb…' },
        // async ({ title, json, text, mappings, originalMappings }) => void
        save: { type: Function, required: true },
    },
    data: function () {
        return {
            LINK_KINDS,
            isWriting: false,
            isLinking: false,
            title: undefined,
            // Editor.js OutputData ({ time, blocks, version }), or null when empty
            json: null,
            mappings: [],
            originalMappings: [],
            isSaving: false,
            error: undefined,
        }
    },
    created() {
        if (!this.blurb) return;
        let json = null;
        try { json = this.blurb.json ? JSON.parse(this.blurb.json) : null; } catch (e) { /* fall back to text */ }
        let mappings = getBlurbMappings(this.blurb).filter(m => !this.isExcluded(m));
        Object.assign(this.$data, {
            isWriting: true,
            title: this.blurb.title,
            json: json ?? legacyTextToOutputData(this.blurb.text),
            mappings,
            originalMappings: [...mappings],
        });
        this.$nextTick(() => this.$refs.editor?.focus());
    },
    beforeUnmount() {
        document.removeEventListener('mousedown', this.onDocumentMousedown);
    },
    watch: {
        isLinking(value) {
            if (value) document.addEventListener('mousedown', this.onDocumentMousedown);
            else document.removeEventListener('mousedown', this.onDocumentMousedown);
        },
    },
    methods: {
        mappingKey,
        isExcluded(mapping) {
            return !!this.exclude && mappingKey(mapping) == mappingKey(this.exclude);
        },
        open(isLinking = false) {
            this.isWriting = true;
            this.isLinking = isLinking;
            if (!isLinking) this.$nextTick(() => this.$refs.title?.focus());
        },
        close() {
            Object.assign(this.$data, {
                isWriting: false, isLinking: false, title: undefined, json: null,
                mappings: [], originalMappings: [], error: undefined,
            });
            this.$emit('close');
        },
        toggleMapping(mapping) {
            let index = this.mappings.findIndex(m => mappingKey(m) == mappingKey(mapping));
            if (index > -1) this.mappings.splice(index, 1);
            else this.mappings.push(mapping);
        },
        closePopover() {
            this.isLinking = false;
            this.$refs.linkButton?.focus();
        },
        onDocumentMousedown(event) {
            let popover = this.$refs.popover?.$el;
            if (popover?.contains(event.target) || this.$refs.linkButton?.contains(event.target)) return;
            this.isLinking = false;
        },
        // Capture phase, so ⌘↵ saves before Editor.js turns the Enter into a new block
        onKeydown(event) {
            if (event.key == 'Enter' && (event.metaKey || event.ctrlKey)) {
                event.preventDefault();
                event.stopPropagation();
                this.submit();
            } else if (event.key == 'Escape' && !extractPlainText(this.json).trim() && !this.title) {
                // Only an empty draft closes on Escape; Editor.js also uses Escape to dismiss its popovers
                this.close();
            }
        },
        async submit() {
            if (this.isSaving) return;
            this.isSaving = true;
            this.error = undefined;
            try {
                // onEditorChange is async; flush the latest content before reading it
                await this.$refs.editor?.editor?.isReady;
                let saved = await this.$refs.editor?.editor?.save();
                if (saved) this.json = saved;
                let text = extractPlainText(this.json).trim();
                // Parents skip blurbs with no text, so keep the draft open and say why
                if (!text) {
                    this.error = 'Write something before saving';
                    return;
                }

                await this.save({
                    title: this.title,
                    json: this.json,
                    text,
                    mappings: this.mappings,
                    originalMappings: this.originalMappings,
                });
                this.close();
            } catch (e) {
                this.error = "Couldn't save the blurb. Try again.";
                console.error(e);
            } finally {
                this.isSaving = false;
            }
        },
    },
}
</script>

<style scoped>
.composer-rest {
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid #E5E7EB;
    border-radius: 10px;
    background-color: white;
    cursor: text;
}

.placeholder {
    font-size: 14px;
    line-height: 20px;
    color: #9CA3AF;
    text-align: start;
}

.rest-link {
    padding: 0;
    border: none;
    background: none;
    cursor: pointer;
}

.composer-wrapper {
    position: relative;
}

.composer-writing {
    gap: 10px;
    padding: 12px 14px;
    border: 1px solid rgba(59, 153, 252, .5);
    border-radius: 10px;
    background-color: white;
    box-shadow: 0 4px 12px rgba(0, 0, 0, .06);
}

.title-input {
    padding: 0;
    border: none;
    outline: none;
    font-size: 16px;
    font-weight: 600;
    line-height: 22px;
    color: #1A1C1E;
}

.title-input::placeholder {
    font-weight: 400;
    color: #9CA3AF;
}

.editor {
    min-height: 40px;
    font-size: 14px;
    line-height: 21px;
    color: #3F3F3F;
}

/* The format bar sits under the text, as a small grey pill (Figma: Format bar) */
.editor :deep(.editorjs-wrapper) {
    display: flex;
    flex-direction: column-reverse;
    gap: 10px;
}

.editor :deep(.custom-toolbar) {
    align-self: flex-start;
    gap: 2px;
    padding: 4px;
    margin: 0;
    border: none;
    border-radius: 8px;
    background-color: #F7F8FA;
}

.editor :deep(.tb-btn) {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    color: #6B7280;
}

.editor :deep(.tb-btn svg) {
    width: 14px;
    height: 14px;
}

.editor :deep(.tb-divider--row) {
    height: 18px;
}

.editor :deep(.codex-editor__redactor) {
    padding-bottom: 0 !important;
}

.editor :deep(.ce-paragraph) {
    line-height: 21px;
}

.separator {
    height: 1px;
    background-color: #E5E7EB;
}

.footer {
    gap: 8px;
}

.linked {
    flex: 1 1 auto;
    min-width: 0;
    gap: 6px;
}

.add-link {
    gap: 4px;
    padding: 3px 8px;
    border: 1px dashed #9CA3AF;
    border-radius: 999px;
    background: none;
    font-size: 12px;
    font-weight: 500;
    line-height: 16px;
    color: #6B7280;
}

.add-link.active {
    border-style: solid;
    border-color: #3B99FC;
    background-color: #EAF4FF;
    color: #3B99FC;
}

.actions {
    flex-shrink: 0;
    gap: 4px;
}

.cancel {
    padding: 6px 10px;
    border: none;
    border-radius: 8px;
    background: none;
    font-size: 13px;
    font-weight: 500;
    line-height: 16px;
    color: #6B7280;
}

.cancel:hover {
    background-color: #F7F8FA;
}

.save {
    gap: 6px;
    padding: 6px 14px;
    border: none;
    border-radius: 8px;
    background-color: #3B99FC;
    font-size: 13px;
    font-weight: 600;
    line-height: 16px;
    color: white;
    white-space: nowrap;
}

.save:disabled {
    opacity: .5;
}

.shortcut {
    font-size: 11px;
    font-weight: 400;
    opacity: .75;
}

.error {
    font-size: 13px;
    color: var(--workout-red);
    text-align: start;
}

.popover {
    position: absolute;
    top: calc(100% + 8px);
    left: 0;
    right: 0;
    z-index: 10;
}
</style>
