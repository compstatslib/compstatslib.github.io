import { createApp, watchEffect } from "vue";
import "./styles/tokens.css";
import App from "./App.vue";
import { syncLanding } from "./shell/landing";
import { createViewState, windowHashLocation, GoKey, ViewStateKey } from "./shell/viewState";

// The route is owned here, not in App.vue, because two things follow it:
// the Vue tree, and the static landing element beside it (PLAN-007 Q2).
const view = createViewState(windowHashLocation(), localStorage);

const app = createApp(App);
app.provide(ViewStateKey, view);
app.provide(GoKey, view.go);
app.mount("#app");

const landing = document.getElementById("landing");
watchEffect(() => syncLanding(landing, view.route.value));
