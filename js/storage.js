(function (global) {
  'use strict';

  const INDEX_KEY = 'stadtplan-editor.projects';
  const PROJECT_PREFIX = 'stadtplan-editor.project.';

  const DEFAULT_LAYERS = [
    { id: 'roads', name: 'Straßen', icon: '🛣️', color: '#1e88e5', system: true, parentId: null },
    { id: 'roads-highway', name: 'Autobahnen', icon: '🚗', color: '#14477b', system: true, parentId: 'roads' },
    { id: 'roads-main', name: 'Hauptstraßen', icon: '🚙', color: '#616161', system: true, parentId: 'roads' },
    { id: 'roads-side', name: 'Nebenstraßen', icon: '🚲', color: '#9e9e9e', system: true, parentId: 'roads' },
    { id: 'roads-national', name: 'Nationalstraßen', icon: '🚐', color: '#f9a825', system: true, parentId: 'roads' },
    { id: 'rail', name: 'Schienen', icon: '🛤️', color: '#8e44ad', system: true, parentId: null },
    { id: 'rail-railway', name: 'Eisenbahn', icon: '🚂', color: '#000000', system: true, parentId: 'rail' },
    { id: 'rail-tram', name: 'Straßenbahn', icon: '🚋', color: '#ab47bc', system: true, parentId: 'rail' },
    { id: 'rail-ubahn', name: 'U-Bahn', icon: '🚇', color: '#6d4c41', system: true, parentId: 'rail' },
    { id: 'rail-bus', name: 'Bus', icon: '🚌', color: '#1565c0', system: true, parentId: 'rail' },
    { id: 'environment', name: 'Umwelt', icon: '🌿', color: '#66bb6a', system: true, parentId: null },
    { id: 'env-forest', name: 'Wald', icon: '🌲', color: '#2e7d32', system: true, parentId: 'environment' },
    { id: 'env-park', name: 'Park', icon: '🌳', color: '#66bb6a', system: true, parentId: 'environment' },
    { id: 'env-water', name: 'Gewässer', icon: '💧', color: '#42a5f5', system: true, parentId: 'environment' },
    { id: 'publicBuildings', name: 'Öffentliche Gebäude', icon: '🏛️', color: '#fb8c00', system: true, parentId: null },
  ];

  const CUSTOM_DEFAULT_LAYERS = [
    { id: 'areas', name: 'Flächen', icon: '🔹', color: '#90a4ae', system: false, parentId: null },
    { id: 'admin', name: 'Verwaltung', icon: '🔹', color: '#ff9800', system: false, parentId: null },
    { id: 'transit', name: 'ÖPNV', icon: '🔹', color: '#00acc1', system: false, parentId: null },
  ];

  const DROPPED_OLD_LAYERS = ['water', 'water-river'];

  const LINE_LAYER = {
    alley: 'roads-side',
    street: 'roads-side',
    mainRoad: 'roads-main',
    nationalRoad: 'roads-national',
    federalRoad: 'roads-national',
    highway: 'roads-highway',
    tram: 'rail-tram',
    railway: 'rail-railway',
    ubahn: 'rail-ubahn',
    bus: 'rail-bus',
    river: 'env-water',
    other: 'roads',
  };

  const AREA_LAYER = {
    park: 'env-park',
    forest: 'env-forest',
    water: 'env-water',
    publicBuilding: 'publicBuildings',
    square: 'areas',
    other: 'areas',
    region: 'admin',
  };

  function generateId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function defaultLayerFor(element) {
    if (element.kind === 'line') return LINE_LAYER[element.variant] || 'roads';
    if (element.kind === 'area') return AREA_LAYER[element.variant] || 'areas';
    if (element.kind === 'node') return 'roads';
    if (element.kind === 'station') return 'rail';
    return null;
  }

  function withParents(ids, layers) {
    const set = new Set(ids);
    for (const id of ids) {
      let cur = layers.find((l) => l.id === id);
      while (cur && cur.parentId) {
        set.add(cur.parentId);
        cur = layers.find((l) => l.id === cur.parentId);
      }
    }
    return Array.from(set);
  }

  function normalizeProject(p) {
    if (!Array.isArray(p.layers)) p.layers = [];
    for (const def of DEFAULT_LAYERS) {
      const existing = p.layers.find((l) => l.id === def.id);
      if (existing) {
        for (const key of ['name', 'icon', 'color', 'system', 'parentId', 'visible']) {
          if (existing[key] === undefined) existing[key] = def[key];
        }
      } else {
        p.layers.push({ ...def, visible: true });
      }
    }
    p.layers = p.layers.filter((l) => !DROPPED_OLD_LAYERS.includes(l.id));
    for (const l of p.layers) {
      if (l.parentId === undefined) l.parentId = null;
      if (!l.color) l.color = '#78909c';
      if (!l.icon) l.icon = '🔹';
      if (l.system === undefined) l.system = false;
      if (l.visible === undefined) l.visible = true;
      if (!l.name) l.name = l.id;
    }
    if (!Array.isArray(p.elements)) p.elements = [];
    p.elements = p.elements.filter((e) => e.kind !== 'node' || e.nodeType !== 'junction');
    for (const el of p.elements) {
      if (!Array.isArray(el.layerIds)) {
        el.layerIds = [el.layerId || defaultLayerFor(el) || 'roads'];
      }
      el.layerIds = el.layerIds
        .map((id) => {
          if (DROPPED_OLD_LAYERS.includes(id)) return defaultLayerFor(el) || 'roads';
          if (
            id === 'areas' &&
            ['park', 'water', 'forest', 'publicBuilding'].includes(el.variant)
          ) {
            return defaultLayerFor(el);
          }
          return id;
        })
        .filter((id, idx, arr) => arr.indexOf(id) === idx);
      el.layerIds = withParents(el.layerIds, p.layers);
      if (el.kind === 'line') {
        const n = el.points.length - 1;
        if (!Array.isArray(el.segments)) el.segments = [];
        while (el.segments.length < n) el.segments.push({});
        if (el.segments.length > n) el.segments.length = n;
      }
      if (el.kind === 'node') {
        el.nodeType = 'roundabout';
        if (el.connected === undefined) el.connected = true;
        if (!el.roundaboutVariant) el.roundaboutVariant = 'street';
      }
      if (el.kind === 'station' && !el.stationType) el.stationType = 'bahnhof';
      if (el.kind === 'area' && el.variant === 'publicBuilding' && !el.buildingType) {
        el.buildingType = 'sonstiges';
      }
    }
    if (p.background && p.background.sizePercent === undefined) p.background.sizePercent = 100;
    if (!p.scale) p.scale = { calibrated: false, metersPerUnit: null };
    return p;
  }

  function loadIndex() {
    try {
      const raw = localStorage.getItem(INDEX_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveIndex(index) {
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  }

  function loadProject(id) {
    const raw = localStorage.getItem(PROJECT_PREFIX + id);
    if (!raw) return null;
    try {
      return normalizeProject(JSON.parse(raw));
    } catch (e) {
      return null;
    }
  }

  function saveProject(project) {
    project.updatedAt = nowIso();
    try {
      localStorage.setItem(PROJECT_PREFIX + project.id, JSON.stringify(project));
    } catch (e) {
      window.alert(
        'Speichern fehlgeschlagen: Der Browser-Speicher ist voll. ' +
          'Exportiere dein Projekt als JSON-Datei zur Sicherung.'
      );
      return;
    }
    const index = loadIndex();
    const meta = { id: project.id, name: project.name, updatedAt: project.updatedAt };
    const i = index.findIndex((p) => p.id === project.id);
    if (i >= 0) index[i] = meta;
    else index.push(meta);
    saveIndex(index);
  }

  function deleteProject(id) {
    localStorage.removeItem(PROJECT_PREFIX + id);
    saveIndex(loadIndex().filter((p) => p.id !== id));
  }

  function createProject(name) {
    const ts = nowIso();
    return {
      id: generateId('p'),
      name: name || 'Neues Projekt',
      createdAt: ts,
      updatedAt: ts,
      scale: { calibrated: false, metersPerUnit: null },
      background: null,
      layers: [...DEFAULT_LAYERS, ...CUSTOM_DEFAULT_LAYERS].map((l) => ({ ...l, visible: true })),
      elements: [],
    };
  }

  function importProject(data) {
    if (!data || typeof data !== 'object') {
      throw new Error('Die Datei enthält kein Projekt.');
    }
    if (!Array.isArray(data.elements) || !Array.isArray(data.layers)) {
      throw new Error('Ungültige Projektdatei: elements oder layers fehlen.');
    }
    data.id = generateId('p');
    data.name = data.name || 'Importiertes Projekt';
    normalizeProject(data);
    saveProject(data);
    return data;
  }

  function exportProject(project) {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = project.name.replace(/[^\wäöüÄÖÜ-]+/g, '_') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  global.Storage = {
    loadIndex,
    loadProject,
    saveProject,
    deleteProject,
    createProject,
    normalizeProject,
    defaultLayerFor,
    withParents,
    importProject,
    exportProject,
    generateId,
  };
})(window);
