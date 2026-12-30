(function (global) {
  'use strict';

  const INDEX_KEY = 'stadtplan-editor.projects';
  const PROJECT_PREFIX = 'stadtplan-editor.project.';

  const DEFAULT_LAYERS = [
    { id: 'roads', name: 'Straßen', visible: true, parentId: null, color: '#1e88e5', system: true },
    { id: 'roads-highway', name: 'Autobahnen', visible: true, parentId: 'roads', color: '#14477b', system: true },
    { id: 'roads-main', name: 'Hauptstraßen', visible: true, parentId: 'roads', color: '#616161', system: true },
    { id: 'roads-side', name: 'Nebenstraßen', visible: true, parentId: 'roads', color: '#9e9e9e', system: true },
    { id: 'rail', name: 'Schienen', visible: true, parentId: null, color: '#8e44ad', system: true },
    { id: 'rail-railway', name: 'Eisenbahn', visible: true, parentId: 'rail', color: '#000000', system: true },
    { id: 'rail-tram', name: 'Straßenbahn', visible: true, parentId: 'rail', color: '#ab47bc', system: true },
    { id: 'water', name: 'Gewässer', visible: true, parentId: null, color: '#42a5f5', system: true },
    { id: 'water-river', name: 'Flüsse', visible: true, parentId: 'water', color: '#1e88e5', system: true },
    { id: 'areas', name: 'Flächen', visible: true, parentId: null, color: '#66bb6a', system: false },
    { id: 'admin', name: 'Verwaltung', visible: true, parentId: null, color: '#ff9800', system: false },
    { id: 'transit', name: 'ÖPNV', visible: true, parentId: null, color: '#00acc1', system: false },
  ];

  const VARIANT_LAYER = {
    alley: 'roads-side',
    street: 'roads-side',
    mainRoad: 'roads-main',
    highway: 'roads-highway',
    tram: 'rail-tram',
    railway: 'rail-railway',
    river: 'water-river',
    other: 'roads',
  };

  function generateId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function defaultLayerFor(element) {
    if (element.kind === 'line') return VARIANT_LAYER[element.variant] || 'roads';
    if (element.kind === 'area') return 'areas';
    if (element.kind === 'node') return 'roads';
    return null;
  }

  function normalizeProject(p) {
    if (!Array.isArray(p.layers)) p.layers = [];
    for (const def of DEFAULT_LAYERS) {
      const existing = p.layers.find((l) => l.id === def.id);
      if (existing) {
        if (existing.parentId === undefined) existing.parentId = def.parentId;
        if (!existing.color) existing.color = def.color;
        if (existing.system === undefined) existing.system = def.system;
        if (existing.visible === undefined) existing.visible = true;
        if (!existing.name) existing.name = def.name;
      } else {
        p.layers.push({ ...def });
      }
    }
    for (const l of p.layers) {
      if (l.parentId === undefined) l.parentId = null;
      if (!l.color) l.color = '#78909c';
      if (l.system === undefined) l.system = false;
      if (l.visible === undefined) l.visible = true;
      if (!l.name) l.name = l.id;
    }
    if (!Array.isArray(p.elements)) p.elements = [];
    for (const el of p.elements) {
      if (!Array.isArray(el.layerIds)) {
        el.layerIds = [el.layerId || defaultLayerFor(el) || 'roads'];
      }
      if (el.kind === 'line') {
        const n = el.points.length - 1;
        if (!Array.isArray(el.segments)) el.segments = [];
        while (el.segments.length < n) el.segments.push({});
        if (el.segments.length > n) el.segments.length = n;
      }
      if (el.kind === 'node') {
        if (!el.nodeType) el.nodeType = 'junction';
        if (el.connected === undefined) el.connected = true;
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
      layers: DEFAULT_LAYERS.map((l) => ({ ...l })),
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
    importProject,
    exportProject,
    generateId,
  };
})(window);
