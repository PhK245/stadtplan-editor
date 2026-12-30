(function (global) {
  'use strict';

  const INDEX_KEY = 'stadtplan-editor.projects';
  const PROJECT_PREFIX = 'stadtplan-editor.project.';

  const DEFAULT_LAYERS = [
    { id: 'roads', name: 'Straßen', visible: true },
    { id: 'rail', name: 'Schienen', visible: true },
    { id: 'areas', name: 'Flächen', visible: true },
    { id: 'admin', name: 'Verwaltung', visible: true },
    { id: 'transit', name: 'ÖPNV', visible: true },
  ];

  const LINE_DEFAULT_LAYER = {
    alley: 'roads',
    street: 'roads',
    mainRoad: 'roads',
    highway: 'roads',
    tram: 'rail',
    railway: 'rail',
    other: null,
  };

  function generateId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() {
    return new Date().toISOString();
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
      return JSON.parse(raw);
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
      layers: DEFAULT_LAYERS.map((l) => ({ id: l.id, name: l.name, visible: l.visible })),
      elements: [],
    };
  }

  function defaultLayerFor(element) {
    if (element.kind === 'line') {
      return LINE_DEFAULT_LAYER[element.variant] || null;
    }
    if (element.kind === 'area') return 'areas';
    return null;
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
    if (!data.scale) data.scale = { calibrated: false, metersPerUnit: null };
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
    defaultLayerFor,
    importProject,
    exportProject,
    generateId,
  };
})(window);
