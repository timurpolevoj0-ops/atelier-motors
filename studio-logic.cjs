const panelRadians = { frontLeft: .95, frontRight: .95, hood: .66, trunk: .75 };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function panelDegrees(key, amount) {
  return Math.round((panelRadians[key] || 0) * clamp(amount, 0, 1) * 180 / Math.PI);
}
// Place projected controls within the stage and keep their hit areas apart.
function placeLabels(points, width, height, compact) {
  const placed = [];
  for (const point of points) {
    const half = compact ? 22 : 15, labelWidth = compact ? 44 : Math.min(115, 38 + point.label.length * 6);
    if (point.x < half || point.x > width - half || point.y < (compact ? 90 : 112) || point.y > height - (compact ? (width <= 520 ? 110 : 78) : 70)) continue;
    const sides = point.x > width / 2 ? ['left', 'right'] : ['right', 'left'];
    for (const side of sides) {
      const rect = {
        left: side === 'right' ? point.x - half : point.x - labelWidth + half,
        right: side === 'right' ? point.x + labelWidth - half : point.x + half,
        top: point.y - half, bottom: point.y + half,
      };
      if (rect.left < 0 || rect.right > width) continue;
      if (placed.some(item => rect.left < item.rect.right && rect.right > item.rect.left && rect.top < item.rect.bottom && rect.bottom > item.rect.top)) continue;
      placed.push({ ...point, side, rect });
      break;
    }
  }
  return placed;
}
module.exports = { panelRadians, clamp, panelDegrees, placeLabels };
