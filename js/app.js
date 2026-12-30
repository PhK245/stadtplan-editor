(function () {
  'use strict';

  const G = window.Geometry;
  const S = window.Storage;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const APP_VERSION = '1.1.0';

  const LINE_VARIANTS = [
    { id: 'alley', label: 'Gasse' },
    { id: 'street', label: 'Seitenstraße' },
    { id: 'mainRoad', label: 'Hauptstraße' },
    { id: 'highway', label: 'Autobahn' },
    { id: 'tram', label: 'Straßenbahn' },
    { id: 'railway', label: 'Eisenbahn' },
    { id: 'river', label: 'Fluss' },
    { id: 'other', label: 'Andere Linie' },
  ];
  const AREA_VARIANTS = [
    { id: 'park', label: 'Park' },
    { id: 'square', label: 'Platz' },
    { id: 'water', label: 'Gewässer' },
    { id: 'other', label: 'Andere Fläche' },
  ];

  const DEFAULT_WIDTH_M = {
    alley: 4,
    street: 7,
    mainRoad: 12,
    highway: 32,
    tram: 3,
    river: 8,
    other: 5,
  };
  const DEFAULT_WIDTH_PX = {
    alley: 2,
    street: 3,
    mainRoad: 5,
    highway: 8,
    tram: 2.5,
    river: 4,
    other: 2,
  };
  const RAIL_GAUGE_M = 1.435;

  const TOOL_HINTS = {
    select:
      'Auswählen: Element ziehen; Eckpunkt + Entf löscht Punkt; Doppelklick fügt Punkt ein; ' +
      'Entf ohne Punkt löscht Element. (V)',
    line: 'Linie: Klicks setzen Punkte, Doppelklick/Enter beendet. Name bleibt für die nächste Linie. (L)',
    area: 'Fläche: Klicks setzen Eckpunkte, Doppelklick/Enter schließt die Fläche. (A)',
    node: 'Knoten: Klick setzt einen Verknüpfungspunkt (Kreuzung, Kreisverkehr o. ä.). (N)',
    measure: 'Messen: Zwei Punkte anklicken, die Distanz wird angezeigt. (M)',
    pan: 'Verschieben: Ziehen (auch rechte Maustaste/Leertaste), Mausrad zoomt. (H)',
  };

  const EXPORT_CSS = [
    '.line-alley{stroke:#bdbdbd;fill:none}',
    '.line-street{stroke:#9e9e9e;fill:none}',
    '.line-mainRoad{stroke:#616161;fill:none}',
    '.line-highway{stroke:#14477b;fill:none}',
    '.line-tram{stroke:#8e44ad;stroke-dasharray:10 5;fill:none}',
    '.line-railway{stroke:#000;fill:none}',
    '.rail-overlay{stroke:#fff;fill:none}',
    '.line-river{stroke:#42a5f5;fill:none}',
    '.line-other{stroke:#616161;stroke-dasharray:4 4;fill:none}',
    '.seg.tunnel{opacity:0.35}',
    '.area-park{fill:#c8e6c9;stroke:#66bb6a;stroke-width:1.5}',
    '.area-square{fill:#eceff1;stroke:#90a4ae;stroke-width:1.5}',
    '.area-water{fill:#bbdefb;stroke:#42a5f5;stroke-width:1.5}',
    '.area-other{fill:#eeeeee;stroke:#9e9e9e;stroke-width:1.5}',
    '.node-marker{fill:#fff;stroke:#d32f2f;stroke-width:2}',
    '.node-noconn{fill:none;stroke:#d32f2f;stroke-width:2;stroke-dasharray:2 2}',
    '.node-roundabout{fill:#fff;stroke:#37474f;stroke-width:2.5}',
    '.node-roundabout-core{fill:#37474f}',
    '.el-label{fill:#555;font-size:12px;font-family:system-ui,sans-serif;paint-order:stroke;stroke:#fff;stroke-width:3px}',
    '.area-label{font-size:13px;fill:#37474f}',
    '.shield-bg{fill:#14477b;stroke:#fff;stroke-width:1.5}',
    '.shield-text{fill:#fff;font-size:11px;font-weight:700;font-family:system-ui,sans-serif}',
  ].join('\n');

  const state = {
    project: null,
    tool: 'select',
    selection: null,
    selectedVertex: null,
    draft: [],
    draftPreview: null,
    lineVariant: 'street',
    areaVariant: 'park',
    currentName: '',
    snap45: true,
    showGrid: false,
    showLabels: true,
    view: { x: 0, y: 0, k: 1 },
    measure: [],
    measurePreview: null,
    calibrateMeters: null,
    calibratePoints: [],
    drag: null,
    spaceDown: false,
    mouseWorld: null,
    undoStack: [],
    redoStack: [],
    transactionSnapshot: null,
    branchPicking: false,
    branchSource: null,
    collapsedLayers: {},
  };

  let editSnapshot = null;

  const $ = (id) => document.getElementById(id);
  const svg = $('canvas');
  const viewport = $('viewport');
  const backgroundGroup = $('background');
  const gridGroup = $('grid');
  const elementsGroup = $('elements');
  const overlayGroup = $('overlay');
  const propertiesBody = $('properties-body');

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
    }
    return el;
  }

  function save() {
    if (state.project) S.saveProject(state.project);
  }

  function findElement(id) {
    return state.project.elements.find((e) => e.id === id) || null;
  }

  function selectedElement() {
    return state.selection ? findElement(state.selection) : null;
  }

  function layerById(id) {
    return state.project.layers.find((l) => l.id === id) || null;
  }

  function effectivelyVisible(layer) {
    if (!layer) return true;
    if (layer.visible === false) return false;
    if (layer.parentId) {
      const parent = layerById(layer.parentId);
      if (parent && !effectivelyVisible(parent)) return false;
    }
    return true;
  }

  function elementVisible(el) {
    const ids = el.layerIds && el.layerIds.length ? el.layerIds : el.layerId ? [el.layerId] : [];
    if (!ids.length) return true;
    return ids.every((id) => {
      const l = layerById(id);
      return l ? effectivelyVisible(l) : true;
    });
  }

  function metersPerUnit() {
    const s = state.project.scale;
    return s && s.calibrated ? s.metersPerUnit : null;
  }

  function toWorld(evt) {
    const rect = svg.getBoundingClientRect();
    const px = evt.clientX - rect.left;
    const py = evt.clientY - rect.top;
    return {
      x: (px - state.view.x) / state.view.k,
      y: (py - state.view.y) / state.view.k,
    };
  }

  function pointsToPath(points, close) {
    if (!points.length) return '';
    let d = 'M ' + points[0].x + ' ' + points[0].y;
    for (let i = 1; i < points.length; i++) {
      d += ' L ' + points[i].x + ' ' + points[i].y;
    }
    if (close) d += ' Z';
    return d;
  }

  function dedupePoints(points, minDist) {
    const out = [];
    for (const p of points) {
      const last = out[out.length - 1];
      if (!last || G.dist(last, p) > minDist) out.push(p);
    }
    return out;
  }

  function ensureSegments(el) {
    const n = el.points.length - 1;
    if (!Array.isArray(el.segments)) el.segments = [];
    while (el.segments.length < n) el.segments.push({});
    if (el.segments.length > n) el.segments.length = n;
    return el.segments;
  }

  function labelPosition(points) {
    const total = G.polylineLength(points);
    let target = total / 2;
    for (let i = 1; i < points.length; i++) {
      const seg = G.dist(points[i - 1], points[i]);
      if (target <= seg) {
        const t = seg === 0 ? 0 : target / seg;
        return {
          x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
          y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
        };
      }
      target -= seg;
    }
    return points[Math.floor(points.length / 2)];
  }

  function sanitizeName() {
    return (state.project.name || 'stadtplan').replace(/[^\wäöüÄÖÜ-]+/g, '_');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function flatLayers() {
    const result = [];
    const tops = state.project.layers.filter((l) => !l.parentId);
    for (const t of tops) {
      result.push(t);
      for (const c of state.project.layers.filter((l) => l.parentId === t.id)) result.push(c);
    }
    return result;
  }

  // ---------- History ----------

  function snapshot() {
    const p = state.project;
    return JSON.stringify({ elements: p.elements, layers: p.layers, scale: p.scale });
  }

  function pushUndo(snap) {
    if (snap == null) return;
    editSnapshot = null;
    state.undoStack.push(snap);
    if (state.undoStack.length > 100) state.undoStack.shift();
    state.redoStack = [];
    updateUndoButtons();
  }

  function beginTransaction() {
    state.transactionSnapshot = snapshot();
  }

  function commitTransaction() {
    if (state.transactionSnapshot == null) return;
    const before = state.transactionSnapshot;
    state.transactionSnapshot = null;
    if (before !== snapshot()) pushUndo(before);
  }

  function restore(snap) {
    const data = JSON.parse(snap);
    const p = state.project;
    p.elements = data.elements;
    p.layers = data.layers;
    p.scale = data.scale;
    if (state.selection && !findElement(state.selection)) state.selection = null;
    state.selectedVertex = null;
    save();
    render();
  }

  function undo() {
    if (!state.undoStack.length) return;
    state.redoStack.push(snapshot());
    restore(state.undoStack.pop());
    updateUndoButtons();
  }

  function redo() {
    if (!state.redoStack.length) return;
    state.undoStack.push(snapshot());
    restore(state.redoStack.pop());
    updateUndoButtons();
  }

  function updateUndoButtons() {
    $('undo').disabled = !state.undoStack.length;
    $('redo').disabled = !state.redoStack.length;
  }

  // ---------- Widths ----------

  function defaultWidthMeters(el, seg) {
    if (el.variant === 'railway') {
      const tracks = Math.max(1, (seg && seg.tracks) || 1);
      return RAIL_GAUGE_M * tracks + 2;
    }
    return DEFAULT_WIDTH_M[el.variant] || 5;
  }

  function segmentWidth(el, seg) {
    const mpu = metersPerUnit();
    const segWidth = seg && seg.widthMeters > 0 ? seg.widthMeters : null;
    if (mpu) {
      return (segWidth != null ? segWidth : defaultWidthMeters(el, seg)) / mpu;
    }
    if (el.variant === 'railway') {
      const tracks = Math.max(1, (seg && seg.tracks) || 1);
      return 3 * tracks;
    }
    return DEFAULT_WIDTH_PX[el.variant] || 3;
  }

  // ---------- Rendering ----------

  function renderBackground() {
    backgroundGroup.textContent = '';
    const bg = state.project.background;
    $('bg-opacity-row').style.display = bg ? '' : 'none';
    $('bg-size-row').style.display = bg ? '' : 'none';
    $('bg-remove').style.display = bg ? '' : 'none';
    if (!bg) return;
    const f = (bg.sizePercent || 100) / 100;
    backgroundGroup.appendChild(
      svgEl('image', {
        href: bg.dataUrl,
        x: 0,
        y: 0,
        width: bg.width * f,
        height: bg.height * f,
        opacity: bg.opacity,
        class: 'bg-image',
      })
    );
    $('bg-opacity').value = Math.round(bg.opacity * 100);
    $('bg-size').value = bg.sizePercent || 100;
  }

  function renderGrid() {
    gridGroup.textContent = '';
    if (!state.showGrid) return;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const k = state.view.k;
    const spacing = 25;
    const defs = svgEl('defs');
    const pattern = svgEl('pattern', {
      id: 'dot-grid-pattern',
      width: spacing,
      height: spacing,
      patternUnits: 'userSpaceOnUse',
    });
    pattern.appendChild(svgEl('circle', { cx: spacing / 2, cy: spacing / 2, r: 1.1 / k, class: 'grid-dot' }));
    defs.appendChild(pattern);
    gridGroup.appendChild(defs);
    gridGroup.appendChild(
      svgEl('rect', {
        x: -state.view.x / k,
        y: -state.view.y / k,
        width: rect.width / k,
        height: rect.height / k,
        fill: 'url(#dot-grid-pattern)',
      })
    );
  }

  function renderShield(el) {
    const pos = labelPosition(el.points);
    const name = el.name;
    const w = 20 + name.length * 7;
    const h = 18;
    const g = svgEl('g', {
      class: 'highway-shield',
      transform: 'translate(' + pos.x + ' ' + pos.y + ')',
    });
    g.appendChild(svgEl('rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 4, class: 'shield-bg' }));
    const t = svgEl('text', { x: 0, y: 4, class: 'shield-text', 'text-anchor': 'middle' });
    t.textContent = name;
    g.appendChild(t);
    return g;
  }

  function renderLineSegments(el, selected) {
    const frag = document.createDocumentFragment();
    const n = el.points.length - 1;
    for (let i = 0; i < n; i++) {
      const seg = (el.segments && el.segments[i]) || {};
      const a = el.points[i];
      const b = el.points[i + 1];
      const d = 'M ' + a.x + ' ' + a.y + ' L ' + b.x + ' ' + b.y;
      const w = segmentWidth(el, seg);
      const g = svgEl('g', { class: 'seg' + (seg.tunnel ? ' tunnel' : '') });
      const base = svgEl('path', {
        d: d,
        class: 'el line-' + el.variant + selected,
        'stroke-width': w,
        'stroke-linecap': 'round',
      });
      base.dataset.id = el.id;
      g.appendChild(base);
      if (el.variant === 'railway') {
        g.appendChild(
          svgEl('path', {
            d: d,
            class: 'rail-overlay',
            'stroke-width': Math.max(1, w * 0.45),
            'stroke-dasharray': w * 1.6 + ' ' + w * 1.6,
          })
        );
      }
      frag.appendChild(g);
    }
    return frag;
  }

  function renderNode(el, selected) {
    const p = el.points[0];
    if (el.nodeType === 'roundabout') {
      const g = svgEl('g', { class: 'el' + selected });
      g.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 7, class: 'node-roundabout' }));
      g.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 2, class: 'node-roundabout-core' }));
      return g;
    }
    if (el.connected === false) {
      return svgEl('circle', { cx: p.x, cy: p.y, r: 5, class: 'el node-noconn' + selected });
    }
    return svgEl('circle', { cx: p.x, cy: p.y, r: 4, class: 'el node-marker' + selected });
  }

  function renderElements() {
    elementsGroup.textContent = '';
    const defs = svgEl('defs');
    elementsGroup.appendChild(defs);
    for (const el of state.project.elements) {
      if (!elementVisible(el)) continue;
      const selected = el.id === state.selection ? ' selected' : '';
      if (el.kind === 'node') {
        const node = renderNode(el, selected);
        node.dataset.id = el.id;
        elementsGroup.appendChild(node);
        continue;
      }
      if (el.kind === 'line') {
        elementsGroup.appendChild(renderLineSegments(el, selected));
      } else {
        const path = svgEl('path', {
          d: pointsToPath(el.points, true),
          class: 'el area-' + el.variant + selected,
        });
        path.dataset.id = el.id;
        elementsGroup.appendChild(path);
      }
      if (!state.showLabels || !el.name) continue;
      if (el.kind === 'line' && el.variant === 'highway') {
        elementsGroup.appendChild(renderShield(el));
      } else if (el.kind === 'line') {
        const labelPoints = G.orientLabelPoints(el.points);
        const pathId = 'label-path-' + el.id;
        defs.appendChild(svgEl('path', { id: pathId, d: pointsToPath(labelPoints, false) }));
        const text = svgEl('text', { class: 'el-label' });
        const textPath = svgEl('textPath', {
          href: '#' + pathId,
          startOffset: '50%',
          'text-anchor': 'middle',
        });
        textPath.textContent = el.name;
        text.appendChild(textPath);
        elementsGroup.appendChild(text);
      } else if (el.kind === 'area') {
        const c = G.polygonCentroid(el.points);
        const t = svgEl('text', { x: c.x, y: c.y, class: 'el-label area-label', 'text-anchor': 'middle' });
        t.textContent = el.name;
        elementsGroup.appendChild(t);
      }
    }
  }

  function renderOverlay() {
    overlayGroup.textContent = '';
    const k = state.view.k;

    const sel = selectedElement();
    if (sel && state.tool === 'select') {
      sel.points.forEach((p, i) => {
        const c = svgEl('circle', {
          cx: p.x,
          cy: p.y,
          r: 5 / k,
          class: 'vertex' + (i === state.selectedVertex ? ' active' : ''),
        });
        c.dataset.vertex = String(i);
        c.dataset.id = sel.id;
        overlayGroup.appendChild(c);
      });
    }

    if (state.draft.length) {
      const pts = state.draftPreview ? state.draft.concat([state.draftPreview]) : state.draft;
      overlayGroup.appendChild(svgEl('path', { d: pointsToPath(pts, false), class: 'draft' }));
      for (const p of state.draft) {
        overlayGroup.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 3 / k, class: 'draft-point' }));
      }
    }

    if (state.measure.length) {
      const pts =
        state.measurePreview && state.measure.length === 1
          ? state.measure.concat([state.measurePreview])
          : state.measure;
      if (pts.length >= 2) {
        overlayGroup.appendChild(svgEl('path', { d: pointsToPath(pts, false), class: 'measure-line' }));
      }
      for (const p of state.measure) {
        overlayGroup.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 4 / k, class: 'measure-point' }));
      }
    }

    for (const p of state.calibratePoints) {
      overlayGroup.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 4 / k, class: 'calibrate-point' }));
    }
    if (state.calibrateMeters != null && state.calibratePoints.length === 1 && state.mouseWorld) {
      overlayGroup.appendChild(
        svgEl('path', {
          d: pointsToPath([state.calibratePoints[0], state.mouseWorld], false),
          class: 'measure-line',
        })
      );
    }
  }

  function layerRow(layer, depth) {
    const li = document.createElement('li');
    if (depth) li.className = 'child';
    const kids = state.project.layers.filter((l) => l.parentId === layer.id);
    if (kids.length) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'layer-toggle';
      toggle.textContent = state.collapsedLayers[layer.id] ? '▸' : '▾';
      toggle.title = 'Unterebenen ein-/ausklappen';
      toggle.addEventListener('click', () => {
        state.collapsedLayers[layer.id] = !state.collapsedLayers[layer.id];
        renderLayers();
      });
      li.appendChild(toggle);
    } else {
      const spacer = document.createElement('span');
      spacer.className = 'layer-toggle-spacer';
      li.appendChild(spacer);
    }

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = layer.visible !== false;
    cb.title = 'Ebene ein-/ausblenden';
    cb.addEventListener('change', () => {
      pushUndo(snapshot());
      layer.visible = cb.checked;
      save();
      renderElements();
    });
    li.appendChild(cb);

    const color = document.createElement('input');
    color.type = 'color';
    color.className = 'layer-color';
    color.value = layer.color || '#78909c';
    color.title = 'Farbe nur für die Menü-Anzeige';
    color.addEventListener('change', () => {
      pushUndo(snapshot());
      layer.color = color.value;
      save();
      renderLayers();
    });
    li.appendChild(color);

    const name = document.createElement('span');
    name.className = 'layer-name';
    name.textContent = layer.name;
    name.title = 'Doppelklick zum Umbenennen';
    name.addEventListener('dblclick', () => renameLayer(layer));
    li.appendChild(name);

    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = String(
      state.project.elements.filter((e) => (e.layerIds || []).includes(layer.id)).length
    );
    li.appendChild(count);

    if (!layer.system) {
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'layer-delete';
      del.textContent = '✕';
      del.title = 'Ebene löschen';
      del.addEventListener('click', () => deleteLayer(layer));
      li.appendChild(del);
    }
    return li;
  }

  function renderLayers() {
    const list = $('layer-list');
    list.textContent = '';
    for (const t of state.project.layers.filter((l) => !l.parentId)) {
      list.appendChild(layerRow(t, 0));
      if (!state.collapsedLayers[t.id]) {
        for (const c of state.project.layers.filter((l) => l.parentId === t.id)) {
          list.appendChild(layerRow(c, 1));
        }
      }
    }
  }

  function renameLayer(layer) {
    const name = window.prompt('Ebene umbenennen:', layer.name);
    if (!name || name === layer.name) return;
    pushUndo(snapshot());
    layer.name = name;
    save();
    render();
  }

  function deleteLayer(layer) {
    if (layer.system) return;
    const kids = state.project.layers.filter((l) => l.parentId === layer.id);
    if (kids.length) {
      window.alert('Ebene hat Unterebenen. Bitte zuerst diese entfernen.');
      return;
    }
    const affected = state.project.elements.filter((e) => (e.layerIds || []).includes(layer.id));
    const onlyHere = affected.filter((e) => e.layerIds.length === 1).length;
    const msg =
      'Ebene „' + layer.name + '“ löschen?\n' +
      (onlyHere
        ? onlyHere + ' Element(e) sind nur in dieser Ebene und werden mit gelöscht.'
        : 'Keine Element wird vollständig entfernt.');
    if (!window.confirm(msg)) return;
    pushUndo(snapshot());
    state.project.layers = state.project.layers.filter((l) => l.id !== layer.id);
    const remaining = [];
    for (const el of state.project.elements) {
      el.layerIds = (el.layerIds || []).filter((id) => id !== layer.id);
      if (el.layerIds.length) remaining.push(el);
    }
    state.project.elements = remaining;
    if (state.selection && !findElement(state.selection)) {
      state.selection = null;
      state.selectedVertex = null;
    }
    save();
    render();
  }

  function renderProperties() {
    propertiesBody.textContent = '';
    const el = selectedElement();
    if (!el) {
      const p = document.createElement('p');
      p.className = 'hint-text';
      p.textContent = 'Nichts ausgewählt.';
      propertiesBody.appendChild(p);
      return;
    }

    if (el.kind !== 'node') {
      const nameRow = document.createElement('label');
      nameRow.textContent = 'Name ';
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = el.name || '';
      nameInput.addEventListener('input', () => {
        el.name = nameInput.value;
        save();
        renderElements();
      });
      nameRow.appendChild(nameInput);
      propertiesBody.appendChild(nameRow);
    }

    if (el.kind === 'line' || el.kind === 'area') {
      const variants = el.kind === 'line' ? LINE_VARIANTS : AREA_VARIANTS;
      const variantRow = document.createElement('label');
      variantRow.textContent = el.kind === 'line' ? 'Linientyp ' : 'Flächentyp ';
      const variantSelect = document.createElement('select');
      for (const v of variants) {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.label;
        variantSelect.appendChild(opt);
      }
      variantSelect.value = el.variant;
      variantSelect.addEventListener('change', () => {
        el.variant = variantSelect.value;
        save();
        renderElements();
        renderProperties();
      });
      variantRow.appendChild(variantSelect);
      propertiesBody.appendChild(variantRow);
    }

    if (el.kind === 'node') {
      const typeRow = document.createElement('label');
      typeRow.textContent = 'Knotentyp ';
      const typeSelect = document.createElement('select');
      for (const t of [
        { id: 'junction', label: 'Kreuzung' },
        { id: 'roundabout', label: 'Kreisverkehr' },
      ]) {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.label;
        typeSelect.appendChild(opt);
      }
      typeSelect.value = el.nodeType || 'junction';
      typeSelect.addEventListener('change', () => {
        el.nodeType = typeSelect.value;
        save();
        renderElements();
      });
      typeRow.appendChild(typeSelect);
      propertiesBody.appendChild(typeRow);

      const connRow = document.createElement('label');
      connRow.className = 'checkbox';
      const connCb = document.createElement('input');
      connCb.type = 'checkbox';
      connCb.checked = el.connected !== false;
      connCb.addEventListener('change', () => {
        el.connected = connCb.checked;
        save();
        renderElements();
      });
      connRow.appendChild(connCb);
      connRow.appendChild(document.createTextNode(' Linien treffen sich wirklich'));
      propertiesBody.appendChild(connRow);
    }

    if (el.kind === 'line') {
      const segs = ensureSegments(el);
      const title = document.createElement('p');
      title.className = 'seg-title';
      title.textContent = 'Abschnitte:';
      propertiesBody.appendChild(title);
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        const row = document.createElement('div');
        row.className = 'segment-row';

        const head = document.createElement('label');
        head.textContent = 'Abschnitt ' + (i + 1);
        row.appendChild(head);

        const tunnelRow = document.createElement('label');
        const tunnelCb = document.createElement('input');
        tunnelCb.type = 'checkbox';
        tunnelCb.checked = !!seg.tunnel;
        tunnelCb.addEventListener('change', () => {
          seg.tunnel = tunnelCb.checked;
          save();
          renderElements();
        });
        tunnelRow.appendChild(tunnelCb);
        tunnelRow.appendChild(document.createTextNode(' Tunnel (verblasst)'));
        row.appendChild(tunnelRow);

        if (el.variant === 'railway') {
          const tracksRow = document.createElement('label');
          tracksRow.appendChild(document.createTextNode('Gleise '));
          const tracksInput = document.createElement('input');
          tracksInput.type = 'number';
          tracksInput.min = '1';
          tracksInput.step = '1';
          tracksInput.value = String(Math.max(1, seg.tracks || 1));
          tracksInput.addEventListener('change', () => {
            seg.tracks = Math.max(1, parseInt(tracksInput.value, 10) || 1);
            tracksInput.value = String(seg.tracks);
            save();
            renderElements();
          });
          tracksRow.appendChild(tracksInput);
          row.appendChild(tracksRow);
        }

        const widthRow = document.createElement('label');
        widthRow.appendChild(document.createTextNode('Breite (m) '));
        const widthInput = document.createElement('input');
        widthInput.type = 'number';
        widthInput.min = '0';
        widthInput.step = '0.5';
        widthInput.placeholder = String(Math.round(defaultWidthMeters(el, seg) * 10) / 10);
        if (seg.widthMeters > 0) widthInput.value = String(seg.widthMeters);
        widthInput.title = 'Leer = Standardbreite des Typs';
        widthInput.addEventListener('change', () => {
          const v = parseFloat(String(widthInput.value).replace(',', '.'));
          seg.widthMeters = v > 0 ? v : null;
          save();
          renderElements();
        });
        widthRow.appendChild(widthInput);
        row.appendChild(widthRow);

        propertiesBody.appendChild(row);
      }

      const branchBtn = document.createElement('button');
      branchBtn.type = 'button';
      branchBtn.textContent = 'Verzweigung starten …';
      branchBtn.title = 'Neue Linie von einem Punkt dieser Linie abzweigen';
      branchBtn.addEventListener('click', startBranch);
      propertiesBody.appendChild(branchBtn);
    }

    const layersTitle = document.createElement('p');
    layersTitle.className = 'seg-title';
    layersTitle.textContent = 'Ebenen (mehrfach möglich):';
    propertiesBody.appendChild(layersTitle);
    for (const layer of flatLayers()) {
      const row = document.createElement('label');
      row.className = 'checkbox';
      if (layer.parentId) row.style.paddingLeft = '14px';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = (el.layerIds || []).includes(layer.id);
      cb.addEventListener('change', () => {
        let ids = (el.layerIds || []).slice();
        if (cb.checked) {
          if (!ids.includes(layer.id)) ids.push(layer.id);
        } else {
          ids = ids.filter((id) => id !== layer.id);
          if (!ids.length) {
            window.alert('Ein Objekt braucht mindestens eine Ebene.');
            renderProperties();
            return;
          }
        }
        el.layerIds = ids;
        save();
        renderElements();
        renderLayers();
      });
      row.appendChild(cb);
      row.appendChild(document.createTextNode(layer.name));
      propertiesBody.appendChild(row);
    }

    const info = document.createElement('p');
    info.className = 'length';
    if (el.kind === 'line') {
      info.textContent = 'Länge: ' + G.formatLength(G.polylineLength(el.points), metersPerUnit());
    } else if (el.kind === 'area') {
      info.textContent = 'Fläche mit ' + el.points.length + ' Eckpunkten';
    } else {
      info.textContent = 'Verknüpfungspunkt';
    }
    propertiesBody.appendChild(info);

    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Element löschen';
    del.addEventListener('click', deleteSelected);
    propertiesBody.appendChild(del);
  }

  function renderScale() {
    const mpu = metersPerUnit();
    $('scale-status').textContent =
      mpu == null
        ? 'Nicht kalibriert. Breiten in Pixeln, Längen in Pixeln.'
        : 'Kalibriert: 1 px = ' + mpu.toFixed(4) + ' m – Breiten in realen Metern.';
    updateScaleBar();
  }

  function updateScaleBar() {
    const bar = $('scale-bar');
    const mpu = state.project ? metersPerUnit() : null;
    if (mpu == null) {
      bar.classList.remove('visible');
      return;
    }
    const targetPx = 120;
    const targetMeters = (targetPx / state.view.k) * mpu;
    const nice = G.niceScaleDistance(targetMeters);
    if (nice == null) {
      bar.classList.remove('visible');
      return;
    }
    bar.classList.add('visible');
    $('scale-bar-line').style.width = (nice / mpu) * state.view.k + 'px';
    $('scale-bar-label').textContent = G.formatMeters(nice);
  }

  function renderProjects() {
    const select = $('project-select');
    const index = S.loadIndex().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    select.textContent = '';
    for (const meta of index) {
      const opt = document.createElement('option');
      opt.value = meta.id;
      opt.textContent = meta.name;
      select.appendChild(opt);
    }
    if (state.project) select.value = state.project.id;
    $('project-name').value = state.project ? state.project.name : '';
  }

  function updateView() {
    viewport.setAttribute(
      'transform',
      'translate(' + state.view.x + ' ' + state.view.y + ') scale(' + state.view.k + ')'
    );
    renderGrid();
  }

  function updateHint() {
    let text = TOOL_HINTS[state.tool] || '';
    if (state.branchPicking) {
      text = 'Verzweigung: Klicke auf die Quelllinie, an der sie beginnen soll. (Escape bricht ab)';
    } else if (state.calibrateMeters != null) {
      text =
        'Kalibrierung: Klicke zwei Punkte, deren echte Entfernung ' +
        state.calibrateMeters +
        ' m beträgt. (' +
        state.calibratePoints.length +
        '/2)';
    } else if (state.tool === 'measure' && state.measure.length === 2) {
      const d = G.dist(state.measure[0], state.measure[1]);
      text = 'Distanz: ' + G.formatLength(d, metersPerUnit()) + ' – nächster Klick startet neue Messung.';
    }
    $('hint').textContent = text;
  }

  function render() {
    updateView();
    renderBackground();
    renderElements();
    renderOverlay();
    renderLayers();
    renderProperties();
    renderScale();
    renderProjects();
    updateUndoButtons();
    updateHint();
  }

  // ---------- Projects ----------

  function openProject(id) {
    const project = S.loadProject(id);
    if (!project) return;
    state.project = project;
    if (!state.project.background) state.project.background = null;
    state.selection = null;
    state.selectedVertex = null;
    state.draft = [];
    state.draftPreview = null;
    state.measure = [];
    state.measurePreview = null;
    state.calibrateMeters = null;
    state.calibratePoints = [];
    state.undoStack = [];
    state.redoStack = [];
    state.transactionSnapshot = null;
    state.branchPicking = false;
    state.branchSource = null;
    editSnapshot = null;
    render();
  }

  function createAndOpenProject() {
    const name = window.prompt('Name des neuen Projekts:', 'Neuer Stadtplan');
    if (!name) return;
    const project = S.createProject(name);
    S.saveProject(project);
    openProject(project.id);
  }

  function deleteCurrentProject() {
    if (!state.project) return;
    if (!window.confirm('Projekt „' + state.project.name + '“ wirklich löschen?')) return;
    S.deleteProject(state.project.id);
    const index = S.loadIndex();
    if (index.length) {
      openProject(index[0].id);
    } else {
      const project = S.createProject('Mein erster Stadtplan');
      S.saveProject(project);
      openProject(project.id);
    }
  }

  // ---------- Tools ----------

  function setTool(tool) {
    if (state.draft.length) finishDraft();
    state.tool = tool;
    state.branchPicking = false;
    state.branchSource = null;
    state.measure = [];
    state.measurePreview = null;
    state.calibrateMeters = null;
    state.calibratePoints = [];
    document.querySelectorAll('#tools .tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    svg.classList.toggle('panning', tool === 'pan');
    const drawing = tool === 'line' || tool === 'area';
    $('draw-options').style.display = drawing ? '' : 'none';
    $('line-variant-row').style.display = tool === 'line' ? '' : 'none';
    $('area-variant-row').style.display = tool === 'area' ? '' : 'none';
    renderOverlay();
    updateHint();
  }

  function finishDraft() {
    const pts = dedupePoints(state.draft, 2 / state.view.k);
    let created = null;
    if (state.tool === 'line' && pts.length >= 2) {
      created = {
        id: S.generateId('e'),
        kind: 'line',
        variant: state.lineVariant,
        name: state.currentName,
        layerIds: [S.defaultLayerFor({ kind: 'line', variant: state.lineVariant }) || 'roads'],
        points: pts,
        segments: pts.slice(0, -1).map(() => ({})),
      };
    } else if (state.tool === 'area' && pts.length >= 3) {
      created = {
        id: S.generateId('e'),
        kind: 'area',
        variant: state.areaVariant,
        name: state.currentName,
        layerIds: ['areas'],
        points: pts,
      };
    }
    if (created) {
      pushUndo(snapshot());
      state.project.elements.push(created);
      save();
    }
    state.draft = [];
    state.draftPreview = null;
    renderElements();
    renderOverlay();
    renderLayers();
  }

  function deleteSelected() {
    if (!state.selection) return;
    pushUndo(snapshot());
    state.project.elements = state.project.elements.filter((e) => e.id !== state.selection);
    state.selection = null;
    state.selectedVertex = null;
    save();
    renderElements();
    renderOverlay();
    renderProperties();
    renderLayers();
  }

  function deleteSelectedVertex() {
    const el = selectedElement();
    if (!el || el.kind === 'node' || state.selectedVertex == null) return false;
    const minCount = el.kind === 'area' ? 3 : 2;
    if (el.points.length <= minCount) return false;
    pushUndo(snapshot());
    const v = state.selectedVertex;
    const n = el.points.length - 1;
    el.points.splice(v, 1);
    if (el.kind === 'line') {
      const segs = el.segments || (el.segments = []);
      if (v === 0) segs.splice(0, 1);
      else if (v >= n) segs.splice(n - 1, 1);
      else segs.splice(v - 1, 2, segs[v - 1] || {});
      ensureSegments(el);
    }
    state.selectedVertex = null;
    save();
    renderElements();
    renderOverlay();
    renderProperties();
    return true;
  }

  function insertPointAt(world) {
    const el = selectedElement();
    if (!el || el.kind === 'node') return;
    const pts = el.points;
    const segCount = el.kind === 'area' ? pts.length : pts.length - 1;
    let best = null;
    for (let i = 0; i < segCount; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const cp = G.closestPointOnSegment(world, a, b);
      const d = G.dist(world, cp);
      if (!best || d < best.d) best = { d: d, cp: cp, index: i };
    }
    if (best && best.d <= 10 / state.view.k) {
      pushUndo(snapshot());
      pts.splice(best.index + 1, 0, best.cp);
      if (el.kind === 'line') {
        const segs = el.segments || (el.segments = []);
        const orig = segs[best.index] || {};
        segs.splice(best.index, 1, { ...orig }, { ...orig });
        ensureSegments(el);
      }
      save();
      renderElements();
      renderOverlay();
      renderProperties();
    }
  }

  function startBranch() {
    const el = selectedElement();
    if (!el || el.kind !== 'line') return;
    setTool('line');
    state.branchSource = el.id;
    state.branchPicking = true;
    updateHint();
  }

  function handleBranchPick(world) {
    const src = findElement(state.branchSource);
    if (src && src.kind === 'line') {
      let best = null;
      for (let i = 0; i < src.points.length - 1; i++) {
        const cp = G.closestPointOnSegment(world, src.points[i], src.points[i + 1]);
        const d = G.dist(world, cp);
        if (!best || d < best.d) best = { d: d, cp: cp, index: i };
      }
      if (best && best.d <= 12 / state.view.k) {
        pushUndo(snapshot());
        src.points.splice(best.index + 1, 0, best.cp);
        const segs = src.segments || (src.segments = []);
        const orig = segs[best.index] || {};
        segs.splice(best.index, 1, { ...orig }, { ...orig });
        ensureSegments(src);
        save();
        state.draft = [best.cp];
        state.draftPreview = null;
        state.branchPicking = false;
        state.branchSource = null;
        renderElements();
        renderOverlay();
        renderProperties();
        updateHint();
        return;
      }
    }
    updateHint();
  }

  function addNode(world) {
    pushUndo(snapshot());
    state.project.elements.push({
      id: S.generateId('e'),
      kind: 'node',
      variant: 'node',
      name: '',
      layerIds: ['roads'],
      nodeType: 'junction',
      connected: true,
      points: [world],
    });
    save();
    renderElements();
    renderLayers();
  }

  function startCalibration() {
    const input = window.prompt('Bekannte Entfernung in Metern eingeben (z. B. 100):', '100');
    if (input == null) return;
    const meters = parseFloat(String(input).replace(',', '.'));
    if (!(meters > 0)) return;
    state.calibrateMeters = meters;
    state.calibratePoints = [];
    state.measure = [];
    state.measurePreview = null;
    updateHint();
    renderOverlay();
  }

  function handleCalibrationClick(world) {
    state.calibratePoints.push(world);
    if (state.calibratePoints.length === 2) {
      const units = G.dist(state.calibratePoints[0], state.calibratePoints[1]);
      if (units > 0) {
        pushUndo(snapshot());
        state.project.scale = {
          calibrated: true,
          metersPerUnit: G.makeScale(state.calibrateMeters, units),
        };
        save();
      }
      state.calibrateMeters = null;
      state.calibratePoints = [];
      renderScale();
      renderElements();
    }
    renderOverlay();
    updateHint();
  }

  // ---------- Background image ----------

  function importBackground(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        state.project.background = {
          dataUrl: canvas.toDataURL('image/jpeg', 0.85),
          width: canvas.width,
          height: canvas.height,
          opacity: 0.5,
          sizePercent: 100,
        };
        save();
        renderBackground();
      };
      img.onerror = () => window.alert('Bild konnte nicht geladen werden.');
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function removeBackground() {
    if (!state.project.background) return;
    if (!window.confirm('Hintergrundbild entfernen?')) return;
    state.project.background = null;
    save();
    renderBackground();
  }

  // ---------- Export ----------

  function buildExportSvg() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const extend = (x1, y1, x2, y2) => {
      minX = Math.min(minX, x1);
      minY = Math.min(minY, y1);
      maxX = Math.max(maxX, x2);
      maxY = Math.max(maxY, y2);
    };
    const bg = state.project.background;
    if (bg) {
      const f = (bg.sizePercent || 100) / 100;
      extend(0, 0, bg.width * f, bg.height * f);
    }
    const hasContent = elementsGroup.querySelector(
      ':scope > path, :scope > circle, :scope > text, :scope > g'
    );
    if (hasContent) {
      const bb = elementsGroup.getBBox();
      extend(bb.x, bb.y, bb.x + bb.width, bb.y + bb.height);
    }
    if (!isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 800;
      maxY = 600;
    }
    const margin = 20;
    const vbX = minX - margin;
    const vbY = minY - margin;
    const vbW = Math.max(1, maxX - minX + margin * 2);
    const vbH = Math.max(1, maxY - minY + margin * 2);

    const clone = svg.cloneNode(true);
    const gridClone = clone.querySelector('#grid');
    if (gridClone) gridClone.textContent = '';
    const overlayClone = clone.querySelector('#overlay');
    if (overlayClone) overlayClone.textContent = '';
    clone.querySelectorAll('.selected').forEach((n) => n.classList.remove('selected'));
    clone.querySelector('#viewport').removeAttribute('transform');
    clone.setAttribute('viewBox', vbX + ' ' + vbY + ' ' + vbW + ' ' + vbH);
    clone.setAttribute('width', vbW);
    clone.setAttribute('height', vbH);
    const style = document.createElementNS(SVG_NS, 'style');
    style.textContent = EXPORT_CSS;
    clone.insertBefore(style, clone.firstChild);
    return {
      text: new XMLSerializer().serializeToString(clone),
      width: vbW,
      height: vbH,
    };
  }

  function exportSVG() {
    const result = buildExportSvg();
    downloadBlob(
      new Blob([result.text], { type: 'image/svg+xml;charset=utf-8' }),
      sanitizeName() + '.svg'
    );
  }

  function exportPNG() {
    const result = buildExportSvg();
    const blob = new Blob([result.text], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(2, 4000 / Math.max(result.width, result.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(result.width * scale));
      canvas.height = Math.max(1, Math.round(result.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((b) => {
        if (b) downloadBlob(b, sanitizeName() + '.png');
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      window.alert('PNG-Export fehlgeschlagen.');
    };
    img.src = url;
  }

  function exportPDF() {
    const result = buildExportSvg();
    $('print-area').innerHTML = result.text;
    window.alert('Im Druckdialog als Ziel „Als PDF speichern“ wählen.');
    window.print();
  }

  // ---------- Pointer / keyboard ----------

  function onPointerDown(evt) {
    if (evt.button === 1 || evt.button === 2 || state.spaceDown || state.tool === 'pan') {
      state.drag = {
        mode: 'pan',
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        startViewX: state.view.x,
        startViewY: state.view.y,
      };
      svg.setPointerCapture(evt.pointerId);
      evt.preventDefault();
      return;
    }

    const world = toWorld(evt);
    state.mouseWorld = world;

    if (state.calibrateMeters != null) {
      handleCalibrationClick(world);
      return;
    }

    if (state.tool === 'select') {
      const vertexTarget = evt.target.closest ? evt.target.closest('[data-vertex]') : null;
      if (vertexTarget) {
        state.selection = vertexTarget.dataset.id;
        state.selectedVertex = parseInt(vertexTarget.dataset.vertex, 10);
        state.drag = {
          mode: 'vertex',
          id: vertexTarget.dataset.id,
          index: state.selectedVertex,
        };
        beginTransaction();
        svg.setPointerCapture(evt.pointerId);
        renderElements();
        renderOverlay();
        renderProperties();
        return;
      }
      const tolerance = 8 / state.view.k;
      let hit = null;
      for (let i = state.project.elements.length - 1; i >= 0; i--) {
        const el = state.project.elements[i];
        if (!elementVisible(el)) continue;
        if (G.hitElement(el, world, tolerance)) {
          hit = el;
          break;
        }
      }
      if (hit) {
        state.selection = hit.id;
        state.selectedVertex = null;
        state.drag = {
          mode: 'move',
          id: hit.id,
          startWorld: world,
          origPoints: hit.points.map((p) => ({ x: p.x, y: p.y })),
        };
        beginTransaction();
        svg.setPointerCapture(evt.pointerId);
      } else {
        state.selection = null;
        state.selectedVertex = null;
      }
      renderElements();
      renderOverlay();
      renderProperties();
      return;
    }

    if (state.tool === 'line' || state.tool === 'area') {
      if (state.branchPicking) {
        handleBranchPick(world);
        return;
      }
      let p = world;
      const last = state.draft[state.draft.length - 1];
      if (state.snap45 && last) p = G.snapAngle(last, world, 45);
      state.draft.push(p);
      state.draftPreview = null;
      renderOverlay();
      return;
    }

    if (state.tool === 'node') {
      addNode(world);
      return;
    }

    if (state.tool === 'measure') {
      state.measure.push(world);
      state.measurePreview = null;
      if (state.measure.length > 2) state.measure = [world];
      renderOverlay();
      updateHint();
    }
  }

  function onPointerMove(evt) {
    const world = toWorld(evt);
    state.mouseWorld = world;

    if (state.drag && state.drag.mode === 'pan') {
      state.view.x = state.drag.startViewX + (evt.clientX - state.drag.startClientX);
      state.view.y = state.drag.startViewY + (evt.clientY - state.drag.startClientY);
      updateView();
      updateScaleBar();
      return;
    }

    if (state.drag && state.drag.mode === 'move') {
      const el = findElement(state.drag.id);
      if (el) {
        const dx = world.x - state.drag.startWorld.x;
        const dy = world.y - state.drag.startWorld.y;
        el.points = state.drag.origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy }));
        renderElements();
        renderOverlay();
        renderProperties();
      }
      return;
    }

    if (state.drag && state.drag.mode === 'vertex') {
      const el = findElement(state.drag.id);
      if (el) {
        el.points[state.drag.index] = world;
        renderElements();
        renderOverlay();
        renderProperties();
      }
      return;
    }

    if (state.draft.length) {
      const last = state.draft[state.draft.length - 1];
      state.draftPreview = state.snap45 ? G.snapAngle(last, world, 45) : world;
      renderOverlay();
      return;
    }

    if (state.tool === 'measure' && state.measure.length === 1) {
      state.measurePreview = world;
      renderOverlay();
      return;
    }

    if (state.calibrateMeters != null && state.calibratePoints.length === 1) {
      renderOverlay();
    }
  }

  function onPointerUp() {
    if (state.drag && (state.drag.mode === 'move' || state.drag.mode === 'vertex')) {
      commitTransaction();
      save();
      renderLayers();
    }
    state.drag = null;
  }

  function onDoubleClick(evt) {
    if (state.tool === 'line' || state.tool === 'area') {
      finishDraft();
      return;
    }
    if (state.tool === 'select') {
      insertPointAt(toWorld(evt));
    }
  }

  function onWheel(evt) {
    evt.preventDefault();
    const rect = svg.getBoundingClientRect();
    const px = evt.clientX - rect.left;
    const py = evt.clientY - rect.top;
    const factor = evt.deltaY < 0 ? 1.15 : 1 / 1.15;
    const newK = Math.min(40, Math.max(0.05, state.view.k * factor));
    const ratio = newK / state.view.k;
    state.view.x = px - (px - state.view.x) * ratio;
    state.view.y = py - (py - state.view.y) * ratio;
    state.view.k = newK;
    updateView();
    renderOverlay();
    updateScaleBar();
  }

  function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function onKeyDown(evt) {
    if ((evt.ctrlKey || evt.metaKey) && !isTypingTarget(evt.target)) {
      const k = evt.key.toLowerCase();
      if (k === 'z' && !evt.shiftKey) {
        undo();
        evt.preventDefault();
        return;
      }
      if (k === 'y' || (k === 'z' && evt.shiftKey)) {
        redo();
        evt.preventDefault();
        return;
      }
    }
    if (evt.code === 'Space' && !isTypingTarget(evt.target)) {
      state.spaceDown = true;
      evt.preventDefault();
      return;
    }
    if (isTypingTarget(evt.target)) return;

    if (evt.key === 'Escape') {
      if (state.branchPicking) {
        state.branchPicking = false;
        state.branchSource = null;
        setTool('select');
      } else if (state.draft.length) {
        state.draft = [];
        state.draftPreview = null;
        renderOverlay();
      } else if (state.measure.length) {
        state.measure = [];
        state.measurePreview = null;
        renderOverlay();
        updateHint();
      } else if (state.calibrateMeters != null) {
        state.calibrateMeters = null;
        state.calibratePoints = [];
        renderOverlay();
        updateHint();
      } else {
        setTool('select');
      }
      return;
    }
    if (evt.key === 'Enter') {
      if (state.draft.length) finishDraft();
      return;
    }
    if (evt.key === 'Delete' || evt.key === 'Backspace') {
      if (state.selection) {
        if (!deleteSelectedVertex()) deleteSelected();
        evt.preventDefault();
      }
      return;
    }
    const shortcuts = { v: 'select', l: 'line', a: 'area', m: 'measure', h: 'pan', n: 'node' };
    const tool = shortcuts[evt.key.toLowerCase()];
    if (tool) setTool(tool);
  }

  function onKeyUp(evt) {
    if (evt.code === 'Space') state.spaceDown = false;
  }

  // ---------- UI wiring ----------

  function fillVariants() {
    const lineSelect = $('draw-line-variant');
    for (const v of LINE_VARIANTS) {
      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = v.label;
      lineSelect.appendChild(opt);
    }
    lineSelect.value = state.lineVariant;
    lineSelect.addEventListener('change', () => {
      state.lineVariant = lineSelect.value;
    });

    const areaSelect = $('draw-area-variant');
    for (const v of AREA_VARIANTS) {
      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = v.label;
      areaSelect.appendChild(opt);
    }
    areaSelect.value = state.areaVariant;
    areaSelect.addEventListener('change', () => {
      state.areaVariant = areaSelect.value;
    });
  }

  function onPropertyEdit() {
    if (editSnapshot != null) {
      pushUndo(editSnapshot);
      editSnapshot = null;
    }
  }

  function wireUi() {
    document.querySelectorAll('#tools .tool').forEach((btn) => {
      btn.addEventListener('click', () => setTool(btn.dataset.tool));
    });

    $('undo').addEventListener('click', undo);
    $('redo').addEventListener('click', redo);

    propertiesBody.addEventListener('focusin', () => {
      if (editSnapshot == null) editSnapshot = snapshot();
    });
    propertiesBody.addEventListener('focusout', () => {
      editSnapshot = null;
    });
    propertiesBody.addEventListener('input', onPropertyEdit);
    propertiesBody.addEventListener('change', onPropertyEdit);

    $('draw-name').addEventListener('input', (evt) => {
      state.currentName = evt.target.value;
    });
    $('snap45').addEventListener('change', (evt) => {
      state.snap45 = evt.target.checked;
    });

    $('show-grid').addEventListener('change', (evt) => {
      state.showGrid = evt.target.checked;
      renderGrid();
    });
    $('show-labels').addEventListener('change', (evt) => {
      state.showLabels = evt.target.checked;
      renderElements();
    });

    $('layer-add').addEventListener('click', () => {
      const name = window.prompt('Name der neuen Ebene:', 'Neue Ebene');
      if (!name) return;
      pushUndo(snapshot());
      state.project.layers.push({
        id: S.generateId('l'),
        name: name,
        visible: true,
        parentId: null,
        color: '#78909c',
        system: false,
      });
      save();
      renderLayers();
    });

    $('scale-calibrate').addEventListener('click', startCalibration);

    $('bg-import').addEventListener('change', (evt) => {
      const file = evt.target.files && evt.target.files[0];
      if (file) importBackground(file);
      evt.target.value = '';
    });
    $('bg-opacity').addEventListener('input', (evt) => {
      if (!state.project.background) return;
      state.project.background.opacity = evt.target.value / 100;
      save();
      renderBackground();
    });
    $('bg-size').addEventListener('input', (evt) => {
      if (!state.project.background) return;
      state.project.background.sizePercent = parseInt(evt.target.value, 10) || 100;
      save();
      renderBackground();
    });
    $('bg-remove').addEventListener('click', removeBackground);

    $('export-svg').addEventListener('click', exportSVG);
    $('export-png').addEventListener('click', exportPNG);
    $('export-pdf').addEventListener('click', exportPDF);

    $('project-select').addEventListener('change', (evt) => openProject(evt.target.value));
    $('project-new').addEventListener('click', createAndOpenProject);
    $('project-delete').addEventListener('click', deleteCurrentProject);
    $('project-name').addEventListener('change', (evt) => {
      if (!state.project) return;
      if (evt.target.value) state.project.name = evt.target.value;
      save();
      renderProjects();
    });
    $('project-export').addEventListener('click', () => {
      if (state.project) S.exportProject(state.project);
    });
    $('project-import').addEventListener('change', (evt) => {
      const file = evt.target.files && evt.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const project = S.importProject(JSON.parse(reader.result));
          openProject(project.id);
        } catch (err) {
          window.alert('Import fehlgeschlagen: ' + err.message);
        }
        evt.target.value = '';
      };
      reader.readAsText(file);
    });

    window.addEventListener('afterprint', () => {
      $('print-area').innerHTML = '';
    });

    svg.addEventListener('pointerdown', onPointerDown);
    svg.addEventListener('pointermove', onPointerMove);
    svg.addEventListener('pointerup', onPointerUp);
    svg.addEventListener('dblclick', onDoubleClick);
    svg.addEventListener('wheel', onWheel, { passive: false });
    svg.addEventListener('contextmenu', (evt) => evt.preventDefault());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
  }

  function init() {
    $('app-version').textContent = 'v' + APP_VERSION;
    fillVariants();
    wireUi();
    setTool('select');
    let index = S.loadIndex();
    if (!index.length) {
      const project = S.createProject('Mein erster Stadtplan');
      S.saveProject(project);
      index = S.loadIndex();
    }
    index.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
    openProject(index[0].id);
  }

  init();
})();
