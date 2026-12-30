'use strict';

const assert = require('node:assert');
const G = require('../js/geometry.js');

let failures = 0;

function test(name, fn) {
  try {
    fn();
    console.log('ok - ' + name);
  } catch (err) {
    failures++;
    console.error('FAIL - ' + name + ': ' + err.message);
  }
}

function approx(actual, expected, eps) {
  const e = eps || 1e-6;
  assert.ok(
    Math.abs(actual - expected) <= e,
    'expected ' + actual + ' ~= ' + expected
  );
}

test('dist: 3-4-5 Dreieck', () => {
  assert.strictEqual(G.dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
});

test('polylineLength: Summe der Segmente', () => {
  const pts = [{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 9 }];
  assert.strictEqual(G.polylineLength(pts), 10);
});

test('polylineLength: leer und ein Punkt', () => {
  assert.strictEqual(G.polylineLength([]), 0);
  assert.strictEqual(G.polylineLength([{ x: 1, y: 1 }]), 0);
});

test('snapAngle: leicht geneigt snappt auf 0 Grad', () => {
  const p = G.snapAngle({ x: 0, y: 0 }, { x: 10, y: 1 }, 45);
  approx(p.x, Math.sqrt(101));
  approx(p.y, 0);
});

test('snapAngle: steil snappt auf 90 Grad', () => {
  const p = G.snapAngle({ x: 0, y: 0 }, { x: 1, y: 10 }, 45);
  approx(p.x, 0);
  approx(p.y, Math.sqrt(101));
});

test('snapAngle: exakt 45 Grad bleibt unveraendert', () => {
  const p = G.snapAngle({ x: 0, y: 0 }, { x: 10, y: 10 }, 45);
  approx(p.x, 10);
  approx(p.y, 10);
});

test('snapAngle: negative Richtung snappt auf 180 Grad', () => {
  const p = G.snapAngle({ x: 0, y: 0 }, { x: -10, y: -1 }, 45);
  approx(p.x, -Math.sqrt(101));
  approx(p.y, 0);
});

test('snapAngle: identische Punkte bleiben unveraendert', () => {
  const p = G.snapAngle({ x: 2, y: 3 }, { x: 2, y: 3 }, 45);
  assert.deepStrictEqual(p, { x: 2, y: 3 });
});

test('pointToSegmentDistance: senkrecht mittig', () => {
  const d = G.pointToSegmentDistance({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(d, 5);
});

test('pointToSegmentDistance: jenseits des Endpunkts', () => {
  const d = G.pointToSegmentDistance({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(d, 5);
});

test('pointToSegmentDistance: Punkt auf der Strecke', () => {
  const d = G.pointToSegmentDistance({ x: 5, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(d, 0);
});

test('closestPointOnSegment: Projektion mittig', () => {
  const p = G.closestPointOnSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(p.x, 5);
  approx(p.y, 0);
});

test('closestPointOnSegment: klemmt am Endpunkt', () => {
  const p = G.closestPointOnSegment({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(p.x, 10);
  approx(p.y, 0);
});

test('closestPointOnSegment: klemmt am Anfang', () => {
  const p = G.closestPointOnSegment({ x: -5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
  approx(p.x, 0);
  approx(p.y, 0);
});

test('pointInPolygon: innen und ausserhalb', () => {
  const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  assert.strictEqual(G.pointInPolygon({ x: 5, y: 5 }, square), true);
  assert.strictEqual(G.pointInPolygon({ x: 15, y: 5 }, square), false);
  assert.strictEqual(G.pointInPolygon({ x: -1, y: 5 }, square), false);
});

test('pointInPolygon: konkaven Polygon', () => {
  const concave = [
    { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 },
    { x: 5, y: 5 }, { x: 0, y: 10 },
  ];
  assert.strictEqual(G.pointInPolygon({ x: 2, y: 2 }, concave), true);
  assert.strictEqual(G.pointInPolygon({ x: 5, y: 8 }, concave), false);
});

test('polygonCentroid: Quadrat', () => {
  const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  const c = G.polygonCentroid(square);
  approx(c.x, 5);
  approx(c.y, 5);
});

test('polygonCentroid: Dreieck', () => {
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  const c = G.polygonCentroid(tri);
  approx(c.x, 10 / 3);
  approx(c.y, 10 / 3);
});

test('polygonCentroid: degeneriert nutzt Mittelwert', () => {
  const line = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  const c = G.polygonCentroid(line);
  approx(c.x, 5);
  approx(c.y, 0);
});

test('orientLabelPoints: links-nach-rechts bleibt', () => {
  const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].x, 0);
});

test('orientLabelPoints: rechts-nach-links wird gedreht', () => {
  const pts = [{ x: 0, y: 0 }, { x: -10, y: 0 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].x, -10);
});

test('orientLabelPoints: senkrecht von oben nach unten bleibt', () => {
  const pts = [{ x: 0, y: 0 }, { x: 0, y: 10 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].y, 0);
});

test('orientLabelPoints: senkrecht von unten nach oben wird gedreht', () => {
  const pts = [{ x: 0, y: 10 }, { x: 0, y: 0 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].y, 0);
});

test('orientLabelPoints: schraeg links-unten wird gedreht', () => {
  const pts = [{ x: 0, y: 0 }, { x: -10, y: 10 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].x, -10);
});

test('orientLabelPoints: schraeg rechts-oben bleibt', () => {
  const pts = [{ x: 0, y: 10 }, { x: 10, y: 0 }];
  const out = G.orientLabelPoints(pts);
  assert.strictEqual(out[0].x, 0);
});

test('hitElement: Linie nah und fern', () => {
  const line = { kind: 'line', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }] };
  assert.strictEqual(G.hitElement(line, { x: 5, y: 2 }, 3), true);
  assert.strictEqual(G.hitElement(line, { x: 5, y: 5 }, 3), false);
});

test('hitElement: Flaeche innen, aussen und am Rand', () => {
  const area = {
    kind: 'area',
    points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }],
  };
  assert.strictEqual(G.hitElement(area, { x: 5, y: 5 }, 1), true);
  assert.strictEqual(G.hitElement(area, { x: 20, y: 20 }, 1), false);
  assert.strictEqual(G.hitElement(area, { x: 5, y: -0.5 }, 1), true);
});

test('hitElement: Knoten nah und fern', () => {
  const node = { kind: 'node', points: [{ x: 5, y: 5 }] };
  assert.strictEqual(G.hitElement(node, { x: 6, y: 5 }, 1), true);
  assert.strictEqual(G.hitElement(node, { x: 20, y: 20 }, 1), false);
});

test('segmentIntersection: echtes Kreuzung', () => {
  const p = G.segmentIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 });
  approx(p.x, 5);
  approx(p.y, 0);
});

test('segmentIntersection: parallel keine Kreuzung', () => {
  assert.strictEqual(
    G.segmentIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 }),
    null
  );
});

test('segmentIntersection: ausserhalb der Strecken', () => {
  assert.strictEqual(
    G.segmentIntersection({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 5, y: -5 }, { x: 5, y: 5 }),
    null
  );
});

test('segmentIntersection: Endpunkt-Beruehrung zaehlt', () => {
  const p = G.segmentIntersection({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 });
  approx(p.x, 10);
  approx(p.y, 0);
});

test('polygonArea: Quadrat und Dreieck', () => {
  const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
  assert.strictEqual(G.polygonArea(square), 100);
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }];
  assert.strictEqual(G.polygonArea(tri), 50);
});

test('formatArea: m2 und km2', () => {
  assert.strictEqual(G.formatArea(1500000), '1.50 km²');
  assert.strictEqual(G.formatArea(500), '500 m²');
  assert.strictEqual(G.formatArea(50), '50.0 m²');
});

test('formatAreaUnits: px ohne und m2 mit Kalibrierung', () => {
  assert.strictEqual(G.formatAreaUnits(100, null), '100 px²');
  assert.strictEqual(G.formatAreaUnits(100, 2), '400 m²');
});

test('polygonBounds: Eckwerte', () => {
  const pts = [{ x: 2, y: 3 }, { x: -4, y: 8 }, { x: 5, y: -2 }];
  const b = G.polygonBounds(pts);
  assert.strictEqual(b.minX, -4);
  assert.strictEqual(b.minY, -2);
  assert.strictEqual(b.maxX, 5);
  assert.strictEqual(b.maxY, 8);
});

test('makeScale: Meter pro Einheit', () => {
  assert.strictEqual(G.makeScale(100, 50), 2);
});

test('makeScale: ungueltige Werte werden abgelehnt', () => {
  assert.throws(() => G.makeScale(0, 50));
  assert.throws(() => G.makeScale(100, 0));
});

test('unitsToMeters: mit und ohne Kalibrierung', () => {
  assert.strictEqual(G.unitsToMeters(50, 2), 100);
  assert.strictEqual(G.unitsToMeters(50, null), null);
});

test('formatMeters: Einheiten und Rundung', () => {
  assert.strictEqual(G.formatMeters(500), '500 m');
  assert.strictEqual(G.formatMeters(1500), '1.5 km');
  assert.strictEqual(G.formatMeters(12000), '12 km');
  assert.strictEqual(G.formatMeters(12.34), '12.3 m');
  assert.strictEqual(G.formatMeters(null), '–');
});

test('formatLength: px ohne Kalibrierung, Meter mit', () => {
  assert.strictEqual(G.formatLength(100, null), '100.0 px');
  assert.strictEqual(G.formatLength(100, 2), '200 m');
});

test('niceScaleDistance: 1/2/5er-Schritte', () => {
  assert.strictEqual(G.niceScaleDistance(700), 500);
  assert.strictEqual(G.niceScaleDistance(300), 200);
  assert.strictEqual(G.niceScaleDistance(120), 100);
  assert.strictEqual(G.niceScaleDistance(90), 50);
  assert.strictEqual(G.niceScaleDistance(0), null);
});

if (failures > 0) {
  console.error(failures + ' test(s) failed');
  process.exit(1);
}
console.log('All geometry tests passed');
