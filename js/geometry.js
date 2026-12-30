(function (global) {
  'use strict';

  function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  function polylineLength(points) {
    let sum = 0;
    for (let i = 1; i < points.length; i++) {
      sum += dist(points[i - 1], points[i]);
    }
    return sum;
  }

  function snapAngle(from, to, stepDeg) {
    const step = stepDeg || 45;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    if (len === 0) return { x: to.x, y: to.y };
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const snapped = Math.round(angle / step) * step;
    const rad = (snapped * Math.PI) / 180;
    return { x: from.x + Math.cos(rad) * len, y: from.y + Math.sin(rad) * len };
  }

  function pointToSegmentDistance(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return dist(p, { x: a.x + t * dx, y: a.y + t * dy });
  }

  function closestPointOnSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq === 0 ? 0 : ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  function pointInPolygon(p, points) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const xi = points[i].x;
      const yi = points[i].y;
      const xj = points[j].x;
      const yj = points[j].y;
      const crosses = yi > p.y !== yj > p.y &&
        p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi;
      if (crosses) inside = !inside;
    }
    return inside;
  }

  function polygonCentroid(points) {
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const f = points[j].x * points[i].y - points[i].x * points[j].y;
      area += f;
      cx += (points[j].x + points[i].x) * f;
      cy += (points[j].y + points[i].y) * f;
    }
    area *= 0.5;
    if (Math.abs(area) < 1e-9) {
      let sx = 0;
      let sy = 0;
      for (const p of points) {
        sx += p.x;
        sy += p.y;
      }
      return { x: sx / points.length, y: sy / points.length };
    }
    return { x: cx / (6 * area), y: cy / (6 * area) };
  }

  function orientLabelPoints(points) {
    if (points.length < 2) return points.slice();
    const first = points[0];
    const last = points[points.length - 1];
    const dx = last.x - first.x;
    const dy = last.y - first.y;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (angle < 0) angle += 360;
    const reverse = angle > 90 && angle <= 270;
    return reverse ? points.slice().reverse() : points.slice();
  }

  function hitElement(el, p, tolerance) {
    const pts = el.points;
    if (el.kind === 'node') {
      return dist(p, pts[0]) <= tolerance + 2;
    }
    if (el.kind === 'line') {
      for (let i = 1; i < pts.length; i++) {
        if (pointToSegmentDistance(p, pts[i - 1], pts[i]) <= tolerance) return true;
      }
      return false;
    }
    if (pointInPolygon(p, pts)) return true;
    for (let i = 0; i < pts.length; i++) {
      if (pointToSegmentDistance(p, pts[i], pts[(i + 1) % pts.length]) <= tolerance) {
        return true;
      }
    }
    return false;
  }

  function makeScale(meters, units) {
    if (!(meters > 0) || !(units > 0)) {
      throw new Error('Maßstab needs positive meters and units');
    }
    return meters / units;
  }

  function unitsToMeters(units, metersPerUnit) {
    return metersPerUnit == null ? null : units * metersPerUnit;
  }

  function formatMeters(m) {
    if (m == null || isNaN(m)) return '–';
    if (m >= 1000) return (m / 1000).toFixed(m >= 10000 ? 0 : 1) + ' km';
    if (m >= 100) return m.toFixed(0) + ' m';
    if (m >= 10) return m.toFixed(1) + ' m';
    return m.toFixed(2) + ' m';
  }

  function formatLength(units, metersPerUnit) {
    const meters = unitsToMeters(units, metersPerUnit);
    return meters == null ? units.toFixed(1) + ' px' : formatMeters(meters);
  }

  function niceScaleDistance(targetMeters) {
    if (!(targetMeters > 0)) return null;
    const pow = Math.pow(10, Math.floor(Math.log10(targetMeters)));
    const norm = targetMeters / pow;
    const nice = norm >= 5 ? 5 : norm >= 2 ? 2 : 1;
    return nice * pow;
  }

  const api = {
    dist,
    polylineLength,
    snapAngle,
    pointToSegmentDistance,
    closestPointOnSegment,
    pointInPolygon,
    polygonCentroid,
    orientLabelPoints,
    hitElement,
    makeScale,
    unitsToMeters,
    formatMeters,
    formatLength,
    niceScaleDistance,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.Geometry = api;
})(typeof window !== 'undefined' ? window : globalThis);
