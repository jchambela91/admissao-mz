import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { startTrialWatcher } from "./utils/clientTrial.js";

import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./styles/client-theme.css";

const app = createApp(App)
    .use(createPinia())
    .use(router);

startTrialWatcher(router);

app.mount("#app");
