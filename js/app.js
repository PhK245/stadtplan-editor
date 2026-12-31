(function () {
  'use strict';

  const G = window.Geometry;
  const S = window.Storage;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const APP_VERSION = '1.5.0';

  const LINE_VARIANTS = [
    { id: 'alley', label: 'Gasse' },
    { id: 'street', label: 'Seitenstraße' },
    { id: 'mainRoad', label: 'Hauptstraße' },
    { id: 'nationalRoad', label: 'Nationalstraße' },
    { id: 'federalRoad', label: 'Bundesstraße' },
    { id: 'highway', label: 'Autobahn' },
    { id: 'tram', label: 'Straßenbahn' },
    { id: 'railway', label: 'Eisenbahn' },
    { id: 'ubahn', label: 'U-Bahn' },
    { id: 'bus', label: 'Bus' },
    { id: 'river', label: 'Fluss' },
    { id: 'other', label: 'Andere Linie' },
  ];
  const AREA_VARIANTS = [
    { id: 'park', label: 'Park' },
    { id: 'forest', label: 'Wald' },
    { id: 'water', label: 'Gewässer' },
    { id: 'publicBuilding', label: 'Öffentliches Gebäude' },
    { id: 'square', label: 'Platz' },
    { id: 'other', label: 'Andere Fläche' },
    { id: 'region', label: 'Verwaltungsgebiet' },
  ];

  const LANE_WIDTH_M = {
    alley: 2,
    street: 3.5,
    mainRoad: 6,
    nationalRoad: 6,
    federalRoad: 5,
    highway: 16,
  };
  const DEFAULT_WIDTH_M = { tram: 3, bus: 3, river: 8, other: 5 };
  const DEFAULT_WIDTH_PX = {
    alley: 2,
    street: 3,
    mainRoad: 5,
    nationalRoad: 5,
    federalRoad: 4,
    highway: 8,
    tram: 2.5,
    bus: 2.5,
    river: 4,
    other: 2,
  };
  const RAIL_GAUGE_M = 1.435;

  const VARIANT_COLORS = {
    alley: '#616161',
    street: '#616161',
    mainRoad: '#616161',
    nationalRoad: '#f9a825',
    federalRoad: '#f9a825',
    highway: '#14477b',
    tram: '#8e44ad',
    railway: '#000000',
    ubahn: '#6d4c41',
    bus: '#1565c0',
    river: '#42a5f5',
    other: '#616161',
  };

  const SETTINGS_KEY = 'stadtplan-editor.settings';
  const DEFAULT_SETTINGS = {
    labelSize: 10,
    areaLabelSize: 11,
    defaultLineVariant: 'street',
    defaultAreaVariant: 'park',
    defaultLanes: 2,
    defaultTracks: 1,
    showLabels: true,
  };
  const BUILDING_ICONS = {
    rathaus: '🏛️',
    schule: '🏫',
    krankenhaus: '🏥',
    stadion: '🏟️',
    sonstiges: '',
  };
  const BUILDING_TYPES = [
    { id: 'rathaus', label: 'Rathaus 🏛️' },
    { id: 'schule', label: 'Schule 🏫' },
    { id: 'krankenhaus', label: 'Krankenhaus 🏥' },
    { id: 'stadion', label: 'Stadion 🏟️' },
    { id: 'sonstiges', label: 'Sonstiges' },
  ];

  const LABEL_PRIORITY = {
    highway: 0,
    nationalRoad: 1,
    federalRoad: 1,
    mainRoad: 2,
    street: 3,
    alley: 4,
    tram: 5,
    railway: 5,
    ubahn: 5,
    bus: 5,
    river: 6,
    other: 7,
  };
  const LABEL_MIN_ZOOM = {
    highway: 0,
    nationalRoad: 0,
    federalRoad: 0,
    mainRoad: 0,
    street: 0.3,
    alley: 0.5,
    tram: 0.2,
    railway: 0.2,
    ubahn: 0.2,
    bus: 0.2,
    river: 0.15,
    other: 0.3,
  };
  const AREA_LABEL_MIN_ZOOM = 0.25;
  const STATION_LABEL_MIN_ZOOM = 0.3;
  const REGION_NAME_MAX_ZOOM = 0.25;

  const TOOL_HINTS = {
    select:
      'Auswählen: Element ziehen; Eckpunkt + Entf löscht Punkt; Doppelklick fügt Punkt ein; ' +
      'graue Kreuzungspunkte anklicken wird ein bearbeitbarer Knoten. (V)',
    line: 'Linie: Klicks setzen Punkte, Doppelklick/Enter beendet. Name bleibt für die nächste Linie. (L)',
    area: 'Fläche: Klicks setzen Eckpunkte; Doppelklick/Enter oder Klick auf den Startpunkt schließt sie. (A)',
    node: 'Kreisverkehr: Klick setzt die Position des Kreisverkehrs. (N)',
    station: 'Bahnhof: Klick auf eine Schienen-Linie (Eisenbahn, Straßenbahn, U-Bahn). (B)',
    measure: 'Messen: 2 Klicks = Distanz, ab 3 Klicks = Fläche; Doppelklick/Enter beendet. (M)',
    region:
      'Verwaltung: Gebiets-Grenzen zeichnen (Klicks, Doppelklick/Enter oder Startpunkt). ' +
      'Grenzen nur in diesem Modus; Namen auch im sehr weit herausgezoomten Normalbetrieb. (G)',
    pan: 'Verschieben: Ziehen (auch rechte Maustaste/Leertaste), Mausrad zoomt. (H)',
  };

  const EXPORT_CSS = [
    '.line-alley{stroke:#616161;fill:none}',
    '.line-street{stroke:#616161;fill:none}',
    '.line-mainRoad{stroke:#616161;fill:none}',
    '.line-nationalRoad,.line-federalRoad{stroke:#f9a825;fill:none}',
    '.line-highway{stroke:#14477b;fill:none}',
    '.line-tram{stroke:#8e44ad;stroke-dasharray:10 5;fill:none}',
    '.line-railway{stroke:#000;fill:none}',
    '.rail-overlay{stroke:#fff;fill:none}',
    '.line-ubahn{stroke:#6d4c41;fill:none}',
    '.line-bus{stroke:#1565c0;stroke-dasharray:8 4;fill:none}',
    '.line-river{stroke:#42a5f5;fill:none}',
    '.line-other{stroke:#616161;stroke-dasharray:4 4;fill:none}',
    '.seg.tunnel{opacity:0.35}',
    '.area-park{fill:#c8e6c9}',
    '.area-forest{fill:#2e7d32}',
    '.area-water{fill:#bbdefb}',
    '.area-publicBuilding{fill:#fb8c00}',
    '.area-square{fill:#616161;fill-opacity:0.35}',
    '.area-other{fill:#eeeeee}',
    '.area-region{fill:rgba(128,0,32,0.08);stroke:#800020;stroke-width:2;stroke-dasharray:6 4}',
    '.node-marker{fill:#fff;stroke:#d32f2f;stroke-width:2}',
    '.node-noconn{fill:none;stroke:#d32f2f;stroke-width:2;stroke-dasharray:2 2}',
    '.node-roundabout-ring{fill:none}',
    '.station-bahnhof{fill:#37474f;stroke:#fff;stroke-width:1.5}',
    '.station-halt{fill:#fff;stroke:#37474f;stroke-width:2}',
    '.station-ubahn{fill:#1565c0;stroke:#fff;stroke-width:1.5}',
    '.station-ubahn-text{fill:#fff;font-size:8px;font-weight:700;font-family:system-ui,sans-serif}',
    '.junction-auto{fill:#90a4ae;stroke:#fff;stroke-width:1}',
    '.el-label{fill:#555;font-family:system-ui,sans-serif;paint-order:stroke;stroke:#fff;stroke-width:3px}',
    '.area-label{fill:#37474f;stroke:none}',
    '.shield-bg{stroke:#fff;stroke-width:1.5}',
    '.shield-text{font-size:11px;font-weight:700;font-family:system-ui,sans-serif}',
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
    pendingColor: null,
    snap45: true,
    showGrid: false,
    showLabels: true,
    showStationNames: true,
    showStations: true,
    showUbahnStations: true,
    view: { x: 0, y: 0, k: 1 },
    measure: [],
    measurePreview: null,
    measureDone: false,
    regionDraw: false,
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
    segmentsExpanded: false,
    batchSelection: [],
    modalLayer: null,
    settings: null,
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

  function isSystemLayer(id) {
    const l = layerById(id);
    return !!(l && l.system);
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

  function topLayers() {
    return state.project.layers
      .filter((l) => !l.parentId)
      .slice()
      .sort((a, b) => (b.system ? 1 : 0) - (a.system ? 1 : 0));
  }

  function flatLayers() {
    const result = [];
    for (const t of topLayers()) {
      result.push(t);
      for (const c of state.project.layers.filter((l) => l.parentId === t.id)) result.push(c);
    }
    return result;
  }

  function layerIndexOf(el) {
    const id = (el.layerIds && el.layerIds[0]) || el.layerId;
    const i = state.project.layers.findIndex((l) => l.id === id);
    return i < 0 ? 999 : i;
  }

  function kindRank(el) {
    if (el.kind === 'area') return 0;
    if (el.kind === 'line') return 1;
    if (el.kind === 'node') return 2;
    return 3;
  }

  function orderedElements() {
    return state.project.elements.slice().sort((a, b) => {
      const r = kindRank(a) - kindRank(b);
      return r !== 0 ? r : layerIndexOf(a) - layerIndexOf(b);
    });
  }

  function defaultLayerId(kind, variant) {
    const id = S.defaultLayerFor({ kind, variant });
    const layers = state.project.layers;
    if (id && layers.some((l) => l.id === id)) return id;
    if (layers.some((l) => l.id === 'areas')) return 'areas';
    return layers.length ? layers[0].id : 'roads';
  }

  function layerColorFor(el) {
    const ids = el.layerIds || [];
    for (const id of ids) {
      const l = layerById(id);
      if (l && l.system && l.color) return l.color;
    }
    for (const id of ids) {
      const l = layerById(id);
      if (l && l.color) return l.color;
    }
    return null;
  }

  function nearestOnLine(line, world) {
    let best = null;
    for (let i = 0; i < line.points.length - 1; i++) {
      const a = line.points[i];
      const b = line.points[i + 1];
      const cp = G.closestPointOnSegment(world, a, b);
      const d = G.dist(world, cp);
      const len = G.dist(a, b);
      const t = len > 0 ? G.dist(a, cp) / len : 0;
      if (!best || d < best.d) best = { d: d, cp: cp, index: i, t: t };
    }
    return best;
  }

  function stationPosition(st) {
    const line = findElement(st.lineId);
    if (!line || line.points.length < 2) return null;
    const n = line.points.length - 1;
    const idx = Math.min(st.segIndex || 0, n - 1);
    const a = line.points[idx];
    const b = line.points[idx + 1];
    const t = Math.max(0, Math.min(1, st.t == null ? 0.5 : st.t));
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  function stationVisible(st) {
    const line = findElement(st.lineId);
    if (!line || !elementVisible(line)) return false;
    if (st.stationType === 'ubahnhof') return state.showUbahnStations;
    return state.showStations;
  }

  function descendantIds(id) {
    const out = [];
    const walk = (pid) => {
      for (const l of state.project.layers.filter((x) => x.parentId === pid)) {
        out.push(l.id);
        walk(l.id);
      }
    };
    walk(id);
    return out;
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
    } catch (e) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  }

  function applySettings() {
    const s = state.settings;
    state.lineVariant = s.defaultLineVariant;
    state.areaVariant = s.defaultAreaVariant;
    state.showLabels = s.showLabels;
    $('draw-line-variant').value = s.defaultLineVariant;
    $('draw-area-variant').value = s.defaultAreaVariant;
    $('show-labels').checked = s.showLabels;
  }

  function fillSettingsSelect(select, variants) {
    select.textContent = '';
    for (const v of variants) {
      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = v.label;
      select.appendChild(opt);
    }
  }

  function openSettingsModal() {
    fillSettingsSelect($('st-line-variant'), LINE_VARIANTS);
    fillSettingsSelect($('st-area-variant'), AREA_VARIANTS);
    const s = state.settings;
    $('st-label-size').value = s.labelSize;
    $('st-area-label-size').value = s.areaLabelSize;
    $('st-line-variant').value = s.defaultLineVariant;
    $('st-area-variant').value = s.defaultAreaVariant;
    $('st-lanes').value = s.defaultLanes;
    $('st-tracks').value = s.defaultTracks;
    $('st-show-labels').checked = s.showLabels;
    $('settings-backdrop').hidden = false;
  }

  function closeSettingsModal() {
    $('settings-backdrop').hidden = true;
  }

  function intSetting(value, min, max, fallback) {
    const n = parseInt(value, 10);
    if (isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function saveSettingsModal() {
    const s = state.settings;
    s.labelSize = intSetting($('st-label-size').value, 6, 24, DEFAULT_SETTINGS.labelSize);
    s.areaLabelSize = intSetting($('st-area-label-size').value, 6, 24, DEFAULT_SETTINGS.areaLabelSize);
    s.defaultLineVariant = $('st-line-variant').value;
    s.defaultAreaVariant = $('st-area-variant').value;
    s.defaultLanes = intSetting($('st-lanes').value, 1, 12, DEFAULT_SETTINGS.defaultLanes);
    s.defaultTracks = intSetting($('st-tracks').value, 1, 12, DEFAULT_SETTINGS.defaultTracks);
    s.showLabels = $('st-show-labels').checked;
    saveSettings();
    applySettings();
    closeSettingsModal();
    render();
  }

  function renderNodeList() {
    const ul = $('node-list');
    ul.textContent = '';
    const nodes = state.project.elements.filter((e) => e.kind === 'node');
    if (!nodes.length) {
      const li = document.createElement('li');
      li.className = 'hint-text';
      li.textContent = 'Keine Knoten.';
      ul.appendChild(li);
      return;
    }
    nodes.forEach((n, i) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'node-list-item' + (state.selection === n.id ? ' active' : '');
      btn.textContent = '⭘ Kreisverkehr ' + (i + 1);
      btn.addEventListener('click', () => {
        state.selection = n.id;
        state.selectedVertex = null;
        state.batchSelection = [];
        renderElements();
        renderOverlay();
        renderProperties();
        renderNodeList();
      });
      li.appendChild(btn);
      ul.appendChild(li);
    });
  }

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

  function defaultWidthMeters(el, seg) {
    const v = el.variant;
    if (LANE_WIDTH_M[v]) {
      const lanes = Math.max(1, (seg && seg.lanes) || state.settings.defaultLanes);
      return lanes * LANE_WIDTH_M[v];
    }
    if (v === 'railway' || v === 'ubahn') {
      const tracks = Math.max(1, (seg && seg.tracks) || state.settings.defaultTracks);
      return RAIL_GAUGE_M * tracks + 2;
    }
    return DEFAULT_WIDTH_M[v] || 5;
  }

  function segmentWidth(el, seg) {
    const mpu = metersPerUnit();
    const segWidth = seg && seg.widthMeters > 0 ? seg.widthMeters : null;
    if (mpu) {
      return (segWidth != null ? segWidth : defaultWidthMeters(el, seg)) / mpu;
    }
    const v = el.variant;
    if (LANE_WIDTH_M[v]) {
      const lanes = Math.max(1, (seg && seg.lanes) || state.settings.defaultLanes);
      return (DEFAULT_WIDTH_PX[v] || 3) * (lanes / 2);
    }
    if (v === 'railway' || v === 'ubahn') {
      const tracks = Math.max(1, (seg && seg.tracks) || state.settings.defaultTracks);
      return 3 * tracks;
    }
    return DEFAULT_WIDTH_PX[v] || 3;
  }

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
    const spacing = G.niceScaleDistance(30 / k) || 25;
    const defs = svgEl('defs');
    const pattern = svgEl('pattern', {
      id: 'dot-grid-pattern',
      width: spacing,
      height: spacing,
      patternUnits: 'userSpaceOnUse',
    });
    pattern.appendChild(svgEl('circle', { cx: spacing / 2, cy: spacing / 2, r: 1.2 / k, class: 'grid-dot' }));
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
    const orange = el.variant === 'nationalRoad' || el.variant === 'federalRoad';
    const w = 20 + name.length * 7;
    const h = 18;
    const g = svgEl('g', {
      class: 'highway-shield',
      transform: 'translate(' + pos.x + ' ' + pos.y + ')',
    });
    g.appendChild(
      svgEl('rect', {
        x: -w / 2,
        y: -h / 2,
        width: w,
        height: h,
        rx: 4,
        class: 'shield-bg',
        fill: orange ? '#f9a825' : '#14477b',
      })
    );
    const t = svgEl('text', {
      x: 0,
      y: 4,
      class: 'shield-text',
      'text-anchor': 'middle',
      fill: orange ? '#212121' : '#ffffff',
    });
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
      if (el.color) base.setAttribute('stroke', el.color);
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
    if (el.nodeType !== 'roundabout') return null;
    const p = el.points[0];
    const rv = el.roundaboutVariant || 'street';
    const color = VARIANT_COLORS[rv] || '#616161';
    const w = segmentWidth({ variant: rv }, {});
    const g = svgEl('g', { class: 'el' + selected });
    g.appendChild(
      svgEl('circle', {
        cx: p.x,
        cy: p.y,
        r: 8,
        class: 'node-roundabout-ring',
        stroke: color,
        'stroke-width': Math.max(2, w),
        fill: 'none',
      })
    );
    g.appendChild(svgEl('circle', { cx: p.x, cy: p.y, r: 2, fill: color }));
    return g;
  }

  function renderStation(st) {
    const pos = stationPosition(st);
    if (!pos) return null;
    const g = svgEl('g', { class: 'el' });
    if (st.stationType === 'ubahnhof') {
      g.appendChild(svgEl('circle', { cx: pos.x, cy: pos.y, r: 6, class: 'station-ubahn' }));
      const t = svgEl('text', { x: pos.x, y: pos.y + 3, class: 'station-ubahn-text', 'text-anchor': 'middle' });
      t.textContent = 'U';
      g.appendChild(t);
    } else if (st.stationType === 'haltestelle') {
      g.appendChild(svgEl('circle', { cx: pos.x, cy: pos.y, r: 4, class: 'station-halt' }));
    } else {
      g.appendChild(
        svgEl('rect', { x: pos.x - 5, y: pos.y - 5, width: 10, height: 10, class: 'station-bahnhof' })
      );
    }
    g.dataset.id = st.id;
    return g;
  }

  function renderElements() {
    elementsGroup.textContent = '';
    const defs = svgEl('defs');
    elementsGroup.appendChild(defs);
    const candidates = [];
    for (const el of orderedElements()) {
      if (el.kind === 'station') {
        if (!stationVisible(el)) continue;
        const marker = renderStation(el);
        if (marker) elementsGroup.appendChild(marker);
        if (el.name && el.showName !== false && state.showStationNames) {
          candidates.push({ type: 'station', el: el, priority: 20 });
        }
        continue;
      }
      if (!elementVisible(el)) continue;
      const selected = el.id === state.selection ? ' selected' : '';
      if (el.kind === 'node') {
        const node = renderNode(el, selected);
        if (node) {
          node.dataset.id = el.id;
          elementsGroup.appendChild(node);
        }
        continue;
      }
      const isRegion = el.kind === 'area' && el.variant === 'region';
      const showShape = !isRegion || state.tool === 'region';
      if (el.kind === 'line') {
        elementsGroup.appendChild(renderLineSegments(el, selected));
      } else if (showShape) {
        const path = svgEl('path', {
          d: pointsToPath(el.points, true),
          class: 'el area-' + el.variant + selected,
        });
        if (el.color) path.setAttribute('fill', el.color);
        path.dataset.id = el.id;
        elementsGroup.appendChild(path);
        if (el.variant === 'publicBuilding') {
          const c0 = G.polygonCentroid(el.points);
          const iconText = BUILDING_ICONS[el.buildingType || 'sonstiges'] || '';
          if (iconText) {
            const icon = svgEl('text', {
              x: c0.x,
              y: c0.y,
              class: 'area-icon',
              'text-anchor': 'middle',
              'dominant-baseline': 'central',
            });
            icon.textContent = iconText;
            elementsGroup.appendChild(icon);
          }
        }
      }
      if (el.kind === 'line' && el.name && state.showLabels) {
        const shield = ['highway', 'nationalRoad', 'federalRoad'].includes(el.variant);
        candidates.push({
          type: shield ? 'shield' : 'line',
          el: el,
          priority: LABEL_PRIORITY[el.variant] || 7,
        });
      } else if (el.kind === 'area' && el.name) {
        if (isRegion) {
          if (state.tool === 'region' || state.view.k <= REGION_NAME_MAX_ZOOM) {
            candidates.push({ type: 'area', el: el, priority: 15 });
          }
        } else if (state.showLabels) {
          candidates.push({ type: 'area', el: el, priority: 10 });
        }
      }
    }
    placeLabels(candidates, defs);
  }

  function labelCandidateRect(c) {
    const el = c.el;
    if (c.type === 'shield') {
      const pos = labelPosition(el.points);
      const w = 20 + el.name.length * 7;
      const h = 18;
      return { x: pos.x - w / 2, y: pos.y - h / 2, w: w, h: h };
    }
    if (c.type === 'line') {
      const pos = labelPosition(el.points);
      const fs = state.settings.labelSize;
      const w = el.name.length * fs * 0.6;
      const h = fs * 1.3;
      return { x: pos.x - w / 2, y: pos.y - h / 2, w: w, h: h };
    }
    if (c.type === 'area') {
      const cen = G.polygonCentroid(el.points);
      const fs = state.settings.areaLabelSize;
      const w = el.name.length * fs * 0.6;
      const h = fs * 1.3;
      const y = el.variant === 'publicBuilding' ? cen.y + 16 : cen.y;
      return { x: cen.x - w / 2, y: y - h / 2, w: w, h: h };
    }
    if (c.type === 'station') {
      const pos = stationPosition(el);
      if (!pos) return null;
      const fs = 10;
      const w = el.name.length * fs * 0.6;
      const h = fs * 1.3;
      return { x: pos.x + 8, y: pos.y - 8 - h, w: w, h: h };
    }
    return null;
  }

  function labelsOverlap(a, b) {
    const p = 2;
    return a.x < b.x + b.w + p && a.x + a.w + p > b.x && a.y < b.y + b.h + p && a.y + a.h + p > b.y;
  }

  function placeLabels(candidates, defs) {
    const placed = [];
    const k = state.view.k;
    const sorted = candidates.slice().sort((a, b) => a.priority - b.priority);
    for (const c of sorted) {
      if (c.type === 'line' || c.type === 'shield') {
        if (k < (LABEL_MIN_ZOOM[c.el.variant] || 0)) continue;
      } else if (c.type === 'area') {
        if (c.el.variant !== 'region' && k < AREA_LABEL_MIN_ZOOM) continue;
      } else if (c.type === 'station') {
        if (k < STATION_LABEL_MIN_ZOOM) continue;
      }
      const rect = labelCandidateRect(c);
      if (rect && placed.some((r) => labelsOverlap(r, rect))) continue;
      if (rect) placed.push(rect);
      renderLabelCandidate(c, defs);
    }
  }

  function renderLabelCandidate(c, defs) {
    const el = c.el;
    if (c.type === 'shield') {
      elementsGroup.appendChild(renderShield(el));
      return;
    }
    if (c.type === 'line') {
      const labelPoints = G.orientLabelPoints(el.points);
      const pathId = 'label-path-' + el.id;
      defs.appendChild(svgEl('path', { id: pathId, d: pointsToPath(labelPoints, false) }));
      const text = svgEl('text', {
        class: 'el-label',
        'font-size': state.settings.labelSize,
        'letter-spacing': 0.5,
      });
      const textPath = svgEl('textPath', {
        href: '#' + pathId,
        startOffset: '50%',
        'text-anchor': 'middle',
      });
      textPath.textContent = el.name;
      text.appendChild(textPath);
      elementsGroup.appendChild(text);
      return;
    }
    if (c.type === 'area') {
      const cen = G.polygonCentroid(el.points);
      const t = svgEl('text', {
        x: cen.x,
        y: el.variant === 'publicBuilding' ? cen.y + 16 : cen.y,
        class: 'el-label area-label',
        'text-anchor': 'middle',
        'font-size': state.settings.areaLabelSize,
      });
      t.textContent = el.name;
      const bounds = G.polygonBounds(el.points);
      const maxW = (bounds.maxX - bounds.minX) * 0.9;
      const baseFs = state.settings.areaLabelSize;
      const estW = el.name.length * baseFs * 0.6;
      if (maxW > 0 && estW > maxW) {
        t.setAttribute('font-size', Math.max(6, (baseFs * maxW) / estW));
      }
      elementsGroup.appendChild(t);
      return;
    }
    if (c.type === 'station') {
      const pos = stationPosition(el);
      if (!pos) return;
      const label = svgEl('text', { x: pos.x + 8, y: pos.y - 8, class: 'station-label' });
      label.textContent = el.name;
      elementsGroup.appendChild(label);
    }
  }

  function renderOverlay() {
    overlayGroup.textContent = '';
    const k = state.view.k;

    const sel = selectedElement();
    if (sel && state.tool === 'select' && (sel.kind === 'line' || sel.kind === 'area')) {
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
      state.draft.forEach((p, i) => {
        overlayGroup.appendChild(
          svgEl('circle', {
            cx: p.x,
            cy: p.y,
            r: (i === 0 ? 5 : 3) / k,
            class: 'draft-point' + (i === 0 ? ' start' : ''),
          })
        );
      });
    }

    if (state.measure.length) {
      const pts =
        state.measurePreview && !state.measureDone
          ? state.measure.concat([state.measurePreview])
          : state.measure;
      if (pts.length >= 3) {
        overlayGroup.appendChild(svgEl('path', { d: pointsToPath(pts, true), class: 'measure-area' }));
      } else if (pts.length >= 2) {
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

    const icon = document.createElement('span');
    icon.className = 'layer-icon';
    icon.textContent = layer.icon || '🔹';
    li.appendChild(icon);

    const name = document.createElement('span');
    name.className = 'layer-name';
    name.textContent = layer.name;
    name.title = 'Doppelklick zum Bearbeiten';
    name.addEventListener('dblclick', () => openLayerModal(layer));
    li.appendChild(name);

    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = String(
      state.project.elements.filter((e) => (e.layerIds || []).includes(layer.id)).length
    );
    li.appendChild(count);

    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'layer-move';
    up.textContent = '▲';
    up.title = 'Nach oben sortieren';
    up.addEventListener('click', () => moveLayer(layer, -1));
    li.appendChild(up);

    const down = document.createElement('button');
    down.type = 'button';
    down.className = 'layer-move';
    down.textContent = '▼';
    down.title = 'Nach unten sortieren';
    down.addEventListener('click', () => moveLayer(layer, 1));
    li.appendChild(down);

    if (layer.system) {
      const lock = document.createElement('span');
      lock.className = 'layer-lock';
      lock.textContent = '🔒';
      lock.title = 'Feste Ebene – nicht löschbar';
      li.appendChild(lock);
    } else {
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
    const appendGroup = (t) => {
      list.appendChild(layerRow(t, 0));
      if (!state.collapsedLayers[t.id]) {
        for (const c of state.project.layers.filter((l) => l.parentId === t.id)) {
          list.appendChild(layerRow(c, 1));
        }
      }
    };
    const tops = topLayers();
    tops.filter((t) => t.system).forEach(appendGroup);
    const custom = tops.filter((t) => !t.system);
    if (custom.length) {
      const header = document.createElement('li');
      header.className = 'layer-group-header';
      header.textContent = 'Eigene Ebenen';
      list.appendChild(header);
      custom.forEach(appendGroup);
    }
  }

  function moveLayer(layer, dir) {
    const siblings = state.project.layers.filter(
      (l) => (l.parentId || null) === (layer.parentId || null)
    );
    const idx = siblings.findIndex((l) => l.id === layer.id);
    const swapWith = siblings[idx + dir];
    if (!swapWith) return;
    pushUndo(snapshot());
    const arr = state.project.layers;
    const i = arr.findIndex((l) => l.id === layer.id);
    const j = arr.findIndex((l) => l.id === swapWith.id);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
    save();
    renderLayers();
    renderElements();
  }

  function openLayerModal(layer) {
    state.modalLayer = layer || null;
    $('layer-modal-title').textContent = layer ? 'Ebene bearbeiten' : 'Ebene hinzufügen';
    $('lm-name').value = layer ? layer.name : '';
    $('lm-color').value = layer && layer.color ? layer.color : '#78909c';
    $('lm-icon').value = layer && layer.icon ? layer.icon : '';
    const parentSelect = $('lm-parent');
    parentSelect.textContent = '';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = '— keine (oberste Ebene) —';
    parentSelect.appendChild(none);
    for (const l of flatLayers()) {
      if (layer && l.id === layer.id) continue;
      const opt = document.createElement('option');
      opt.value = l.id;
      opt.textContent = (l.parentId ? '– ' : '') + l.name;
      parentSelect.appendChild(opt);
    }
    parentSelect.value = layer && layer.parentId ? layer.parentId : '';
    parentSelect.disabled = !!(layer && layer.system);
    $('modal-backdrop').hidden = false;
  }

  function closeLayerModal() {
    $('modal-backdrop').hidden = true;
    state.modalLayer = null;
  }

  function saveLayerModal() {
    const name = $('lm-name').value.trim();
    if (!name) return;
    const parentId = $('lm-parent').value || null;
    const color = $('lm-color').value;
    const icon = $('lm-icon').value || '🔹';
    pushUndo(snapshot());
    if (state.modalLayer) {
      const l = state.modalLayer;
      l.name = name;
      l.color = color;
      l.icon = icon;
      if (!l.system) l.parentId = parentId;
    } else {
      state.project.layers.push({
        id: S.generateId('l'),
        name: name,
        parentId: parentId,
        color: color,
        icon: icon,
        visible: true,
        system: false,
      });
    }
    save();
    closeLayerModal();
    renderLayers();
    renderElements();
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

  function infoBlock(el) {
    const div = document.createElement('p');
    div.className = 'length info-block';
    let text = '';
    if (el.kind === 'line') {
      text = 'Länge: ' + G.formatLength(G.polylineLength(el.points), metersPerUnit());
    } else if (el.kind === 'area') {
      text = 'Fläche: ' + G.formatAreaUnits(G.polygonArea(el.points), metersPerUnit());
    } else if (el.kind === 'station') {
      const line = findElement(el.lineId);
      text = 'Station' + (line && line.name ? ' an „' + line.name + '“' : '');
    } else {
      text = 'Verknüpfungspunkt';
    }
    div.textContent = text;
    const color = layerColorFor(el);
    if (color) {
      div.style.borderLeft = '4px solid ' + color;
      div.style.background = color + '22';
      div.style.padding = '4px';
    }
    return div;
  }

  function applyToSelectedSegments(segs, fn) {
    if (!state.batchSelection.length) {
      window.alert('Bitte mindestens einen Abschnitt auswählen.');
      return;
    }
    pushUndo(snapshot());
    for (const i of state.batchSelection) {
      if (segs[i]) fn(segs[i], i);
    }
    save();
    renderElements();
  }

  function renderSegmentEditor(el) {
    const segs = ensureSegments(el);
    state.batchSelection = state.batchSelection.filter((i) => i < segs.length);
    const isRoad = !!LANE_WIDTH_M[el.variant];
    const isRail = el.variant === 'railway' || el.variant === 'ubahn';

    const title = document.createElement('p');
    title.className = 'seg-title';
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.textContent = (state.segmentsExpanded ? '▼' : '▶') + ' Abschnitte (' + segs.length + ')';
    toggleBtn.addEventListener('click', () => {
      state.segmentsExpanded = !state.segmentsExpanded;
      renderProperties();
    });
    title.appendChild(toggleBtn);
    propertiesBody.appendChild(title);

    segs.forEach((seg, i) => {
      const row = document.createElement('div');
      row.className = 'segment-row' + (state.batchSelection.includes(i) ? ' selected' : '');
      const head = document.createElement('label');
      head.className = 'checkbox';
      const selCb = document.createElement('input');
      selCb.type = 'checkbox';
      selCb.checked = state.batchSelection.includes(i);
      selCb.addEventListener('change', () => {
        if (selCb.checked) {
          if (!state.batchSelection.includes(i)) state.batchSelection.push(i);
        } else {
          state.batchSelection = state.batchSelection.filter((x) => x !== i);
        }
      });
      head.appendChild(selCb);
      head.appendChild(document.createTextNode('Abschnitt ' + (i + 1) + ' auswählen'));
      row.appendChild(head);

      if (state.segmentsExpanded) {
        const tunnelRow = document.createElement('label');
        tunnelRow.className = 'checkbox';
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

        if (isRoad) {
          const lanesRow = document.createElement('label');
          lanesRow.appendChild(document.createTextNode('Spuren '));
          const lanesInput = document.createElement('input');
          lanesInput.type = 'number';
          lanesInput.min = '1';
          lanesInput.step = '1';
          lanesInput.value = String(Math.max(1, seg.lanes || state.settings.defaultLanes));
          lanesInput.addEventListener('change', () => {
            seg.lanes = Math.max(1, parseInt(lanesInput.value, 10) || state.settings.defaultLanes);
            lanesInput.value = String(seg.lanes);
            save();
            renderElements();
          });
          lanesRow.appendChild(lanesInput);
          row.appendChild(lanesRow);
        }

        if (isRail) {
          const tracksRow = document.createElement('label');
          tracksRow.appendChild(document.createTextNode('Gleise '));
          const tracksInput = document.createElement('input');
          tracksInput.type = 'number';
          tracksInput.min = '1';
          tracksInput.step = '1';
          tracksInput.value = String(Math.max(1, seg.tracks || state.settings.defaultTracks));
          tracksInput.addEventListener('change', () => {
            seg.tracks = Math.max(1, parseInt(tracksInput.value, 10) || state.settings.defaultTracks);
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
        widthInput.title = 'Leer = Standardbreite';
        widthInput.addEventListener('change', () => {
          const v = parseFloat(String(widthInput.value).replace(',', '.'));
          seg.widthMeters = v > 0 ? v : null;
          save();
          renderElements();
        });
        widthRow.appendChild(widthInput);
        row.appendChild(widthRow);
      }
      propertiesBody.appendChild(row);
    });

    const bar = document.createElement('div');
    bar.className = 'segment-batch';
    const info = document.createElement('span');
    info.textContent = 'Auswahl: ' + state.batchSelection.length + ' ';
    bar.appendChild(info);
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.textContent = 'Alle';
    allBtn.addEventListener('click', () => {
      state.batchSelection = segs.map((_, i) => i);
      renderProperties();
    });
    const noneBtn = document.createElement('button');
    noneBtn.type = 'button';
    noneBtn.textContent = 'Keine';
    noneBtn.addEventListener('click', () => {
      state.batchSelection = [];
      renderProperties();
    });
    bar.appendChild(allBtn);
    bar.appendChild(noneBtn);
    const tOn = document.createElement('button');
    tOn.type = 'button';
    tOn.textContent = 'Tunnel setzen';
    tOn.addEventListener('click', () => applyToSelectedSegments(segs, (s) => { s.tunnel = true; }));
    const tOff = document.createElement('button');
    tOff.type = 'button';
    tOff.textContent = 'Tunnel entfernen';
    tOff.addEventListener('click', () => applyToSelectedSegments(segs, (s) => { s.tunnel = false; }));
    bar.appendChild(tOn);
    bar.appendChild(tOff);

    if (isRoad) {
      const l = document.createElement('label');
      l.appendChild(document.createTextNode('Spuren '));
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '1';
      inp.value = String(state.settings.defaultLanes);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Setzen';
      b.addEventListener('click', () => {
        const v = Math.max(1, parseInt(inp.value, 10) || state.settings.defaultLanes);
        applyToSelectedSegments(segs, (s) => { s.lanes = v; });
      });
      l.appendChild(inp);
      l.appendChild(b);
      bar.appendChild(l);
    }
    if (isRail) {
      const l = document.createElement('label');
      l.appendChild(document.createTextNode('Gleise '));
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '1';
      inp.value = String(state.settings.defaultTracks);
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Setzen';
      b.addEventListener('click', () => {
        const v = Math.max(1, parseInt(inp.value, 10) || state.settings.defaultTracks);
        applyToSelectedSegments(segs, (s) => { s.tracks = v; });
      });
      l.appendChild(inp);
      l.appendChild(b);
      bar.appendChild(l);
    }
    const wl = document.createElement('label');
    wl.appendChild(document.createTextNode('Breite (m) '));
    const win = document.createElement('input');
    win.type = 'number';
    win.step = '0.5';
    const wb = document.createElement('button');
    wb.type = 'button';
    wb.textContent = 'Setzen';
    wb.addEventListener('click', () => {
      const v = parseFloat(String(win.value).replace(',', '.'));
      if (v > 0) applyToSelectedSegments(segs, (s) => { s.widthMeters = v; });
    });
    wl.appendChild(win);
    wl.appendChild(wb);
    bar.appendChild(wl);
    propertiesBody.appendChild(bar);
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

    propertiesBody.appendChild(infoBlock(el));

    if (el.kind === 'station') {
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
      const showRow = document.createElement('label');
      showRow.className = 'checkbox';
      const showCb = document.createElement('input');
      showCb.type = 'checkbox';
      showCb.checked = el.showName !== false;
      showCb.addEventListener('change', () => {
        el.showName = showCb.checked;
        save();
        renderElements();
      });
      showRow.appendChild(showCb);
      showRow.appendChild(document.createTextNode(' Name anzeigen'));
      propertiesBody.appendChild(showRow);
      const typeRow = document.createElement('label');
      typeRow.textContent = 'Stationstyp ';
      const typeSelect = document.createElement('select');
      for (const t of [
        { id: 'bahnhof', label: 'Bahnhof' },
        { id: 'haltestelle', label: 'Haltepunkt' },
        { id: 'ubahnhof', label: 'U-Bahnhof' },
      ]) {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.label;
        typeSelect.appendChild(opt);
      }
      typeSelect.value = el.stationType || 'bahnhof';
      typeSelect.addEventListener('change', () => {
        el.stationType = typeSelect.value;
        save();
        renderElements();
      });
      typeRow.appendChild(typeSelect);
      propertiesBody.appendChild(typeRow);
      const delStation = document.createElement('button');
      delStation.type = 'button';
      delStation.textContent = 'Element löschen';
      delStation.addEventListener('click', deleteSelected);
      propertiesBody.appendChild(delStation);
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
        const oldTarget = S.defaultLayerFor({ kind: el.kind, variant: el.variant });
        el.variant = variantSelect.value;
        const newTarget = S.defaultLayerFor({ kind: el.kind, variant: el.variant });
        const ids = (el.layerIds || []).filter((id) => !isSystemLayer(id) && id !== oldTarget);
        if (newTarget) {
          for (const id of S.withParents([newTarget], state.project.layers)) {
            if (!ids.includes(id)) ids.push(id);
          }
        }
        el.layerIds = ids;
        save();
        renderElements();
        renderLayers();
        renderProperties();
      });
      variantRow.appendChild(variantSelect);
      propertiesBody.appendChild(variantRow);

      const colorRow = document.createElement('label');
      colorRow.textContent = 'Eigene Farbe ';
      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.value = el.color || VARIANT_COLORS[el.variant] || '#888888';
      colorInput.addEventListener('change', () => {
        el.color = colorInput.value;
        save();
        renderElements();
      });
      colorRow.appendChild(colorInput);
      const clearColor = document.createElement('button');
      clearColor.type = 'button';
      clearColor.textContent = 'Farbe entfernen';
      clearColor.addEventListener('click', () => {
        pushUndo(snapshot());
        el.color = null;
        save();
        renderElements();
        renderProperties();
      });
      colorRow.appendChild(clearColor);
      propertiesBody.appendChild(colorRow);
      if (el.kind === 'area' && el.variant === 'publicBuilding') {
        const btRow = document.createElement('label');
        btRow.textContent = 'Gebäudetyp ';
        const btSelect = document.createElement('select');
        for (const b of BUILDING_TYPES) {
          const opt = document.createElement('option');
          opt.value = b.id;
          opt.textContent = b.label;
          btSelect.appendChild(opt);
        }
        btSelect.value = el.buildingType || 'sonstiges';
        btSelect.addEventListener('change', () => {
          el.buildingType = btSelect.value;
          save();
          renderElements();
        });
        btRow.appendChild(btSelect);
        propertiesBody.appendChild(btRow);
      }
    }

    if (el.kind === 'node') {
      if (el.nodeType === 'roundabout') {
        const rvRow = document.createElement('label');
        rvRow.textContent = 'Kreisverkehr-Stil ';
        const rvSelect = document.createElement('select');
        for (const v of LINE_VARIANTS) {
          const opt = document.createElement('option');
          opt.value = v.id;
          opt.textContent = v.label;
          rvSelect.appendChild(opt);
        }
        rvSelect.value = el.roundaboutVariant || 'street';
        rvSelect.addEventListener('change', () => {
          el.roundaboutVariant = rvSelect.value;
          save();
          renderElements();
        });
        rvRow.appendChild(rvSelect);
        propertiesBody.appendChild(rvRow);
      }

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
      const branchBtn = document.createElement('button');
      branchBtn.type = 'button';
      branchBtn.textContent = 'Verzweigung starten …';
      branchBtn.title = 'Neue Linie von einem Punkt dieser Linie abzweigen (übernimmt Attribute)';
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
          for (const id of S.withParents([layer.id], state.project.layers)) {
            if (!ids.includes(id)) ids.push(id);
          }
        } else {
          const removeSet = new Set([layer.id, ...descendantIds(layer.id)]);
          ids = ids.filter((id) => !removeSet.has(id));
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
        renderProperties();
      });
      row.appendChild(cb);
      row.appendChild(document.createTextNode((layer.icon ? layer.icon + ' ' : '') + layer.name));
      propertiesBody.appendChild(row);
    }

    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Element löschen';
    del.addEventListener('click', deleteSelected);
    propertiesBody.appendChild(del);

    if (el.kind === 'line') {
      renderSegmentEditor(el);
    }
  }
  function renderScale() {
    const mpu = metersPerUnit();
    $('scale-status').textContent =
      mpu == null
        ? 'Nicht kalibriert. Breiten und Längen in Pixeln.'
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
    $('zoom-indicator').textContent = 'Zoom ' + Math.round(state.view.k * 100) + '%';
    renderGrid();
  }

  function updateHint() {
    if (state.tool === 'region' && !state.regionDraw) {
      $('hint').textContent =
        'Verwaltungs-Modus: Alle Gebiete sichtbar. „＋ Neues Gebiet“ zum Zeichnen; Gebiete sind hier anklickbar.';
      return;
    }
    let text = TOOL_HINTS[state.tool] || '';
    const mpu = state.project ? metersPerUnit() : null;
    if (state.branchPicking) {
      text = 'Verzweigung: Klicke auf die Quelllinie, an der sie beginnen soll. (Escape bricht ab)';
    } else if (state.calibrateMeters != null) {
      text =
        'Kalibrierung: Klicke zwei Punkte, deren echte Entfernung ' +
        state.calibrateMeters +
        ' m beträgt. (' +
        state.calibratePoints.length +
        '/2)';
    } else if (state.tool === 'measure') {
      const pts = state.measure;
      if (state.measureDone && pts.length >= 3) {
        text = 'Fläche: ' + G.formatAreaUnits(G.polygonArea(pts), mpu) + ' – neuer Klick startet neu.';
      } else if (pts.length >= 3) {
        text = 'Fläche: ' + G.formatAreaUnits(G.polygonArea(pts), mpu) + ' – Doppelklick/Enter beendet.';
      } else if (pts.length === 2) {
        text = 'Distanz: ' + G.formatLength(G.dist(pts[0], pts[1]), mpu) + ' – weiterer Klick für Fläche.';
      }
    }
    $('hint').textContent = text;
  }

  function render() {
    updateView();
    renderBackground();
    renderElements();
    renderOverlay();
    renderLayers();
    renderNodeList();
    renderProperties();
    renderScale();
    renderProjects();
    updateUndoButtons();
    updateHint();
  }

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
    state.measureDone = false;
    state.calibrateMeters = null;
    state.calibratePoints = [];
    state.undoStack = [];
    state.redoStack = [];
    state.transactionSnapshot = null;
    state.branchPicking = false;
    state.branchSource = null;
    state.batchSelection = [];
    state.pendingColor = null;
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

  function setTool(tool) {
    if (state.draft.length) finishDraft();
    const prevSelection = selectedElement();
    state.tool = tool;
    state.branchPicking = false;
    state.branchSource = null;
    state.pendingColor = null;
    state.measure = [];
    state.measurePreview = null;
    state.measureDone = false;
    state.calibrateMeters = null;
    state.calibratePoints = [];
    state.batchSelection = [];
    if (tool !== 'region') state.regionDraw = false;
    if (tool !== 'region' && prevSelection && prevSelection.variant === 'region') {
      state.selection = null;
      state.selectedVertex = null;
    }
    document.querySelectorAll('#tools .tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    svg.classList.toggle('panning', tool === 'pan');
    document.body.classList.toggle('region-mode', tool === 'region');
    updateRegionUI();
    renderOverlay();
    renderElements();
    renderProperties();
    updateHint();
  }

  function updateRegionUI() {
    const inRegion = state.tool === 'region';
    $('region-panel').style.display = inRegion ? '' : 'none';
    $('region-add').style.display = inRegion && !state.regionDraw ? '' : 'none';
    const drawing =
      state.tool === 'line' || state.tool === 'area' || (inRegion && state.regionDraw);
    $('draw-options').style.display = drawing ? '' : 'none';
    $('line-variant-row').style.display = state.tool === 'line' ? '' : 'none';
    $('area-variant-row').style.display = state.tool === 'area' ? '' : 'none';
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
        color: state.pendingColor || null,
        layerIds: S.withParents([defaultLayerId('line', state.lineVariant)], state.project.layers),
        points: pts,
        segments: pts.slice(0, -1).map(() => ({})),
      };
    } else if ((state.tool === 'area' || state.tool === 'region') && pts.length >= 3) {
      const variant = state.tool === 'region' ? 'region' : state.areaVariant;
      created = {
        id: S.generateId('e'),
        kind: 'area',
        variant: variant,
        name: state.currentName,
        layerIds: S.withParents([defaultLayerId('area', variant)], state.project.layers),
        points: pts,
      };
    }
    if (created) {
      pushUndo(snapshot());
      state.project.elements.push(created);
      save();
      if (created.kind === 'line') {
        state.currentName = '';
        $('draw-name').value = '';
      }
      if (created.variant === 'region') {
        state.regionDraw = false;
        updateRegionUI();
      }
    }
    state.pendingColor = null;
    state.draft = [];
    state.draftPreview = null;
    renderElements();
    renderOverlay();
    renderLayers();
  }

  function deleteSelected() {
    if (!state.selection) return;
    pushUndo(snapshot());
    const el = selectedElement();
    state.project.elements = state.project.elements.filter((e) => e.id !== state.selection);
    if (el && el.kind === 'line') {
      state.project.elements = state.project.elements.filter((e) => e.lineId !== el.id);
    }
    state.selection = null;
    state.selectedVertex = null;
    state.batchSelection = [];
    save();
    renderElements();
    renderOverlay();
    renderProperties();
    renderLayers();
  }

  function deleteSelectedVertex() {
    const el = selectedElement();
    if (!el || (el.kind !== 'line' && el.kind !== 'area') || state.selectedVertex == null) {
      return false;
    }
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
    if (!el || (el.kind !== 'line' && el.kind !== 'area')) return;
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
      const best = nearestOnLine(src, world);
      if (best && best.d <= 12 / state.view.k) {
        pushUndo(snapshot());
        src.points.splice(best.index + 1, 0, best.cp);
        const segs = src.segments || (src.segments = []);
        const orig = segs[best.index] || {};
        segs.splice(best.index, 1, { ...orig }, { ...orig });
        ensureSegments(src);
        save();
        state.lineVariant = src.variant;
        $('draw-line-variant').value = src.variant;
        state.currentName = src.name || '';
        $('draw-name').value = state.currentName;
        state.pendingColor = src.color || null;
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
      layerIds: S.withParents(['roads'], state.project.layers),
      nodeType: 'roundabout',
      connected: true,
      roundaboutVariant: 'street',
      points: [world],
    });
    save();
    renderElements();
    renderLayers();
  }

  function addStation(world) {
    const candidates = state.project.elements.filter(
      (e) =>
        e.kind === 'line' &&
        ['railway', 'tram', 'ubahn'].includes(e.variant) &&
        elementVisible(e)
    );
    let best = null;
    let bestLine = null;
    for (const line of candidates) {
      const near = nearestOnLine(line, world);
      if (near && (!best || near.d < best.d)) {
        best = near;
        bestLine = line;
      }
    }
    if (best && bestLine && best.d <= 15 / state.view.k) {
      pushUndo(snapshot());
      state.project.elements.push({
        id: S.generateId('e'),
        kind: 'station',
        variant: 'station',
        stationType: 'bahnhof',
        lineId: bestLine.id,
        segIndex: best.index,
        t: best.t,
        layerIds: S.withParents([bestLine.layerIds[0] || 'rail'], state.project.layers),
        points: [],
      });
      save();
      renderElements();
      renderLayers();
    } else {
      window.alert('Bitte auf einer Schienen-Linie klicken (Eisenbahn, Straßenbahn oder U-Bahn).');
    }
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
    state.measureDone = false;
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
      ':scope > path, :scope > circle, :scope > text, :scope > g, :scope > rect'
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
        state.batchSelection = [];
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
      const ordered = orderedElements();
      for (let i = ordered.length - 1; i >= 0; i--) {
        const el = ordered[i];
        if (el.kind === 'node' && el.nodeType !== 'roundabout') continue;
        if (el.kind === 'area' && el.variant === 'region') continue;
        if (el.kind === 'station') {
          if (!stationVisible(el)) continue;
          const pos = stationPosition(el);
          if (pos && G.dist(world, pos) <= tolerance + 4) {
            hit = el;
            break;
          }
          continue;
        }
        if (!elementVisible(el)) continue;
        if (G.hitElement(el, world, tolerance)) {
          hit = el;
          break;
        }
      }
      state.batchSelection = [];
      if (hit) {
        state.selection = hit.id;
        state.selectedVertex = null;
        if (hit.kind === 'station') {
          state.drag = { mode: 'station', id: hit.id };
        } else {
          state.drag = {
            mode: 'move',
            id: hit.id,
            startWorld: world,
            origPoints: hit.points.map((p) => ({ x: p.x, y: p.y })),
          };
        }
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

    if (state.tool === 'region' && !state.regionDraw) {
      const tolerance = 8 / state.view.k;
      let hit = null;
      for (let i = state.project.elements.length - 1; i >= 0; i--) {
        const el = state.project.elements[i];
        if (el.kind === 'area' && el.variant === 'region' && elementVisible(el)) {
          if (G.hitElement(el, world, tolerance)) {
            hit = el;
            break;
          }
        }
      }
      state.selection = hit ? hit.id : null;
      state.selectedVertex = null;
      state.batchSelection = [];
      renderElements();
      renderOverlay();
      renderProperties();
      return;
    }

    if (
      state.tool === 'line' ||
      state.tool === 'area' ||
      (state.tool === 'region' && state.regionDraw)
    ) {
      if (state.branchPicking) {
        handleBranchPick(world);
        return;
      }
      if (
        (state.tool === 'area' || state.tool === 'region') &&
        state.draft.length >= 3 &&
        G.dist(world, state.draft[0]) <= 8 / state.view.k
      ) {
        finishDraft();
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

    if (state.tool === 'station') {
      addStation(world);
      return;
    }

    if (state.tool === 'measure') {
      if (state.measureDone) {
        state.measure = [world];
        state.measureDone = false;
      } else {
        state.measure.push(world);
      }
      state.measurePreview = null;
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

    if (state.drag && state.drag.mode === 'station') {
      const st = findElement(state.drag.id);
      if (st) {
        const line = findElement(st.lineId);
        if (line) {
          const near = nearestOnLine(line, world);
          if (near) {
            st.segIndex = near.index;
            st.t = near.t;
            renderElements();
          }
        }
      }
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

    if (state.tool === 'measure' && !state.measureDone && state.measure.length >= 1) {
      state.measurePreview = world;
      renderOverlay();
      return;
    }

    if (state.calibrateMeters != null && state.calibratePoints.length === 1) {
      renderOverlay();
    }
  }

  function onPointerUp() {
    if (
      state.drag &&
      (state.drag.mode === 'move' || state.drag.mode === 'vertex' || state.drag.mode === 'station')
    ) {
      commitTransaction();
      save();
      renderLayers();
    }
    state.drag = null;
  }

  function onDoubleClick(evt) {
    if (state.tool === 'line' || state.tool === 'area' || state.tool === 'region') {
      finishDraft();
      return;
    }
    if (state.tool === 'measure') {
      if (state.measure.length >= 3) {
        state.measureDone = true;
        state.measurePreview = null;
        renderOverlay();
        updateHint();
      }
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
    renderElements();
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
        state.pendingColor = null;
        setTool('select');
      } else if (state.draft.length) {
        state.draft = [];
        state.draftPreview = null;
        state.pendingColor = null;
        if (state.tool === 'region') {
          state.regionDraw = false;
          updateRegionUI();
        }
        renderOverlay();
      } else if (state.measure.length) {
        state.measure = [];
        state.measurePreview = null;
        state.measureDone = false;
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
      if (state.draft.length) {
        finishDraft();
      } else if (state.tool === 'measure' && state.measure.length >= 3) {
        state.measureDone = true;
        state.measurePreview = null;
        renderOverlay();
        updateHint();
      }
      return;
    }
    if (evt.key === 'Delete' || evt.key === 'Backspace') {
      if (state.selection) {
        if (!deleteSelectedVertex()) deleteSelected();
        evt.preventDefault();
      }
      return;
    }
    const shortcuts = { v: 'select', l: 'line', a: 'area', m: 'measure', h: 'pan', n: 'node', b: 'station', g: 'region' };
    const tool = shortcuts[evt.key.toLowerCase()];
    if (tool) setTool(tool);
  }

  function onKeyUp(evt) {
    if (evt.code === 'Space') state.spaceDown = false;
  }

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
      if (v.id === 'region') continue;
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
      const before = editSnapshot;
      editSnapshot = null;
      if (before !== snapshot()) pushUndo(before);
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
    $('show-station-names').addEventListener('change', (evt) => {
      state.showStationNames = evt.target.checked;
      renderElements();
    });
    $('show-stations').addEventListener('change', (evt) => {
      state.showStations = evt.target.checked;
      renderElements();
    });
    $('show-ubahn-stations').addEventListener('change', (evt) => {
      state.showUbahnStations = evt.target.checked;
      renderElements();
    });

    $('region-add').addEventListener('click', () => {
      state.regionDraw = true;
      updateRegionUI();
      updateHint();
    });
    $('node-add').addEventListener('click', () => setTool('node'));
    $('layer-add').addEventListener('click', () => openLayerModal(null));
    $('open-settings').addEventListener('click', openSettingsModal);
    $('st-ok').addEventListener('click', saveSettingsModal);
    $('st-cancel').addEventListener('click', closeSettingsModal);
    $('settings-backdrop').addEventListener('click', (evt) => {
      if (evt.target === $('settings-backdrop')) closeSettingsModal();
    });
    $('lm-ok').addEventListener('click', saveLayerModal);
    $('lm-cancel').addEventListener('click', closeLayerModal);
    $('modal-backdrop').addEventListener('click', (evt) => {
      if (evt.target === $('modal-backdrop')) closeLayerModal();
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
    state.settings = loadSettings();
    $('app-version').textContent = 'v' + APP_VERSION;
    fillVariants();
    wireUi();
    applySettings();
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
