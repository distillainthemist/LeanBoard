// The ONE door into the personal plan for the hub's screen, which
// imports it dynamically: the view and its store come as one chunk.
// Two imports made two chunks, and every chunk's name is carried in the
// shell's preload list — the shell stood 0.1 kB over its ceiling.

export { mountPlan } from "./planView";
export type { PlanSource } from "./planView";
export { changePlan, planJsonOf } from "../store/plan";
