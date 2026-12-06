/* GameMap: data 5 level, pengecekan solid, dan rendering dunia.
 *
 * Aturan desain (dihitung dari fisika di physics.js):
 *  - Tinggi lompatan penuh  ≈ 118 px (±3.7 tile). Tinggi karakter = 34 px.
 *  - Jarak lompatan maksimum ≈ 150 px datar (±4.7 tile) → lubang maksimal 3 tile.
 *  - Rintangan di tanah (pipa) maksimal 3 tile tinggi (96 px) agar bisa dilompati.
 *  - Ruang bebas di bawah blok/platform minimal 2 tile (64 px) agar karakter bisa lewat di bawahnya.
 *  - Lucky Block & Brick berada 4 tile di atas lantai (baris lantai - 4): kepala karakter
 *    menyentuh dasar blok dari tanah (naik ±62 px dari max 118 px), tapi tidak bisa diinjak dari tanah.
 *  - Lucky Block adalah tile SOLID (id 7): bisa dipukul dari bawah, diinjak dari atas, dan memantul.
 *
 * Kode tile: 0 kosong, 1 tanah, 2 brick, 3-6 pipa (kiri-atas, kanan-atas, kiri-badan, kanan-badan), 7 Lucky Block.
 */
const TILE_LUCKY = 7;

/* Pola grup blok: 'B' = brick, '?' = Lucky Block, '.' = kosong.
 * groups: [kolom, baris, pola, koinDiAtas?]   ledges: [kolom, baris, panjang]
 * raises: [kolomAwal, kolomAkhir, tinggiTile] (dataran tinggi / gunung)
 * pipes: [kolom, tinggiTile] (lebar 2 tile)    pits: [kolomAwal, kolomAkhir]
 * spikes: [kolomAwal, kolomAkhir]              enemies: [kolom]
 * moving: {c: kolomAwal lubang, w: lebar platform (tile), amp, base}
 */
const LEVEL_DATA = [
  { // 1 – Positive World: datar, lubang pendek, pipa rendah
    pits: [[24,25],[58,59],[98,99],[128,129]],
    pipes: [[14,2],[40,2],[72,2],[112,2]],
    groups: [[19,9,'B?B'],[46,9,'B?B?B'],[75,9,'BB?BB',true]],
    ledges: [[29,10,3],[64,10,3],[86,10,3],[120,10,3]],
    spikes: [],
    enemies: [36,66,106],
    raises: [],
    coins: [[4,12,3],[50,12,3],[92,12,3]]
  },
  { // 2 – Comparative Forest: pipa lebih tinggi, lubang 3 tile, duri
    pits: [[20,21],[50,52],[86,87],[118,120]],
    pipes: [[10,2],[30,2],[64,3],[96,2],[134,3]],
    groups: [[15,9,'B?B'],[40,9,'B?B?B'],[67,9,'BB?BB',true],[104,9,'B?B']],
    ledges: [[25,10,3],[56,10,3],[80,10,3],[124,10,3]],
    spikes: [[76,77],[110,111]],
    enemies: [34,46,90,114],
    raises: [],
    coins: [[4,12,3],[44,12,2],[100,12,3]]
  },
  { // 3 – Superlative Mountain: gunung + platform bergerak di atas lubang lebar
    pits: [[18,19],[44,46],[104,105]],
    pipes: [[10,2],[30,3],[88,2],[118,3]],
    groups: [[24,9,'B?B?B'],[55,6,'B?B?B'],[91,9,'B?B'],[123,9,'BB?BB']],
    ledges: [[96,10,3]],
    spikes: [[38,39],[60,61],[110,111]],
    enemies: [34,57,70,98,124],
    raises: [[48,49,1],[50,51,2],[52,63,3],[64,65,2],[66,67,1]],
    moving: {c:74, w:4, amp:36, base:392},
    pitsMoving: [[74,79]],
    coins: [[4,12,3],[84,12,2]]
  },
  { // 4 – Grammar Challenge: gabungan, dataran tinggi, duri, platform bergerak
    pits: [[16,17],[36,38],[108,109],[124,125]],
    pipes: [[8,2],[26,3],[46,2],[72,3],[100,2],[114,3]],
    groups: [[30,9,'B?B?B'],[49,9,'B?B'],[83,6,'B?B?B'],[117,9,'B?B']],
    ledges: [[20,10,3],[56,10,3],[104,10,3]],
    spikes: [[54,55],[89,90],[130,131]],
    enemies: [22,42,58,104,134],
    raises: [[76,77,1],[78,79,2],[80,91,3],[92,93,2],[94,95,1]],
    moving: {c:62, w:4, amp:36, base:392},
    pitsMoving: [[62,67]],
    coins: [[4,12,3],[134,12,2]]
  },
  { // 5 – Final Challenge: lubang 3 tile, dua rintangan besar, 7 Lucky Block
    pits: [[14,16],[33,35],[92,94],[132,134]],
    pipes: [[8,2],[22,3],[40,3],[98,3],[108,2],[120,3]],
    groups: [[26,9,'B?B?B'],[43,9,'?B?'],[75,6,'B?B?B'],[116,9,'B?B']],
    ledges: [[58,10,3],[126,10,3]],
    spikes: [[62,63],[80,81],[103,104]],
    enemies: [28,49,77,114,126,150],
    raises: [[68,69,1],[70,71,2],[72,83,3],[84,85,2],[86,87,1]],
    moving: {c:52, w:4, amp:36, base:392},
    pitsMoving: [[52,57]],
    coins: [[4,12,3],[64,12,3],[130,12,2]]
  }
];

class GameMap {
  constructor(level = 1) {
    this.level = level;
    this.TILE = 32; this.cols = 160; this.rows = 15;
    this.width = this.cols * this.TILE; this.height = this.rows * this.TILE;
    this.tiles = new Uint8Array(this.cols * this.rows);
    this.coins = [];
    this.luckyBlocks = [];
    this.goalX = 154 * this.TILE;
    this.spawn = { x: 2 * this.TILE, y: 13 * this.TILE - 34 };
    this.build();
  }

  set(c, r, v) { this.tiles[r * this.cols + c] = v; }
  get(c, r) { return this.tiles[r * this.cols + c]; }
  luckyAt(c, r) { return this.luckyBlocks.find(b => b.c === c && b.r === r) || null; }

  /** Baris koin horizontal (koordinat tile). */
  coinRow(c, r, n) { for (let i = 0; i < n; i++) this.coins.push(this.makeCoin(c + i, r)); }

  /** Kolom brick setinggi h tile di atas lantai kolom c (untuk tangga). */
  column(c, h) { for (let k = 1; k <= h; k++) this.set(c, this.floor[c] - k, 2); }

  build() {
    const L = LEVEL_DATA[Math.max(0, Math.min(LEVEL_DATA.length, this.level) - 1)];
    const T = this.TILE;

    // 1) Lantai: baris permukaan tiap kolom (null = lubang).
    this.floor = new Array(this.cols).fill(13);
    for (const [a, b, h] of L.raises) for (let c = a; c <= b; c++) this.floor[c] = 13 - h;
    const pits = L.pits.concat(L.pitsMoving || []);
    for (const [a, b] of pits) for (let c = a; c <= b; c++) this.floor[c] = null;
    for (let c = 0; c < this.cols; c++) {
      if (this.floor[c] === null) continue;
      for (let r = this.floor[c]; r < this.rows; r++) this.set(c, r, 1);
    }

    // 2) Pipa: lebar 2 tile, berdiri di atas lantai.
    for (const [c, h] of L.pipes) {
      const top = this.floor[c] - h;
      for (let r = top; r < this.floor[c]; r++) {
        this.set(c, r, r === top ? 3 : 5);
        this.set(c + 1, r, r === top ? 4 : 6);
      }
      this.coinRow(c, top - 1, 2);                    // koin di atas pipa → memandu lompatan
    }

    // 3) Grup Brick + Lucky Block (solid). Baris = lantai - 4 → bisa dipukul dari bawah.
    for (const [c, r, pat, coinsTop] of L.groups) {
      for (let i = 0; i < pat.length; i++) {
        const ch = pat[i]; if (ch === '.') continue;
        if (ch === '?') {
          this.set(c + i, r, TILE_LUCKY);
          this.luckyBlocks.push({ c: c + i, r, x: (c + i) * T, y: r * T, w: T, h: T, used: false, bump: 0 });
        } else this.set(c + i, r, 2);
      }
      if (coinsTop) this.coinRow(c + 1, r - 1, pat.length - 2);
    }

    // 4) Ledge (platform rendah, bisa dicapai dengan satu lompatan) + koin di atasnya.
    for (const [c, r, n] of L.ledges) {
      for (let i = 0; i < n; i++) this.set(c + i, r, 2);
      this.coinRow(c + 1, r - 1, Math.max(1, n - 2));
    }

    // 5) Lubang: koin melengkung di atas lubang menunjukkan lintasan lompatan.
    for (const [a, b] of L.pits) this.coinRow(a - 1, 10, b - a + 3);
    for (const [a, b] of (L.pitsMoving || [])) this.coinRow(a + 1, 9, b - a - 1);

    // 6) Tangga akhir sebelum bendera: naik 4 tile, dataran kecil, lalu turun.
    for (let i = 0; i < 4; i++) this.column(139 + i, i + 1);
    this.column(143, 4); this.column(144, 4);
    for (let i = 0; i < 3; i++) this.column(145 + i, 3 - i);
    this.coinRow(143, 8, 2);

    // 7) Koin tambahan di tanah.
    for (const [c, r, n] of L.coins) this.coinRow(c, r, n);

    // 8) Musuh: berjalan di lantai datar (kolom c ± 2).
    this.enemies = L.enemies.map((c, i) => ({
      x: c * T, y: this.floor[c] * T - 24, w: 24, h: 24,
      vx: (i % 2 ? -1 : 1) * 58, vy: 0, lo: (c - 2) * T, hi: (c + 2) * T + 24,
      dead: false, onGround: true
    }));

    // 9) Duri: menempel di lantai.
    this.spikes = [];
    for (const [a, b] of L.spikes) for (let c = a; c <= b; c++)
      this.spikes.push({ x: c * T, y: this.floor[c] * T - 10, w: T, h: 10 });

    // 10) Platform bergerak: jembatan di atas lubang lebar. Level tanpa lubang lebar → nonaktif.
    if (L.moving) {
      const m = L.moving;
      this.movingPlatform = { x: (m.c + 1) * T, y: m.base, w: m.w * T, h: 16, baseY: m.base, amp: m.amp, phase: 0, active: true };
    } else {
      this.movingPlatform = { x: -1000, y: 0, w: 0, h: 0, baseY: 0, amp: 0, phase: 0, active: false };
    }

    // 11) Semak dekoratif hanya di tanah rata tanpa objek di atasnya.
    this.bushes = [];
    for (let b = 3; b < this.cols - 4; b += 7) {
      let ok = true;
      for (let c = b; c < b + 3 && ok; c++) if (this.floor[c] !== 13 || this.get(c, 12) !== 0) ok = false;
      if (ok) this.bushes.push(b);
    }
    this.totalCoins = this.coins.length;
  }

  // Returns the top of the nearest solid surface below the requested spawn baseline.
  findEnemySpawnY(x, w, h, fromY) {
    const T=this.TILE, c0=Math.floor(x/T), c1=Math.floor((x+w-0.01)/T);
    for(let r=Math.max(0,Math.floor(fromY/T));r<this.rows;r++){
      let supported=false;
      for(let c=c0;c<=c1;c++) if(this.isSolid(c,r)){supported=true;break;}
      if(supported) return r*T-h;
    }
    return this.height-h;
  }

  makeCoin(c, r) { return { x: c * 32 + 8, y: r * 32 + 6, w: 16, h: 20, got: false }; }

  isSolid(c, r) {
    if (c < 0 || c >= this.cols) return true;   // dinding tak terlihat di kiri & kanan
    if (r < 0 || r >= this.rows) return false;  // atas bebas, bawah = lubang
    return this.get(c, r) !== 0;
  }

  collectCoins(player) {
    let n = 0;
    for (const c of this.coins) if (!c.got && Physics.overlap(player, c)) { c.got = true; n++; }
    return n;
  }

  /* ---------- Rendering ---------- */
  draw(ctx, camX, view, time) {
    ctx.fillStyle = ['#5c94fc','#66b35a','#b5a4dd','#db8850','#354f7d'][this.level-1] || '#5c94fc'; ctx.fillRect(0, 0, view.w, view.h);
    this.drawClouds(ctx, camX, time);
    this.drawHills(ctx, camX);
    const T = this.TILE, c0 = Math.floor(camX / T), c1 = c0 + Math.ceil(view.w / T) + 1;
    for (const b of this.bushes) this.drawBush(ctx, Math.round(b * T - camX), 13 * T);
    for (let r = 0; r < this.rows; r++) for (let c = c0; c <= c1 && c < this.cols; c++) {
      const t = this.get(c, r);
      if (t && t !== TILE_LUCKY) this.drawTile(ctx, t, Math.round(c * T - camX), r * T, r === 0 || this.get(c, r - 1) === 0);
    }
    this.drawCoins(ctx, camX, time);
    this.drawHazards(ctx, camX, time);
    this.drawLuckyBlocks(ctx, camX, time);
    this.drawFlag(ctx, Math.round(camX), time);
  }

  drawClouds(ctx, camX, time) {
    const span = 1500;
    for (let i = 0; i < 9; i++) {
      const bx = i * 170 + (i * 53 % 90), y = 30 + (i * 47 % 110), u = 8 * (1 + (i % 3) * .5);
      const x = Math.round(((bx - camX * 0.25 + time * 6) % span + span) % span - 200);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + u * 2, y, u * 4, u); ctx.fillRect(x + u, y + u, u * 7, u); ctx.fillRect(x, y + u * 2, u * 9, u);
      ctx.fillStyle = '#cfe0ff'; ctx.fillRect(x, y + u * 3 - 2, u * 9, 2);
    }
  }

  drawHills(ctx, camX) {
    const span = 1280;
    for (let i = 0; i < 6; i++) {
      const w = i % 2 ? 224 : 320, h = i % 2 ? 96 : 144;
      const x = Math.round(((i * 300 + 60 - camX * 0.4) % span + span) % span - 320);
      for (let k = 0; k < h / 16; k++) {
        ctx.fillStyle = k % 2 ? '#3fa634' : '#4fc13a';
        ctx.fillRect(x + k * 16, 416 - (k + 1) * 16, w - k * 32, 16);
      }
    }
  }

  drawBush(ctx, x, y) {
    ctx.fillStyle = '#2f8a2a'; ctx.fillRect(x, y - 16, 96, 16); ctx.fillRect(x + 16, y - 32, 64, 16);
    ctx.fillStyle = '#5bb83a'; ctx.fillRect(x + 4, y - 14, 88, 12); ctx.fillRect(x + 20, y - 30, 56, 12);
  }

  drawTile(ctx, t, x, y, topRow) {
    const T = this.TILE;
    if (t === 1) {
      ctx.fillStyle = '#b5651d'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = '#8b4a12'; ctx.fillRect(x + 6, y + 14, 4, 4); ctx.fillRect(x + 20, y + 22, 4, 4); ctx.fillRect(x + 22, y + 16, 4, 4);
      if (topRow) {
        ctx.fillStyle = '#2f8a2a'; ctx.fillRect(x, y, T, 10); ctx.fillRect(x + 4, y + 10, 6, 4); ctx.fillRect(x + 18, y + 10, 6, 6);
        ctx.fillStyle = '#5bb83a'; ctx.fillRect(x, y, T, 6);
      }
    } else if (t === 2) {
      ctx.fillStyle = '#6e3a0e'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = '#e0a030'; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
      ctx.fillStyle = '#f7d16b'; ctx.fillRect(x + 2, y + 2, T - 4, 4);
      ctx.fillStyle = '#6e3a0e';
      for (const [dx, dy] of [[4,4],[T-8,4],[4,T-8],[T-8,T-8]]) ctx.fillRect(x + dx, y + dy, 4, 4);
    } else {
      const left = t === 3 || t === 5, top = t === 3 || t === 4;
      ctx.fillStyle = '#0e6b1a'; ctx.fillRect(x, y, T, T);
      ctx.fillStyle = '#2fbf3c'; ctx.fillRect(x + (left ? 4 : 0), y + (top ? 4 : 0), T - 4, T - (top ? 4 : 0));
      if (left) { ctx.fillStyle = '#8ef08f'; ctx.fillRect(x + 8, y + (top ? 8 : 0), 5, T - (top ? 8 : 0)); }
      if (top) { ctx.fillStyle = '#0e6b1a'; ctx.fillRect(x, y + 24, T, 4); }
    }
  }

  drawCoins(ctx, camX, time) {
    this.coins.forEach((c, i) => {
      if (c.got || c.x - camX < -32 || c.x - camX > 840) return;
      const w = Math.max(4, Math.round(Math.abs(Math.cos(time * 4 + i)) * 4) * 4);
      const x = Math.round(c.x - camX + (16 - w) / 2), y = Math.round(c.y + Math.sin(time * 3 + i) * 2);
      ctx.fillStyle = '#b8860b'; ctx.fillRect(x, y, w, 20);
      if (w > 4) { ctx.fillStyle = '#ffcf33'; ctx.fillRect(x + 2, y + 2, w - 4, 16); ctx.fillStyle = '#fff0a0'; ctx.fillRect(x + 2, y + 2, 2, 10); }
    });
  }


  drawLuckyBlocks(ctx, camX, time) {
    for (const b of this.luckyBlocks) {
      const x = Math.round(b.x - camX); if (x < -40 || x > 840) continue;
      // Efek pantul saat dipukul dari bawah (blok tetap solid, hanya gambarnya yang naik sebentar).
      const by = b.y - (b.bump > 0 ? Math.round(Math.sin(b.bump / 0.18 * Math.PI) * 8) : 0);
      const glow = b.used ? 0 : (Math.sin(time * 6 + b.c) * .5 + .5);
      ctx.fillStyle = b.used ? '#9a741e' : (glow > .6 ? '#ffd94d' : '#ffcf33'); ctx.fillRect(x + 2, by + 2, 28, 28);
      ctx.fillStyle = b.used ? '#b58a2a' : '#fff0a0'; ctx.fillRect(x + 4, by + 4, 24, 5);
      ctx.fillStyle = '#6e3a0e'; ctx.fillRect(x, by, 32, 4); ctx.fillRect(x, by + 28, 32, 4); ctx.fillRect(x, by, 4, 32); ctx.fillRect(x + 28, by, 4, 32);
      ctx.fillRect(x + 6, by + 6, 3, 3); ctx.fillRect(x + 23, by + 6, 3, 3); ctx.fillRect(x + 6, by + 23, 3, 3); ctx.fillRect(x + 23, by + 23, 3, 3);
      if (!b.used) { ctx.fillStyle = '#fff'; ctx.font = 'bold 22px monospace'; ctx.textAlign = 'center'; ctx.fillText('?', x + 16, by + 24); }
    }
  }
  drawHazards(ctx,camX,time) {
    const p=this.movingPlatform; p.phase=time; p.y=p.baseY+Math.sin(time*1.4)*p.amp;
    let x=Math.round(p.x-camX); if(p.active&&x>-p.w-20&&x<900){ctx.fillStyle='#7143c4';ctx.fillRect(x,p.y,p.w,p.h);ctx.fillStyle='#bca4ff';ctx.fillRect(x,p.y,p.w,5);}
    for(const sp of this.spikes){x=Math.round(sp.x-camX); if(x>-40&&x<840){ctx.fillStyle='#ddd'; for(let k=0;k<4;k++){ctx.beginPath();ctx.moveTo(x+k*8,sp.y+10);ctx.lineTo(x+k*8+4,sp.y);ctx.lineTo(x+k*8+8,sp.y+10);ctx.fill();}ctx.fillStyle='#f44';ctx.fillRect(x,sp.y+10,32,2);}}
    for(const e of this.enemies){if(e.dead)continue;x=Math.round(e.x-camX);if(x>-40&&x<840){ctx.fillStyle='#8c2c20';ctx.fillRect(x,e.y+8,24,16);ctx.fillStyle='#f4a261';ctx.fillRect(x+3,e.y,18,10);ctx.fillStyle='#fff';ctx.fillRect(x+6,e.y+4,4,4);ctx.fillRect(x+15,e.y+4,4,4);ctx.fillStyle='#211';ctx.fillRect(x+7,e.y+5,2,2);ctx.fillRect(x+16,e.y+5,2,2);}}
  }

  drawFlag(ctx, camX, time) {
    const x = this.goalX - camX, base = 13 * 32;
    if (x < -64 || x > 860) return;
    ctx.fillStyle = '#6e3a0e'; ctx.fillRect(x - 12, base - 32, 32, 32);
    ctx.fillStyle = '#e0a030'; ctx.fillRect(x - 10, base - 30, 28, 28);
    ctx.fillStyle = '#eeeeee'; ctx.fillRect(x, base - 32 - 256, 8, 256);
    ctx.fillStyle = '#ffcf33'; ctx.fillRect(x - 4, base - 32 - 268, 16, 16);
    const wave = Math.round(Math.sin(time * 5) * 2) * 2;
    ctx.fillStyle = '#e52521';
    for (let k = 0; k < 5; k++) ctx.fillRect(x - 40 + wave, base - 32 - 248 + k * 8, 40 - k * 8, 8);
  }
}
