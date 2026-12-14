/* Integrated stage-two gameplay: levels, quiz blocks, lives, enemies, and persistent progress. */
(() => {
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d'), VIEW = { w: canvas.width, h: canvas.height }, STEP = 1 / 60;
  const names = ['Positive World', 'Comparative Forest', 'Superlative Mountain', 'Grammar Challenge', 'Final Challenge'];
  const saved = (() => { try { return JSON.parse(localStorage.getItem('englishAdventureSave') || '{}') } catch { return {} } })();
  const game = { state: 'menu', level: Math.max(1, Math.min(5, saved.level || 1)), unlocked: Math.max(1, Math.min(5, saved.unlocked || 1)), high: saved.high || 0, score: 0, lives: 3, coins: 0, map: null, player: null, camX: 0, time: 0, acc: 0, last: 0, damageLock: 0, quizBlock: null, usedQuestions: [], pendingQuiz: null, gateCd: 0, prevBest: saved.high || 0 };
  const save = () => { try { localStorage.setItem('englishAdventureSave', JSON.stringify({ level: game.level, unlocked: game.unlocked, high: game.high, score: game.score })) } catch { } };
  const levelName = () => names[game.level - 1];
  function start(level = game.level) { if (!game.score) game.prevBest = game.high; game.level = level; game.map = new GameMap(level); game.player = new Player(game.map.spawn.x, game.map.spawn.y); game.player.setCharacter(selectedCharacter); game.player.onJump = () => GameSound.jump(); game.coins = 0; game.lives = 3; game.camX = 0; game.acc = 0; game.damageLock = 0; game.usedQuestions = []; game.score = game.score || 0; game.gateCd = 0; UI.setCoins(0, game.map.totalCoins); UI.setQuiz(0, game.map.gate.total); UI.hideOverlay(); UI.show('game'); Input.clear(); Input.enabled = true; game.state = 'playing'; UI.setHud(game.score, game.lives, game.level, game.high); GameSound.unlock(); GameSound.playBackgroundMusic(); UI.toast('MISSION: Answer all ' + game.map.gate.total + ' Lucky Blocks (?) to open the gate to the flag!', 'info', 5500); }
  function menu() { game.state = 'menu'; Input.enabled = false; Input.clear(); closeQuiz(); UI.hideToast(); UI.hideOverlay(); UI.show('menu'); }
  function pause() { if (game.state !== 'playing') return; game.state = 'paused'; Input.enabled = false; Input.clear(); UI.overlay('Paused', 'Game paused.', 'Resume', resume); }
  function resume() { UI.hideOverlay(); Input.enabled = true; game.state = 'playing'; game.last = performance.now(); }
  function showQuiz(block) { game.quizBlock = block; game.state = 'quiz'; Input.enabled = false; Input.clear(); const pool = QuizBank.filter(q => q.level === game.level); let unused = pool.filter(q => !game.usedQuestions.includes(q)); if (!unused.length) { game.usedQuestions = []; unused = pool; } const q = unused[Math.floor(Math.random() * unused.length)]; game.usedQuestions.push(q); const order = q.a.map((v, i) => ({ v, i })); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[order[i], order[j]] = [order[j], order[i]]; } game.pendingQuiz = { q, order, answered: false }; const modal = document.getElementById('quiz-modal'); modal.innerHTML = `<div class="quiz-card"><div class="quiz-tag">${levelName()} • Lucky Block ${game.map.answeredCount() + 1}/${game.map.gate.total}</div><h2>Question!</h2><p class="quiz-question">${q.q}</p><div class="quiz-answers">${order.map((o, i) => `<button class="quiz-answer" data-choice="${i}"><b>${'ABCD'[i]}.</b> ${o.v}</button>`).join('')}</div><div id="quiz-feedback" class="quiz-feedback"></div><button id="quiz-close" class="btn" disabled>Continue</button></div>`; modal.classList.remove('hidden'); modal.querySelectorAll('.quiz-answer').forEach(b => b.onclick = () => answerQuiz(+b.dataset.choice)); document.getElementById('quiz-close').onclick = closeQuiz; }
  function answerQuiz(choice) { const p = game.pendingQuiz; if (!p || p.answered) return; p.answered = true; const right = p.order[choice].i === p.q.correct; const fb = document.getElementById('quiz-feedback'); if (right) { game.score += 1000; game.high = Math.max(game.high, game.score); fb.innerHTML = '<strong class="correct">Correct! +1000 points</strong><p>' + p.q.exp + '</p>'; GameSound.correctAnswer(); } else { damage(1); game.high = Math.max(game.high, game.score); fb.innerHTML = '<strong class="wrong">Not quite!</strong><p>' + p.q.exp + '</p>'; GameSound.wrongAnswer(); } game.map.luckyBlocks.forEach(b => { if (b === game.quizBlock) b.used = true; }); p.order.forEach((o, i) => { const btn = document.querySelector(`[data-choice="${i}"]`); btn.disabled = true; if (o.i === p.q.correct) btn.classList.add('answer-correct'); else if (i === choice) btn.classList.add('answer-wrong'); }); document.getElementById('quiz-close').disabled = false; UI.setQuiz(game.map.answeredCount(), game.map.gate.total); UI.setHud(game.score, game.lives, game.level, game.high); save(); }
  function closeQuiz() { const modal = document.getElementById('quiz-modal'); if (modal) modal.classList.add('hidden'); game.pendingQuiz = null; game.quizBlock = null; if (game.state === 'quiz') { if (game.lives <= 0) gameOver(); else { game.state = 'playing'; Input.enabled = true; game.last = performance.now(); gateProgress(); } } }
  function gateProgress() { const m = game.map, g = m.gate; if (!g || g.open) return; const ans = m.answeredCount(), left = g.total - ans; if (left <= 0) { m.openGate(); GameSound.levelComplete(); UI.toast('GATE OPEN! All questions answered. Head for the flag!', 'success', 4500); } else UI.toast('Lucky Block ' + ans + '/' + g.total + ' answered. ' + left + ' more to open the gate.', 'info', 3500); }
  function damage(n = 1) { if (game.damageLock > 0 || !['playing', 'quiz'].includes(game.state)) return; game.lives = Math.max(0, game.lives - n); game.damageLock = 1.15; game.player.vy = -260; game.player.hitTimer = .45; GameSound.playerHit(); UI.setHud(game.score, game.lives, game.level, game.high); if (game.lives <= 0) gameOver(); }
  function gameOver() { game.state = 'over'; GameSound.gameOver(); Input.enabled = false; Input.clear(); const qm = document.getElementById('quiz-modal'); if (qm) qm.classList.add('hidden'); game.high = Math.max(game.high, game.score); save(); UI.overlay('Game Over', `Score: ${game.score} • Best: ${game.high}`, 'Restart', () => { game.score = 0; start(game.level); }); }
  function levelComplete() { game.state = 'complete'; GameSound.levelComplete(); Input.enabled = false; Input.clear(); game.high = Math.max(game.high, game.score); if (game.level === 5) { save(); UI.overlay('Victory!', 'You finished all five worlds!', 'Play Again', () => { game.level = 1; game.score = 0; game.unlocked = 1; save(); start(1); }, { score: game.score, best: game.high, record: game.score > game.prevBest && game.score > 0 }); } else { game.unlocked = Math.max(game.unlocked, game.level + 1); save(); UI.overlay('Level Complete!', `${levelName()} cleared! Score: ${game.score}`, 'Next Level', () => start(game.level + 1)); } }
  function update(dt) {
    const map = game.map, p = game.player; game.damageLock = Math.max(0, game.damageLock - dt); const oldY = p.y, oldVy = p.vy; map.movingPlatform.phase = game.time; map.movingPlatform.y = map.movingPlatform.baseY + Math.sin(game.time * 1.4) * map.movingPlatform.amp;
    p.update(dt, map);
    map.updateGate(dt);
    // Gerbang terkunci: mendekat memicu peringatan + getaran gerbang (dibatasi agar tidak spam).
    const gt = map.gate; game.gateCd = Math.max(0, game.gateCd - dt);
    if (!gt.open && game.gateCd <= 0 && p.x + p.w >= gt.x - 6) { gt.shake = .35; game.gateCd = 2.8; const left = gt.total - map.answeredCount(); GameSound.wrongAnswer(); UI.toast('GATE LOCKED! Answer ' + left + ' more Lucky Block' + (left === 1 ? '' : 's') + ' (' + map.answeredCount() + '/' + gt.total + ') before you continue.', 'warn', 3800); }
    // Lucky Block solid: dipukul dari bawah (kepala menabrak dasar blok) → pantul + kuis (sekali per blok).
    for (const b of map.luckyBlocks) b.bump = Math.max(0, b.bump - dt);
    if (p.hitHeadBlock) { const blk = map.luckyAt(p.hitHeadBlock.c, p.hitHeadBlock.r); if (blk) { blk.bump = .18; if (!blk.used && game.state === 'playing') { GameSound.luckyBlock(); showQuiz(blk); } } }
    // Moving platform support
    const mp = map.movingPlatform; if (p.vy >= 0 && oldY + p.h <= mp.y + 3 && p.y + p.h >= mp.y && p.x + p.w > mp.x && p.x < mp.x + mp.w) { p.y = mp.y - p.h; p.vy = 0; p.onGround = true; }
    const got = map.collectCoins(p); if (got) { game.coins += got; game.score += got * 10; game.high = Math.max(game.high, game.score); UI.setCoins(game.coins, map.totalCoins); UI.setHud(game.score, game.lives, game.level, game.high); GameSound.coin(); }
    // Hazards and enemies; invulnerability lock prevents repeated loss on one contact.
    for (const sp of map.spikes) if (Physics.overlap(p, sp)) damage();
    for (const e of map.enemies) {
      if (e.dead) continue;
      // Enemy vertical physics uses world coordinates and the same tile collision as the player.
      const prevBottom = e.y + e.h;
      e.vy = Math.min((e.vy || 0) + Physics.GRAVITY * dt, Physics.MAX_FALL);
      Physics.moveY(e, map, dt);
      // Also land on the moving platform (crossing its top while falling).
      const mp = map.movingPlatform;
      if (e.vy >= 0 && prevBottom <= mp.y + 3 && e.y + e.h >= mp.y && e.x + e.w > mp.x && e.x < mp.x + mp.w) { e.y = mp.y - e.h; e.vy = 0; e.onGround = true; }
      // Patrol only while supported: turn at patrol bounds, walls, or an unsupported edge.
      const dir = e.vx >= 0 ? 1 : -1, speed = Math.abs(e.vx) || 70, nextX = e.x + dir * speed * dt;
      const edgeX = dir > 0 ? nextX + e.w - 1 : nextX;
      const edgeCol = Math.floor(edgeX / map.TILE), footRow = Math.floor((e.y + e.h + 2) / map.TILE);
      const wallRow0 = Math.floor((e.y + 2) / map.TILE), wallRow1 = Math.floor((e.y + e.h - 2) / map.TILE);
      let wall = false; for (let r = wallRow0; r <= wallRow1; r++)if (map.isSolid(edgeCol, r)) { wall = true; break; }
      const hasSupport = map.isSolid(edgeCol, footRow) || (e.y + e.h <= mp.y + 2 && e.y + e.h + 2 >= mp.y && edgeX > mp.x && edgeX < mp.x + mp.w);
      if (nextX < e.lo || nextX > e.hi - e.w || wall || !hasSupport) { e.vx = -dir * speed; } else { e.x = nextX; }
      if (Physics.overlap(p, e)) { if (oldY + p.h <= e.y + 8 && p.vy > 0) { e.dead = true; p.vy = -390; GameSound.coin(); game.score += 150; game.high = Math.max(game.high, game.score); save(); UI.setHud(game.score, game.lives, game.level, game.high); } else damage(); }
    }
    if (p.y > map.height + 64) { damage(); if (game.state === 'playing') { p.reset(map.spawn.x, map.spawn.y); game.camX = 0; } }
    if (game.state !== 'playing') return;
    if (p.x + p.w > map.goalX && map.gate.open) levelComplete(); const target = p.x + p.w / 2 - VIEW.w * .4; game.camX = Math.max(0, Math.min(map.width - VIEW.w, game.camX + (target - game.camX) * .12));
  }
  function render() { if (!game.map) return; game.map.draw(ctx, game.camX, VIEW, game.time); game.player.draw(ctx, Math.round(game.camX)); }
  function loop(now) { requestAnimationFrame(loop); const frame = Math.min((now - game.last) / 1000, .1); game.last = now; if (game.state === 'playing') { game.acc += frame; while (game.acc >= STEP && game.state === 'playing') { update(STEP); game.acc -= STEP; game.time += STEP; } } if (game.state !== 'menu') render(); }
  addEventListener('keydown', e => { if (e.code === 'Escape' || e.code === 'KeyP') { if (game.state === 'playing') pause(); else if (game.state === 'paused') resume(); } });
  Input.init();
  document.querySelectorAll('.character-card').forEach(card => card.addEventListener('click', () => {
    document.querySelectorAll('.character-card').forEach(c => { c.classList.remove('selected'); c.setAttribute('aria-pressed', 'false'); });
    card.classList.add('selected'); card.setAttribute('aria-pressed', 'true');
    selectedCharacter = card.dataset.character;
  }));
  document.getElementById('btn-start-game').addEventListener('click', () => {
    game.score = 0; game.level = game.unlocked;
    try { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => { }); } catch (_) { }
    try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); } catch (_) { }
    start(game.level);
  });
  UI.init({ play: () => UI.show('characters'), menu });
  const touchStage = () => document.getElementById('stage').classList.toggle('mobile-controls', window.innerWidth <= 850 || window.matchMedia('(pointer: coarse)').matches); touchStage(); addEventListener('resize', touchStage); ctx.imageSmoothingEnabled = false; requestAnimationFrame(t => { game.last = t; loop(t); });
})();
