// Struktur data yang sama dengan lib/structures.php, ditulis ulang dalam JavaScript.
export class Stack { constructor() { this.a = []; } push(x) { this.a.push(x); } pop() { return this.a.pop(); } peek() { return this.a[this.a.length - 1]; } isEmpty() { return !this.a.length; } size() { return this.a.length; } }
export class Queue { constructor() { this.a = []; } enqueue(x) { this.a.push(x); } dequeue() { return this.a.shift(); } peek() { return this.a[0]; } isEmpty() { return !this.a.length; } size() { return this.a.length; } }
export class LinkedList {
  constructor() { this.head = null; this.n = 0; }
  insertLast(v) { const nd = { v, next: null }; if (!this.head) this.head = nd; else { let c = this.head; while (c.next) c = c.next; c.next = nd; } this.n++; }
  toArray() { const r = []; for (let c = this.head; c; c = c.next) r.push(c.v); return r; }
}
export class Tree {
  constructor(items) { this.nodes = {}; items.forEach(i => this.nodes[i.id] = { ...i, children: [] }); this.root = null;
    Object.values(this.nodes).forEach(n => n.parent && this.nodes[n.parent] ? this.nodes[n.parent].children.push(n) : (this.root = this.root || n)); }
  preorder(n = this.root, d = 0, out = []) { if (n) { out.push([n, d]); n.children.forEach(c => this.preorder(c, d + 1, out)); } return out; }
  // Rekursi: base case = leaf (tidak punya anak)
  rekap(n = this.root) {
    const t = { capacity: 0, occupants: 0, posko: 0 };
    if (!n) { t.sisa = 0; return t; }   // pohon belum terisi
    if (n.type === 'posko') { t.capacity = n.capacity || 0; t.occupants = n.occupants || 0; t.posko = 1; }
    n.children.forEach(c => { const r = this.rekap(c); t.capacity += r.capacity; t.occupants += r.occupants; t.posko += r.posko; });
    t.sisa = t.capacity - t.occupants; return t;
  }
}
class MinHeap {
  constructor() { this.h = []; }
  push(k, v) { const h = this.h; h.push([k, v]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
  pop() { const h = this.h, top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; }
  get size() { return this.h.length; }
}
export class Graph {
  constructor(nodes, roads) { this.nodes = nodes; this.adj = {}; Object.keys(nodes).forEach(k => this.adj[k] = []);
    roads.forEach(r => { if (r.flooded) return; this.adj[r.from].push({ to: r.to, w: r.w, road: r.name }); this.adj[r.to].push({ to: r.from, w: r.w, road: r.name }); }); } // ruas banjir = bobot ∞ (tidak dimasukkan)
  dijkstra(start, targets) {
    const dist = { [start]: 0 }, prev = {}, pq = new MinHeap(); pq.push(0, start);
    while (pq.size) { const [d, u] = pq.pop(); if (d > (dist[u] ?? Infinity)) continue; if (targets.includes(u)) return this.path(prev, dist, start, u);
      for (const e of this.adj[u] || []) { const nd = d + e.w; if (nd < (dist[e.to] ?? Infinity)) { dist[e.to] = nd; prev[e.to] = [u, e.road]; pq.push(nd, e.to); } } }
    return null;
  }
  path(prev, dist, s, t) { const ids = [t], roads = []; for (let c = t; c !== s;) { const [p, r] = prev[c]; roads.unshift(r); ids.unshift(p); c = p; } return { ids, roads, distance: dist[t] }; }
}
