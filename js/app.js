(function () {
  'use strict';

  const G = window.Geometry;
  const S = window.Storage;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const LINE_VARIANTS = [
    { id: 'street', label: 'Straße' },
    { id: 'highway', label: 'Autobahn' },
    { id: 'tram', label: 'Straßenbahn' },
    { id: 'railway', label: 'Eisenbahn' },
    { id: 'other', label: 'Andere Linie' },
  ];
  const AREA_VARIANTS = [
    { id: 'park', label: 'Park' },
    { id: 'square', label: 'Platz' },
    { id: 'water', label: 'Gewässer' },
    { id: 'other', label: 'Andere Fläche' },
  ];

  const TOOL_HINTS = {
    select: 'Auswählen: Element anklicken und ziehen, Eckpunkte ziehen, Entf löscht. (V)',
    line: 'Linie: Klicks setzen Punkte, Doppelklick/Enter beendet. Der Name bleibt für die nächste Linie. (L)',
    area: 'Fläche: Klicks setzen Eckpunkte, Doppelklick/Enter schließt die Fläche. (A)',
    measure: 'Messen: Zwei Punkte anklicken, die Distanz wird angezeigt. (M)',
    pan: 'Verschieben: Ziehen verschiebt die Karte, Mausrad zoomt. (H, oder Leertaste)',
  };

  const state = {
    project: null,
    tool: 'select',
    selection: null,
    draft: [],
    draftPreview: null,
    lineVariant: 'street',
    areaVariant: 'park',
    currentName: '',
    currentLayerId: 'roads',
    snap45: true,
    view: { x: 0, y: 0, k: 1 },
    measure: [],
    measurePreview: null,
    calibrateMeters: null,
    calibratePoints: [],
    drag: null,
    spaceDown: false,
    mouseWorld: null,
  };

  const $ = (id) => document.getElementById(id);
  const svg = $('canvas');
  const viewport = $('viewport');
  const elementsGroup = $('elements');
  const overlayGroup = $('overlay');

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

  function layerVisible(id) {
    const l = layerById(id);
    return !l || l.visible !== false;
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

  function renderElements() {
    elementsGroup.textContent = '';
    for (const el of state.project.elements) {
      if (!layerVisible(el.layerId)) continue;
      const path = svgEl('path', {
        d: pointsToPath(el.points, el.kind === 'area'),
        class:
          'el ' + el.kind + '-' + el.variant + (el.id === state.selection ? ' selected' : ''),
      });
      path.dataset.id = el.id;
      elementsGroup.appendChild(path);
      if (el.kind === 'line' && el.name) {
        const pos = labelPosition(el.points);
        const label = svgEl('text', {
          x: pos.x,
          y: pos.y - 6,
          class: 'el-label',
          'text-anchor': 'middle',
        });
        label.textContent = el.name;
        elementsGroup.appendChild(label);
      }
    }
  }

  function renderOverlay() {
    overlayGroup.textContent = '';
    const k = state.view.k;

    const sel = selectedElement();
    if (sel && state.tool === 'select') {
      sel.points.forEach((p, i) => {
        const c = svgEl('circle', { cx: p.x, cy: p.y, r: 5 / k, class: 'vertex' });
        c.dataset.vertex = String(i);
        c.dataset.id = sel.id;
        overlayGroup.appendChild(c);
      });
    }

    if (state.draft.length) {
      const pts = state.draftPreview
        ? state.draft.concat([state.draftPreview])
        : state.draft;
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

  function renderLayers() {
    const list = $('layer-list');
    list.textContent = '';
    for (const layer of state.project.layers) {
      const li = document.createElement('li');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = layer.visible !== false;
      cb.addEventListener('change', () => {
        layer.visible = cb.checked;
        save();
        renderElements();
      });
      const name = document.createElement('span');
      name.textContent = layer.name;
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = String(
        state.project.elements.filter((e) => e.layerId === layer.id).length
      );
      li.appendChild(cb);
      li.appendChild(name);
      li.appendChild(count);
      list.appendChild(li);
    }
    renderLayerSelect();
  }

  function renderLayerSelect() {
    const select = $('draw-layer');
    select.textContent = '';
    for (const layer of state.project.layers) {
      const opt = document.createElement('option');
      opt.value = layer.id;
      opt.textContent = layer.name;
      select.appendChild(opt);
    }
    if (layerById(state.currentLayerId)) {
      select.value = state.currentLayerId;
    } else if (select.options.length) {
      state.currentLayerId = select.options[0].value;
      select.value = state.currentLayerId;
    }
  }

  function renderProperties() {
    const body = $('properties-body');
    body.textContent = '';
    const el = selectedElement();
    if (!el) {
      const p = document.createElement('p');
      p.className = 'hint-text';
      p.textContent = 'Nichts ausgewählt.';
      body.appendChild(p);
      return;
    }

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
    body.appendChild(nameRow);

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
    });
    variantRow.appendChild(variantSelect);
    body.appendChild(variantRow);

    const layerRow = document.createElement('label');
    layerRow.textContent = 'Ebene ';
    const layerSelect = document.createElement('select');
    for (const layer of state.project.layers) {
      const opt = document.createElement('option');
      opt.value = layer.id;
      opt.textContent = layer.name;
      layerSelect.appendChild(opt);
    }
    layerSelect.value = el.layerId;
    layerSelect.addEventListener('change', () => {
      el.layerId = layerSelect.value;
      save();
      renderElements();
      renderLayers();
    });
    layerRow.appendChild(layerSelect);
    body.appendChild(layerRow);

    const info = document.createElement('p');
    info.className = 'length';
    if (el.kind === 'line') {
      info.textContent = 'Länge: ' + G.formatLength(G.polylineLength(el.points), metersPerUnit());
    } else {
      info.textContent = 'Fläche mit ' + el.points.length + ' Eckpunkten';
    }
    body.appendChild(info);

    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Element löschen';
    del.addEventListener('click', deleteSelected);
    body.appendChild(del);
  }

  function renderScale() {
    const mpu = metersPerUnit();
    $('scale-status').textContent =
      mpu == null
        ? 'Nicht kalibriert. Längen werden in Pixeln angezeigt.'
        : 'Kalibriert: 1 px = ' + mpu.toFixed(4) + ' m';
    updateScaleBar();
  }

  function updateScaleBar() {
    const bar = $('scale-bar');
    const mpu = metersPerUnit();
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
  }

  function updateHint() {
    let text = TOOL_HINTS[state.tool] || '';
    if (state.calibrateMeters != null) {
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
    renderElements();
    renderOverlay();
    renderLayers();
    renderProperties();
    renderScale();
    renderProjects();
    updateHint();
  }

  function openProject(id) {
    const project = S.loadProject(id);
    if (!project) return;
    state.project = project;
    state.selection = null;
    state.draft = [];
    state.draftPreview = null;
    state.measure = [];
    state.measurePreview = null;
    state.calibrateMeters = null;
    state.calibratePoints = [];
    state.currentLayerId = project.layers.length ? project.layers[0].id : null;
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
    state.tool = tool;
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
    if (tool === 'area' && layerById('areas')) {
      state.currentLayerId = 'areas';
      $('draw-layer').value = 'areas';
    }
    renderOverlay();
    updateHint();
  }

  function finishDraft() {
    const pts = dedupePoints(state.draft, 2 / state.view.k);
    if (state.tool === 'line' && pts.length >= 2) {
      const el = {
        id: S.generateId('e'),
        kind: 'line',
        variant: state.lineVariant,
        name: state.currentName,
        layerId: state.currentLayerId,
        points: pts,
      };
      if (!el.layerId) {
        el.layerId = S.defaultLayerFor(el) || state.project.layers[0].id;
      }
      state.project.elements.push(el);
      save();
    } else if (state.tool === 'area' && pts.length >= 3) {
      state.project.elements.push({
        id: S.generateId('e'),
        kind: 'area',
        variant: state.areaVariant,
        name: state.currentName,
        layerId: state.currentLayerId || 'areas',
        points: pts,
      });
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
    state.project.elements = state.project.elements.filter((e) => e.id !== state.selection);
    state.selection = null;
    save();
    renderElements();
    renderOverlay();
    renderProperties();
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
        state.project.scale = {
          calibrated: true,
          metersPerUnit: G.makeScale(state.calibrateMeters, units),
        };
        save();
      }
      state.calibrateMeters = null;
      state.calibratePoints = [];
      renderScale();
    }
    renderOverlay();
    updateHint();
  }

  function onPointerDown(evt) {
    if (evt.button === 1 || state.spaceDown || state.tool === 'pan') {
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
        state.drag = {
          mode: 'vertex',
          id: vertexTarget.dataset.id,
          index: parseInt(vertexTarget.dataset.vertex, 10),
        };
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
        if (!layerVisible(el.layerId)) continue;
        if (G.hitElement(el, world, tolerance)) {
          hit = el;
          break;
        }
      }
      if (hit) {
        state.selection = hit.id;
        state.drag = {
          mode: 'move',
          id: hit.id,
          startWorld: world,
          origPoints: hit.points.map((p) => ({ x: p.x, y: p.y })),
        };
        svg.setPointerCapture(evt.pointerId);
      } else {
        state.selection = null;
      }
      renderElements();
      renderOverlay();
      renderProperties();
      return;
    }

    if (state.tool === 'line' || state.tool === 'area') {
      let p = world;
      const last = state.draft[state.draft.length - 1];
      if (state.snap45 && last) p = G.snapAngle(last, world, 45);
      state.draft.push(p);
      state.draftPreview = null;
      renderOverlay();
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
      save();
      renderLayers();
    }
    state.drag = null;
  }

  function onDoubleClick() {
    if (state.tool === 'line' || state.tool === 'area') finishDraft();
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
    if (evt.code === 'Space' && !isTypingTarget(evt.target)) {
      state.spaceDown = true;
      evt.preventDefault();
      return;
    }
    if (isTypingTarget(evt.target)) return;

    if (evt.key === 'Escape') {
      if (state.draft.length) {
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
        deleteSelected();
        evt.preventDefault();
      }
      return;
    }
    const shortcuts = { v: 'select', l: 'line', a: 'area', m: 'measure', h: 'pan' };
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
      const def = S.defaultLayerFor({ kind: 'line', variant: state.lineVariant });
      if (def && layerById(def)) {
        state.currentLayerId = def;
        $('draw-layer').value = def;
      }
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
      if (layerById('areas')) {
        state.currentLayerId = 'areas';
        $('draw-layer').value = 'areas';
      }
    });
  }

  function wireUi() {
    document.querySelectorAll('#tools .tool').forEach((btn) => {
      btn.addEventListener('click', () => setTool(btn.dataset.tool));
    });

    $('draw-name').addEventListener('input', (evt) => {
      state.currentName = evt.target.value;
    });
    $('draw-layer').addEventListener('change', (evt) => {
      state.currentLayerId = evt.target.value;
    });
    $('snap45').addEventListener('change', (evt) => {
      state.snap45 = evt.target.checked;
    });

    $('layer-add').addEventListener('click', () => {
      const name = window.prompt('Name der neuen Ebene:', 'Neue Ebene');
      if (!name) return;
      state.project.layers.push({ id: S.generateId('l'), name: name, visible: true });
      save();
      renderLayers();
    });

    $('scale-calibrate').addEventListener('click', startCalibration);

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
