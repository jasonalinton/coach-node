<template>
    <div class="toolbar d-flex flex-row align-items-center">
      <div class="search d-flex align-items-center" :class="{ active: searchTerm }">
          <svg width="14" height="14" viewBox="0 0 14 14">
              <circle cx="6" cy="6" r="4.3" fill="none" stroke="#6C757D" stroke-width="1.5"/>
              <path d="M9.3 9.3l3.2 3.2" stroke="#6C757D" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
          <input type="text" :placeholder="`Search ${itemType}s`" v-model="searchTerm"
                 @keydown.esc="searchTerm = ''" />
          <span v-if="searchTerm && counts" class="match-count">{{ counts.shown }} of {{ counts.total }}</span>
          <button v-if="searchTerm" type="button" class="clear-btn" @click="searchTerm = ''" aria-label="Clear search">×</button>
      </div>
      <div class="flex-grow-1"></div>
      <div class="view-menu" ref="viewMenu">
          <button class="view-btn d-flex align-items-center" :class="{ open: showViewMenu }" type="button"
                  @click="showViewMenu = !showViewMenu">
              <span>View</span>
              <span class="muted">· Sort: {{ sortBy }}</span>
              <svg width="10" height="10" viewBox="0 0 10 10">
                  <path d="M2 3.5l3 3 3-3" fill="none" stroke="#6C757D" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
          </button>
          <!-- v-show, not v-if: ItemTableColumnOptions emits the selected columns when it's created -->
          <div v-show="showViewMenu" class="view-popover">
              <div class="section-label">Sort by</div>
              <div class="segmented d-flex">
                  <button v-for="option in sortOptions" :key="option.id" type="button"
                          :class="{ selected: sortBy == option.text }"
                          @click="sortBy = option.text">{{ option.text }}</button>
              </div>
              <div class="section-label">Columns</div>
              <ItemTableColumnOptions :itemType="itemType"
                                      @setColumns="$emit('setColumns', $event)">
              </ItemTableColumnOptions>
          </div>
      </div>
      <button class="new-btn d-flex align-items-center" type="button" @click="$emit('addItem', itemType)">
          <svg width="10" height="10" viewBox="0 0 10 10">
              <path d="M5 0.5v9M0.5 5h9" stroke="#FFFFFF" stroke-width="1.8"/>
          </svg>
          <span>New {{ itemType }}</span>
      </button>
  </div>
  </template>

  <script>
import ItemTableColumnOptions from '../component/ItemTableColumnOptions.vue'

  let sortOptions = [
      {
          id: 1,
          text: "None"
      },
      {
          id: 2,
          text: "Metric"
      },
      {
          id: 3,
          text: "Timeframe"
      },
      {
          id: 4,
          text: "Type"
      },
  ]

  export default {
      components: { ItemTableColumnOptions },
      name: 'ItemTableToolbar',
      props: {
        itemType: String,
        counts: Object // { shown, total } for the search match count
      },
      emits: ['setColumns', 'setSortBy', 'setSearchTerm', 'addItem'],
      data: function() {
          return {
              sortBy: null,
              sortOptions,
              showViewMenu: false,
              searchTerm: ""
          }
      },
      created: function() {
          this.sortBy = "None";
      },
      mounted: function() {
          document.addEventListener('mousedown', this.onDocumentMouseDown);
      },
      unmounted: function() {
          document.removeEventListener('mousedown', this.onDocumentMouseDown);
      },
      methods: {
          onDocumentMouseDown(event) {
              if (this.showViewMenu && this.$refs.viewMenu && !this.$refs.viewMenu.contains(event.target)) {
                  this.showViewMenu = false;
              }
          }
      },
      watch: {
          sortBy(value) {
              this.$emit('setSortBy', value);
          },
          searchTerm(value) {
            this.$emit('setSearchTerm', value);
          }
      }
  }

  </script>

  <style scoped>
      .toolbar {
          height: 44px;
          padding: 0 12px;
          gap: 8px;
      }

      /* Search */
      .search {
          width: 320px;
          height: 28px;
          gap: 6px;
          padding: 0 8px;
          border: 1px solid rgba(0, 0, 0, .12);
          border-radius: 4px;
          background-color: white;
      }

      .search:hover:not(:focus-within) {
          border-color: rgba(0, 0, 0, .2);
      }

      .search:focus-within, .search.active {
          border-color: #039BE5;
          transition: border-color 0.15s ease-in-out;
      }

      .search input {
          flex: 1;
          min-width: 0;
          border: none;
          outline: none;
          padding: 0;
          font-size: 14px;
          line-height: 16px;
          color: #212529;
          background: transparent;
      }

      .search input::placeholder {
          color: #6C757D;
      }

      .clear-btn {
          border: none;
          background: transparent;
          color: #6C757D;
          font-size: 18px;
          line-height: 1;
          padding: 0 2px;
          cursor: pointer;
      }

      .clear-btn:hover {
          color: #212529;
      }

      .match-count {
          font-size: 12px;
          color: #6C757D;
          white-space: nowrap;
      }

      /* View menu */
      .view-menu {
          position: relative;
      }

      .view-btn {
          height: 28px;
          gap: 6px;
          padding: 0 10px;
          font-size: 14px;
          color: #212529;
          background-color: white;
          border: 1px solid rgba(0, 0, 0, .12);
          border-radius: 4px;
      }

      .view-btn:hover, .view-btn.open {
          background-color: #DEECF9;
      }

      .view-btn .muted {
          color: #6C757D;
      }

      .view-popover {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          z-index: 1030;
          min-width: 240px;
          padding: 8px 12px;
          text-align: start;
          background-color: white;
          border: 1px solid rgba(0, 0, 0, .1);
          border-radius: 8px;
          box-shadow: 0 6px 18px rgba(0, 0, 0, .14);
      }

      .section-label {
          font-size: 11px;
          font-weight: 600;
          line-height: 16px;
          letter-spacing: .02em;
          text-transform: uppercase;
          color: #6C757D;
          margin: 4px 0;
      }

      .segmented {
          margin-bottom: 8px;
          border: 1px solid rgba(0, 0, 0, .12);
          border-radius: 4px;
          overflow: hidden;
      }

      .segmented button {
          flex: 1;
          padding: 3px 8px;
          font-size: 13px;
          line-height: 18px;
          color: #495057;
          border: none;
          background: none;
      }

      .segmented button.selected {
          font-weight: 500;
          color: #0B5ED7;
          background-color: #DEECF9;
      }

      /* New button */
      .new-btn {
          height: 28px;
          gap: 6px;
          padding: 0 12px 0 10px;
          font-size: 14px;
          font-weight: 500;
          color: white;
          background-color: #0D6EFD;
          border: none;
          border-radius: 4px;
      }

      .new-btn:hover {
          background-color: #0B5ED7;
      }
  </style>
