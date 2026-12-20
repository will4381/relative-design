// Keep a short hover or keyboard focus from cutting a gesture off midway.
// CSS owns playback. Wait for all parts, including those still in their delay.
function finishHover(event) {
  if (!event.animationName.startsWith("ic-")) return;
  const icon = event.target.closest("svg.ic-hover");
  if (!icon?.getAnimations || icon.hasAttribute("data-ic-playing")) return;
  const parts = icon.getAnimations({ subtree: true }).filter((a) => a.animationName?.startsWith("ic-"));
  if (!parts.length || parts.some((a) => a.effect.getTiming().iterations === Infinity)) return;
  icon.setAttribute("data-ic-playing", "");
  Promise.allSettled(parts.map((a) => a.finished)).then(() => icon.removeAttribute("data-ic-playing"));
}
