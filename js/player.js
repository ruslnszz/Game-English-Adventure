/* Player controls, movement, and three selectable character skins. */
const CHARACTER_SKINS = {
  coin: { name: 'Sumbul', src: 'assets/characters/cat-coin.png' },
  glasses: { name: 'Purnomo', src: 'assets/characters/cat-glasses.png' },
  hero: { name: 'Adventurer', src: 'assets/characters/adventurer.png' }
};
let selectedCharacter = 'coin';

const Input = {
  LEFT: ['KeyA', 'ArrowLeft'], RIGHT: ['KeyD', 'ArrowRight'], JUMP: ['Space', 'KeyW', 'ArrowUp'],
  keys: new Set(), jumpPressed: false, enabled: false,
  init() {
    addEventListener('keydown', e => {
      if (!this.enabled) return;
      if ([...this.LEFT, ...this.RIGHT, ...this.JUMP].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.JUMP.includes(e.code)) this.jumpPressed = true;
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    this.initTouch();
  },
  /* On-screen controls. One pointer = one finger: several fingers work at once (hold right + tap jump),
     and a finger can slide between left and right without lifting. */
  initTouch() {
    const pad = document.getElementById('touch-controls'); if (!pad) return;
    const MIN_JUMP_HOLD = 110;                              // ms: a quick tap still produces a proper jump
    const codeOf = k => k === 'left' ? 'ArrowLeft' : k === 'right' ? 'ArrowRight' : 'Space';
    const ptrs = new Map();                                 // pointerId -> {btn, key}
    const timers = new Set();
    let jumpDownAt = 0;
    const held = key => { for (const e of ptrs.values()) if (e.key === key) return true; return false; };
    const visual = (key, on) => pad.querySelectorAll('.touch-btn[data-key="' + key + '"]').forEach(b => b.classList.toggle('pressed', on));
    const press = (id, btn) => {
      const key = btn.dataset.key;
      ptrs.set(id, { btn, key });
      this.keys.add(codeOf(key)); visual(key, true);
      if (key === 'jump') {
        jumpDownAt = performance.now(); this.jumpPressed = true;
        try { if (navigator.vibrate) navigator.vibrate(8); } catch (_) {}
      }
    };
    const release = id => {
      const e = ptrs.get(id); if (!e) return;
      ptrs.delete(id);
      if (held(e.key)) return;                              // another finger still holds this button
      const drop = () => { if (!held(e.key)) { this.keys.delete(codeOf(e.key)); visual(e.key, false); } };
      const wait = e.key === 'jump' ? MIN_JUMP_HOLD - (performance.now() - jumpDownAt) : 0;
      if (wait > 0) { const t = setTimeout(() => { timers.delete(t); drop(); }, wait); timers.add(t); } else drop();
    };
    pad.addEventListener('pointerdown', e => {
      const btn = e.target.closest ? e.target.closest('.touch-btn') : null; if (!btn) return;
      e.preventDefault(); if (!this.enabled) return;
      press(e.pointerId, btn);
    });
    window.addEventListener('pointermove', e => {
      const cur = ptrs.get(e.pointerId); if (!cur || cur.key === 'jump') return;
      const el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest ? el.closest('.touch-btn') : null;
      if (b && b !== cur.btn && b.dataset.key !== 'jump') { release(e.pointerId); press(e.pointerId, b); }   // slide left <-> right
    });
    ['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, e => release(e.pointerId)));
    pad.addEventListener('contextmenu', e => e.preventDefault());
    this._touchReset = () => { ptrs.clear(); timers.forEach(clearTimeout); timers.clear(); pad.querySelectorAll('.touch-btn').forEach(b => b.classList.remove('pressed')); };
  },
  down(list) { return list.some(k => this.keys.has(k)); },
  clear() { this.keys.clear(); this.jumpPressed = false; if (this._touchReset) this._touchReset(); }
};

class Player {
  constructor(x, y) {
    this.w = 28; this.h = 34;
    this.images = {};
    this.setCharacter(selectedCharacter);
    this.reset(x, y);
  }
  setCharacter(id) {
    selectedCharacter = CHARACTER_SKINS[id] ? id : 'coin';
    this.characterId = selectedCharacter;
    const im = new Image();
    im.src = CHARACTER_SKINS[this.characterId].src;
    this.images.skin = im;
  }
  reset(x, y) {
    Object.assign(this, { x, y, vx: 0, vy: 0, onGround: false, facing: 1, coyote: 0, jumpBuf: 0, jumping: false, animTime: 0, hitTimer: 0 });
  }
  update(dt, map) {
    const P = Physics, dir = (Input.down(Input.RIGHT) ? 1 : 0) - (Input.down(Input.LEFT) ? 1 : 0), jumpHeld = Input.down(Input.JUMP);
    if (dir) { this.facing = dir; this.vx += dir * P.ACCEL * dt; this.vx = Math.max(-P.MOVE_SPEED, Math.min(P.MOVE_SPEED, this.vx)); }
    else { const f = P.FRICTION * dt; this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f; }
    this.coyote = this.onGround ? P.COYOTE_TIME : this.coyote - dt;
    this.jumpBuf = Input.jumpPressed ? P.JUMP_BUFFER : this.jumpBuf - dt;
    Input.jumpPressed = false;
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vy = P.JUMP_VELOCITY; this.jumpBuf = 0; this.coyote = 0; this.jumping = true;
      if (this.onJump) this.onJump();
    }
    if (this.jumping && !jumpHeld && this.vy < 0) { this.vy *= P.JUMP_CUT; this.jumping = false; }
    this.vy = Math.min(this.vy + P.GRAVITY * dt, P.MAX_FALL);
    Physics.moveX(this, map, dt); Physics.moveY(this, map, dt);
    if (this.onGround) this.jumping = false;
    this.x = Math.max(0, Math.min(map.width - this.w, this.x));
    this.animTime += dt * (Math.abs(this.vx) > 8 ? 11 : 3);
    this.hitTimer = Math.max(0, this.hitTimer - dt);
  }
  draw(ctx, camX) {
    const img = this.images.skin;
    const moving = Math.abs(this.vx) > 12, air = !this.onGround;
    const bob = !air && moving ? Math.sin(this.animTime * 2.6) * 2 : (!air ? Math.sin(this.animTime * 1.5) : 0);
    const squash = !air && moving ? 1 + Math.sin(this.animTime * 5) * .035 : 1;
    const w = this.characterId === 'hero' ? 40 : 46, h = this.characterId === 'hero' ? 54 : 54;
    const x = Math.round(this.x + this.w / 2 - camX), y = Math.round(this.y + this.h - h + bob);
    ctx.save();
    ctx.globalAlpha = this.hitTimer > 0 && Math.floor(this.hitTimer * 18) % 2 ? .45 : 1;
    ctx.translate(x, y + h);
    if (this.facing < 0) ctx.scale(-1, 1);
    if (air) ctx.rotate(Math.max(-.12, Math.min(.12, this.vx / 1800)));
    ctx.scale(squash, air ? 1.02 : 1 / squash);
    if (img && img.complete && img.naturalWidth) {
      ctx.drawImage(img, -w / 2, -h, w, h);
    } else {
      ctx.fillStyle = '#e34b35'; ctx.fillRect(-10, -30, 20, 30);
      ctx.fillStyle = '#fff'; ctx.fillRect(-5, -24, 4, 4); ctx.fillRect(3, -24, 4, 4);
    }
    ctx.restore();
  }
}
