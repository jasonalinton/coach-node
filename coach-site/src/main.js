import { createApp } from 'vue'

// import './style.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import App from './App.vue'
import moment from 'moment'
import { createPinia } from 'pinia'

import { createWebHistory, createRouter } from 'vue-router'
import Planner from './components/planner/Planner.vue'
import ItemTabs from './components/items/ItemTabs.vue'
import PhysicalView from './components/metrics/physical/PhysicalView.vue'

// https://stackoverflow.com/questions/31096130/how-to-json-stringify-a-javascript-date-and-preserve-timezone
// Send an unspecified date when serializing to JSON
Date.prototype.toJSON = function(){ return moment(this).format().slice(0, -6); }
Date.prototype.startOfDay = function() {
  return moment(this).startOf('day').toDate();
}
Date.prototype.endOfDay = function() {
  return moment(this).endOf('day').millisecond(0).toDate();
}
Date.prototype.firstDayOfWeek = function() {
  return moment(this).startOf('week').toDate();
}
Date.prototype.lastDayOfWeek = function() {
  return moment(this).endOf('week').toDate();
}
Date.prototype.firstDayOfMonth = function() {
  return moment(this).startOf('month').toDate();
}
Date.prototype.lastDayOfMonth = function() {
  return moment(this).endOf('month').toDate();
}
String.prototype.startOfDay = function() {
  let date = this.toDate();
  return date.startOfDay();
}
String.prototype.endOfDay = function() {
  let date = this.toDate();
  return date.endOfDay()
}
String.prototype.firstDayOfWeek = function() {
  let date = this.toDate();
  return date.firstDayOfWeek();
}
String.prototype.lastDayOfWeek = function() {
  let date = this.toDate();
  return date.firstDayOfWeek()
}
String.prototype.firstDayOfMonth = function() {
  let date = this.toDate();
  return date.firstDayOfMonth();
}
String.prototype.lastDayOfMonth = function() {
  let date = this.toDate();
  return date.lastDayOfMonth()
}
String.prototype.toDate = function() {
  let array = this.split("T");
  if (array.length == 2) {
    return new Date(this); 
  } else {
    // String dates that don't have a time are converted to GMT (prevent that)
    return new Date(this + "T00:00:00"); 
  }
}
String.prototype.toToday = function(selectedDate) {
  const [eh, em, es] = this.split(':').map(Number);
  selectedDate.setHours(eh, em, es, 0);
  let array = this.split("T");
  if (array.length == 2) {
    return new Date(this); 
  } else {
    // String dates that don't have a time are converted to GMT (prevent that)
    return new Date(this + "T00:00:00"); 
  }
}
String.prototype.toCamelCase = function() { 
  return this.replace(/(?:^\w|[A-Z]|\b\w)/g, function(word, index) {
    return index === 0 ? word.toLowerCase() : word.toUpperCase();
  }).replace(/\s+/g, '');
}
String.prototype.capitalize = function() { 
  return this.charAt(0).toUpperCase() + this.slice(1);
}
Number.prototype.round = function() { 
  return Math.round(this);
}

// NOTE: This was changed with a merge conflict. I don't know if it was correctly changed so I'm leaving it here for now.
// const routes = [
//   { path: '/', component: Planner },
//   { path: '/planner', component: Planner },
//   { path: '/items', component: ItemTabs },
//   { path: '/physical-view', component: PhysicalView },
// ]

const routes = [
  { 
    path: '/:page', 
    component: Planner,
    props: true,
   },
  { 
    component: Planner,
    // path: '/planner', 
    props: route => ({ page: route.query.page, showLeft: route.query.showLeft }), 
    path: '/', 
    // props: { page: }, 
    name: 'planner',
  },
  { 
    path: '/items/:type', 
    component: ItemTabs, 
    name: 'items'
  },
  { path: '/physical-view', component: PhysicalView },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

const app = createApp(App);
// Per-component Vue timings in the Performance panel (dev only). Opt in with ?perf in the URL.
app.config.performance = new URLSearchParams(window.location.search).has('perf');

/* `npm run dev:prod` points the dev server at the production API: mark the tab so it's never mistaken for local */
if (import.meta.env.VITE_API_LABEL) {
  document.title = `[${import.meta.env.VITE_API_LABEL}] ${document.title}`;
  console.warn(`Coach is using the ${import.meta.env.VITE_API_LABEL} API: ${import.meta.env.VITE_API_URL}`);
}

const pinia = createPinia();

app.use(router);
app.use(pinia);

app.mount("#app");