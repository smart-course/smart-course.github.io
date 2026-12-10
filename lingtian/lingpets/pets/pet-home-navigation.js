/* Bounded garden walking routes. Pure coordinates only; no pet state, UI,
 * purchases or rewards. House anchors come from the fitted, visible meshes. */
(function (global) {
  'use strict';
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const point = value => !!value && finite(value.x) && finite(value.z) && Math.abs(value.x) < 50 && Math.abs(value.z) < 50;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const EPS = 1e-7, STEP = .25, PADDING = .45, CHANNEL = 1.28;
  const own = (value, key) => !!value && Object.prototype.hasOwnProperty.call(value, key);
  const houseIds = new Set(['bambooPetHouse', 'lotusPetHouse', 'maplePetHouse', 'starPetHouse']);
  function copyPoint(value, y, surface) { return { x: value.x, z: value.z, y: finite(value.y) ? value.y : y, surface }; }
  function sameHome(a, b) { return !!a && !!b && a.id === b.id && distance(a.bed, b.bed) < .001 && distance(a.approach, b.approach) < .001; }
  function segmentDistance(p, a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, square = dx * dx + dz * dz;
    const t = square ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / square)) : 0;
    return distance(p, { x: a.x + dx * t, z: a.z + dz * t });
  }
  function cleanHome(value, groundY) {
    if (!value || !houseIds.has(value.id) || ![value.approach, value.entrance, value.bed].every(point)) return null;
    if ([value.approach, value.entrance, value.bed].some(p => p.y !== undefined && (!finite(p.y) || p.y < -.5 || p.y > 4))) return null;
    if (distance(value.approach, value.entrance) > 3 || distance(value.entrance, value.bed) > 2) return null;
    return { id: value.id, rotation: finite(value.rotation) ? value.rotation : 0,
      approach: copyPoint(value.approach, groundY, 'ground'),
      entrance: copyPoint(value.entrance, groundY, 'home'), bed: copyPoint(value.bed, groundY, 'home'),
      bedRadius: finite(value.bedRadius) ? Math.max(.1, Math.min(.7, value.bedRadius)) : .5,
      maxPetSize: finite(value.maxPetSize) ? Math.max(.2, Math.min(1.3, value.maxPetSize)) : .9 };
  }
  function create(options = {}) {
    const rules = options.rules || global.SpiritGame?.DECOR_LAYOUT_RULES || {};
    const groundY = finite(rules.groundY) ? rules.groundY + .01 : .25;
    // The generated island's smallest rim is 0.98 × terrainRadius. Leave a
    // larger margin than the pet's collision disk; never route onto the cliff.
    // 智慧课堂（阶段 379）：草地半径 13.2 → 16.2，灵宠认路的圆跟着放大（原来封顶 12.1，现 15.2；按草地半径算仍是 ×.98−.65）
    const radius = Math.max(7.5, Math.min(15.2, (finite(rules.terrainRadius) ? rules.terrainRadius : 13.2) * .98 - .65));
    const footprints = rules.footprints || {};
    const layout = (Array.isArray(options.layout) ? options.layout : []).slice(0, 80).filter(v => point(v) && typeof v.id === 'string' && finite(v.rotation) && own(footprints, v.id));
    const occupied = [];
    function obstacle(value, size, id) {
      if (!point(value) || !size || !finite(size.width) || !finite(size.depth) || size.width <= 0 || size.depth <= 0 || size.width > 12 || size.depth > 12) return;
      const angle = (finite(value.rotation) ? value.rotation : 0) * Math.PI / 180;
      occupied.push({ id, x: value.x, z: value.z, c: Math.cos(angle), s: Math.sin(angle), width: size.width, depth: size.depth });
    }
    for (const value of layout) obstacle(value, footprints[value.id], value.id);
    for (const value of (Array.isArray(rules.obstacles) ? rules.obstacles : []).slice(0, 32)) obstacle(value, value, null);
    const equipped = new Set(layout.map(v => v.id));
    const homes = [], seen = new Set();
    for (const value of (Array.isArray(options.homes) ? options.homes : []).slice(0, 8)) {
      const home = cleanHome(value, groundY);
      if (home && equipped.has(home.id) && !seen.has(home.id)) { homes.push(home); seen.add(home.id); }
    }
    homes.sort((a, b) => a.id.localeCompare(b.id));
    const byId = new Map(homes.map(home => [home.id, home]));
    const half = Math.ceil(radius / STEP), side = half * 2 + 1, count = side * side;
    const occupancy = new Int8Array(count); occupancy.fill(-1);
    const edgeCache = new Uint8Array(count * 8);
    let exhaustedRegion = null;
    const plots = [-5.57, -3.01, -.45, 3.01, 5.57];
    function validTerrain(p) {
      if (!point(p) || p.x * p.x + p.z * p.z > radius * radius + EPS) return false;
      // Five rows/columns from scene.js; .24 keeps feet off raised soil. The
      // central east/west crossing remains usable, the tiny row gaps do not.
      for (const x of plots) if (Math.abs(p.x - x) < 1.35 - EPS) {
        for (const z of plots) if (Math.abs(p.z - z) < 1.35 - EPS) return false;
      }
      // Water and its banks are solid to walkers except for the timber bridge.
      if (Math.abs(p.x - CHANNEL) < .66 && p.z > -6.75 && p.z < 6.75 && Math.abs(p.z - CHANNEL) > .27) return false;
      if (Math.hypot(p.x - CHANNEL, p.z + 6.18) < .87) return false; // spring basin
      return true;
    }
    function inCorridor(p, home) {
      return segmentDistance(p, home.approach, home.entrance) <= .22 + EPS || segmentDistance(p, home.entrance, home.bed) <= .22 + EPS;
    }
    function walkable(p, home) {
      if (!validTerrain(p)) return false;
      const current = home && byId.get(home.id), mayEnter = sameHome(home, current) && inCorridor(p, home);
      for (const o of occupied) {
        if (mayEnter && o.id === home.id) continue;
        const dx = p.x - o.x, dz = p.z - o.z;
        // Inverse of Three.js rotation.y, not a canvas/2D rotation.
        const x = dx * o.c - dz * o.s, z = dx * o.s + dz * o.c;
        if (Math.abs(x) < o.width / 2 + PADDING - EPS && Math.abs(z) < o.depth / 2 + PADDING - EPS) return false;
      }
      return true;
    }
    function clear(a, b, home) {
      if (!point(a) || !point(b)) return false;
      const steps = Math.max(1, Math.ceil(distance(a, b) / .08));
      if (steps > 1000) return false;
      for (let n = 0; n <= steps; n++) if (!walkable({ x: a.x + (b.x - a.x) * n / steps, z: a.z + (b.z - a.z) * n / steps }, home)) return false;
      return true;
    }
    function asHome(value) { return typeof value === 'string' ? byId.get(value) : cleanHome(value, groundY); }
    const index = (x, z) => (z + half) * side + x + half;
    const location = i => ({ x: (i % side - half) * STEP, z: (Math.floor(i / side) - half) * STEP });
    function gridOpen(x, z) {
      if (Math.abs(x) > half || Math.abs(z) > half) return false;
      const i = index(x, z);
      if (occupancy[i] < 0) occupancy[i] = walkable(location(i)) ? 1 : 0;
      return occupancy[i] === 1;
    }
    function append(points, p) {
      const previous = points[points.length - 1];
      if (!previous || distance(previous, p) > .0001 || Math.abs(previous.y - p.y) > .0001) points.push(p);
    }
    function trimStart(points, start) {
      while (points.length && distance(points[0], start) < .0001 && (!finite(start.y) || Math.abs(points[0].y - start.y) < .0001)) points.shift();
      return points;
    }
    function planTo(start, goal, settings = {}) {
      const home = asHome(settings.homeId || settings.home);
      if (!walkable(start, home) || !walkable(goal, home)) return null;
      if (clear(start, goal, home)) return { points: distance(start, goal) > .0001 ? [copyPoint(goal, groundY, 'ground')] : [], distance: distance(start, goal) };
      // Home entry remains a prescribed straight corridor. General A* never
      // opens a whole house just because an endpoint happens to be indoors.
      if (home && (!walkable(start) || !walkable(goal))) return null;
      if (exhaustedRegion && distance(start, exhaustedRegion.start) < .0001) {
        let connected = false;
        const gx = Math.round(goal.x / STEP), gz = Math.round(goal.z / STEP);
        for (let dx = -3; dx <= 3 && !connected; dx++) for (let dz = -3; dz <= 3 && !connected; dz++) {
          const x = gx + dx, z = gz + dz;
          if (Math.abs(x) > half || Math.abs(z) > half) continue;
          const i = index(x, z);
          if (exhaustedRegion.closed[i] && distance(location(i), goal) < .72 && clear(location(i), goal)) connected = true;
        }
        if (!connected) return null;
      }
      const costs = new Float64Array(count); costs.fill(Infinity);
      const previous = new Int32Array(count); previous.fill(-1);
      const closed = new Uint8Array(count), heap = [];
      let order = 0;
      function push(i, cost) {
        const p = location(i), record = { i, cost, score: cost + distance(p, goal), order: order++ };
        heap.push(record); let n = heap.length - 1;
        while (n > 0) { const parent = (n - 1) >> 1, a = heap[parent]; if (a.score < record.score || a.score === record.score && a.order < record.order) break; heap[n] = a; n = parent; } heap[n] = record;
      }
      function pop() {
        const first = heap[0], last = heap.pop(); if (!heap.length) return first;
        let n = 0;
        while (n * 2 + 1 < heap.length) {
          let child = n * 2 + 1;
          if (child + 1 < heap.length && (heap[child + 1].score < heap[child].score || heap[child + 1].score === heap[child].score && heap[child + 1].order < heap[child].order)) child++;
          if (last.score < heap[child].score || last.score === heap[child].score && last.order < heap[child].order) break;
          heap[n] = heap[child]; n = child;
        }
        heap[n] = last; return first;
      }
      const sx = Math.round(start.x / STEP), sz = Math.round(start.z / STEP);
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        const x = sx + dx, z = sz + dz;
        if (!gridOpen(x, z)) continue;
        const i = index(x, z), p = location(i);
        if (!clear(start, p)) continue;
        const cost = distance(start, p); costs[i] = cost; push(i, cost);
      }
      let found = -1, expanded = 0;
      const offsets = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
      while (heap.length && expanded++ < count * 4) {
        const next = pop(), i = next.i;
        if (closed[i] || next.cost > costs[i] + EPS) continue;
        closed[i] = 1;
        const p = location(i), x = i % side - half, z = Math.floor(i / side) - half;
        if (distance(p, goal) < .72 && clear(p, goal)) { found = i; break; }
        for (let direction = 0; direction < offsets.length; direction++) {
          const [dx, dz] = offsets[direction];
          if (!gridOpen(x + dx, z + dz)) continue;
          if (dx && dz && (!gridOpen(x + dx, z) || !gridOpen(x, z + dz))) continue;
          const ni = index(x + dx, z + dz); if (closed[ni]) continue;
          const cost = costs[i] + STEP * (dx && dz ? Math.SQRT2 : 1);
          if (cost >= costs[ni] - EPS) continue;
          const edge = i * 8 + direction;
          if (!edgeCache[edge]) edgeCache[edge] = clear(p, location(ni)) ? 2 : 1;
          if (edgeCache[edge] !== 2) continue;
          costs[ni] = cost; previous[ni] = i; push(ni, cost);
        }
      }
      if (found < 0) { if (!heap.length) exhaustedRegion = { start: { x: start.x, z: start.z }, closed }; return null; }
      const reversed = [copyPoint(goal, groundY, 'ground')];
      for (let at = found, n = 0; at >= 0 && n++ < count; at = previous[at]) reversed.push(copyPoint(location(at), groundY, 'ground'));
      reversed.reverse();
      const route = [], nodes = [copyPoint(start, groundY, 'ground'), ...reversed];
      let cursor = 0;
      while (cursor < nodes.length - 1) {
        let next = nodes.length - 1;
        while (next > cursor + 1 && !clear(nodes[cursor], nodes[next])) next--;
        append(route, nodes[next]); cursor = next;
      }
      let length = 0, a = start; for (const b of route) { length += distance(a, b); a = b; }
      return { points: route, distance: length };
    }
    function doorClear(home) { return clear(home.approach, home.entrance, home) && clear(home.entrance, home.bed, home); }
    function planHome(start, preferredId) {
      if (!point(start)) return null;
      const candidates = preferredId ? homes.filter(home => home.id === preferredId) : homes;
      let best = null;
      for (const home of candidates) {
        if (!doorClear(home)) continue;
        const route = planTo(start, home.approach);
        if (!route) continue;
        append(route.points, { ...home.approach, surface: 'ground' });
        append(route.points, { ...home.entrance, surface: 'home' });
        append(route.points, { ...home.bed, surface: 'home' });
        const length = route.distance + distance(home.approach, home.entrance) + distance(home.entrance, home.bed);
        if (!best || length < best.distance - EPS) best = { home, points: trimStart(route.points, start), distance: length };
      }
      return best;
    }
    function planExit(start, value) {
      const home = asHome(value);
      if (!home || !point(start)) return null;
      const current = byId.get(home.id), stillHere = sameHome(home, current), allowance = stillHere ? current : null;
      if (!walkable(start, allowance)) return null;
      const points = [];
      // Finish through the same doorway even if the old home has been stowed.
      // A same-ID house in a different pose is never ignored by this check.
      if (segmentDistance(start, home.entrance, home.bed) <= .26) {
        if (!clear(start, home.entrance, allowance) || !clear(home.entrance, home.approach, allowance)) return null;
        append(points, { ...home.entrance, surface: 'home' }); append(points, { ...home.approach, surface: 'ground' });
      } else if (segmentDistance(start, home.approach, home.entrance) <= .26 && clear(start, home.approach, allowance)) {
        append(points, { ...home.approach, surface: 'ground' });
      } else {
        const route = planTo(start, home.approach); if (!route) return null; points.push(...route.points);
      }
      let length = 0, a = start; for (const b of points) { length += distance(a, b); a = b; }
      return { home, points: trimStart(points, start), distance: length };
    }
    return Object.freeze({ homes, radius, groundY, planHome, planExit, planTo,
      isWalkable(p, settings = {}) { return walkable(p, asHome(settings.homeId || settings.home)); },
      clearPath(a, b, settings = {}) { return clear(a, b, asHome(settings.homeId || settings.home)); } });
  }
  global.SpiritPetHomeNavigation = Object.freeze({ create });
})(typeof window !== 'undefined' ? window : globalThis);
