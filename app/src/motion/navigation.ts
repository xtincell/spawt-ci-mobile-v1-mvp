// Keep authentication resets neutral. Details follow the system back gesture.
// A temporary task (search, writing, sharing) rises over its calling screen.
const tasks = new Set(["search", "review/[spawt_id]", "wrapped", "suggest-place"]);
const roots = new Set(["index", "(tabs)", "(onboarding)", "connexion/index", "reprendre/index"]);

export function screenTransition(name: string, reduced: boolean) {
  if (reduced) return "none";
  if (roots.has(name)) return "fade";
  if (tasks.has(name)) return "fade_from_bottom";
  return "slide_from_right";
}
