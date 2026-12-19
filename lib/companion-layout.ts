export type Point = { x: number; y: number };
type Bounds = { width: number; height: number };
type StudyLane = { left: number; right: number; sidebar: number; topbar: number };
const margin = 12;

function clamp(value: number, min: number, max: number) {
  return Math.round(Math.max(min, Math.min(value, max)));
}

// Free movement while held. On release leave the entire scrolling study
// column clear, including the space used by the next card and its feedback.
export function dockPosition(point: Point, viewport: Bounds, size: number, lane?: StudyLane): Point {
  const maxX = viewport.width - size - margin;
  const maxY = viewport.height - size - margin;
  const x = clamp(point.x, margin, maxX);
  const y = clamp(point.y, lane ? Math.min(lane.topbar + margin, maxY) : margin, maxY);
  if (!lane) return { x, y };
  const left = Math.floor(lane.left - size - margin);
  const right = Math.ceil(lane.right + margin);
  const start = Math.ceil(lane.sidebar + margin);
  if (left >= start && (right > maxX || x - left <= right - x)) {
    return { x: clamp(x, start, left), y };
  }
  return { x: clamp(x, Math.min(right, maxX), maxX), y };
}

// Align the closest edge of the panel to the trigger. A bottom trigger
// opens upward so the input stays put when an answer makes the panel taller.
export function dialogueAnchor(trigger: Point, viewport: Bounds, panel: Bounds, lane?: Pick<StudyLane, "left" | "right">) {
  const right = trigger.x >= viewport.width / 2;
  const bottom = trigger.y > viewport.height / 2;
  let left = trigger.x - (right ? panel.width - 36 : 36);
  if (lane) {
    // Use the margin first, letting the learner refer back to the example.
    left = right ? Math.max(left, lane.right + margin) : Math.min(left, lane.left - panel.width - margin);
  }
  return {
    left: clamp(left, margin, viewport.width - panel.width - margin),
    top: clamp(trigger.y - (bottom ? panel.height - 36 : 36), margin, viewport.height - panel.height - margin),
    origin: `${right ? "right" : "left"} ${bottom ? "bottom" : "top"}`,
  };
}
