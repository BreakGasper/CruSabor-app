import type { RouteRecordRaw } from "vue-router";

const routes: RouteRecordRaw[] = [
  {
    path: "/about",
    name: "About",
    component: () => import("./views/About.vue"),
  },
];
export default routes;
