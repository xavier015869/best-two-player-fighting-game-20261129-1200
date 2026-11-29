/* game.js — the match loop: rounds, timer, hit detection, hitstop, particles,
   HUD, title screen and KO screen. Exposes a small debug hook so the
   playtest can read the match state. */
(function () {
  'use strict';

  var W = 960, H = 540;
  var ROUND_TIME = 60;          // seconds per round
  var ROUNDS_TO_WIN = 2;        // best of 3
  var START_BUTTON = { x: 380, y: 348, w: 200, h: 56 };

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');

  var p1 = new window.Fighter({
    id: 'kara', name: 'KARA', title: 'Ember Knight',
    x: 320, y: window.Stage.FLOOR_Y, facing: 1
  });
  var p2 = new window.Fighter({
    id: 'bram', name: 'BRAM', title: 'Storm Brawler',
    x: 640, y: window.Stage.FLOOR_Y, facing: -1
  });

  var scene = 'title';          // title | intro | fight | roundEnd | matchEnd
  var sceneFrame = 0;
  var roundNumber = 1;
  var roundTimer = ROUND_TIME * 60;
  var hitstop = 0;
  var shake = 0;
  var particles = [];
  var sparks = [];
  var roundWinner = null;
  var matchWinner = null;
  var banner = '';              // big centre text, e.g. ROUND 1 / FIGHT!
  var bannerFrame = 0;
  var time = 0;

  function showBanner(text, frames) {
    banner = text;
    bannerFrame = frames;
  }

  function startMatch() {
    p1.roundsWon = 0;
    p2.roundsWon = 0;
    matchWinner = null;
    roundNumber = 1;
    startRound();
  }

  function startRound() {
    p1.resetForRound(320, 1);
    p2.resetForRound(640, -1);
    roundTimer = ROUND_TIME * 60;
    particles = [];
    sparks = [];
    roundWinner = null;
    scene = 'intro';
    sceneFrame = 0;
    showBanner('ROUND ' + roundNumber, 80);
    window.Sfx.roundBell();
  }

  function endRound(winner, reason) {
    roundWinner = winner;
    if (winner) winner.roundsWon++;
    if (winner) winner.state = 'win';
    var loser = winner === p1 ? p2 : p1;
    if (loser.hp <= 0) loser.state = 'ko';
    scene = 'roundEnd';
    sceneFrame = 0;
    showBanner(reason === 'timeout' ? 'TIME UP' : 'K.O.!', 90);
    window.Sfx.ko();
    if (winner && winner.roundsWon >= ROUNDS_TO_WIN) {
      matchWinner = winner;
    }
  }

  function spawnSparks(x, y, color, count, power) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = (2 + Math.random() * 5) * power;
      sparks.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        life: 14 + Math.random() * 10, maxLife: 24,
        color: color, size: 2 + Math.random() * 3
      });
    }
  }

  function spawnRing(x, y, color) {
    particles.push({ kind: 'ring', x: x, y: y, r: 8, life: 16, color: color });
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function resolveHits() {
    var pairs = [[p1, p2], [p2, p1]];
    for (var i = 0; i < pairs.length; i++) {
      var attacker = pairs[i][0];
      var defender = pairs[i][1];
      if (attacker.hasHit) continue;
      var box = attacker.attackBox();
      if (!box) continue;
      if (!boxesOverlap(box, defender.bodyBox())) continue;
      attacker.hasHit = true;
      var def = window.MOVES[attacker.move];
      var result = defender.takeHit(def, attacker);
      attacker.meter = Math.min(100, attacker.meter + 8);
      var hx = defender.x - defender.facing * 10;
      var hy = defender.y - 100;
      if (result === 'blocked') {
        spawnSparks(hx, hy, '#9fd8ff', 8, 0.7);
        hitstop = 3;
      } else {
        var color = attacker.id === 'kara' ? '#ffb03a' : '#7fd4ff';
        spawnSparks(hx, hy, color, 16, 1);
        spawnSparks(hx, hy, '#ffffff', 6, 0.7);
        if (def.damage >= 13) spawnRing(hx, hy, color);
        hitstop = def.hitstop;
        shake = def.damage >= 13 ? 7 : 4;
        if (attacker.move === 'jab') window.Sfx.jabHit();
        else if (attacker.move === 'heavy') window.Sfx.heavyHit();
        else window.Sfx.specialHit();
      }
    }
  }

  function readInput(player) {
    var I = window.Input;
    return {
      left: I.held(player, 'left'),
      right: I.held(player, 'right'),
      jump: I.pressed(player, 'jump'),
      block: I.held(player, 'block'),
      jab: I.pressed(player, 'jab'),
      heavy: I.pressed(player, 'heavy'),
      special: I.pressed(player, 'special')
    };
  }

  function updateFight() {
    if (hitstop > 0) { hitstop--; return; }
    if (roundTimer > 0) roundTimer--;
    var in1 = readInput('p1');
    var in2 = readInput('p2');
    p1.update(in1, p2);
    p2.update(in2, p1);
    // Keep the fighters from walking through each other.
    var minGap = 52;
    if (Math.abs(p1.x - p2.x) < minGap && Math.abs(p1.y - p2.y) < 120) {
      var mid = (p1.x + p2.x) / 2;
      var dir = p1.x < p2.x ? -1 : 1;
      p1.x = mid + dir * minGap / 2;
      p2.x = mid - dir * minGap / 2;
    }
    resolveHits();
    if (p1.hp <= 0 && p2.hp <= 0) {
      endRound(p1.hp === p2.hp ? null : (p1.hp > p2.hp ? p1 : p2), 'ko');
    } else if (p1.hp <= 0) {
      endRound(p2, 'ko');
    } else if (p2.hp <= 0) {
      endRound(p1, 'ko');
    } else if (roundTimer <= 0) {
      var winner = p1.hp === p2.hp ? null : (p1.hp > p2.hp ? p1 : p2);
      endRound(winner, 'timeout');
    }
  }

  function updateParticles() {
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.x += s.vx; s.y += s.vy;
      s.vy += 0.25;
      s.life--;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    for (var j = particles.length - 1; j >= 0; j--) {
      var pt = particles[j];
      pt.r += 4;
      pt.life--;
      if (pt.life <= 0) particles.splice(j, 1);
    }
    if (shake > 0) shake *= 0.85;
    if (shake < 0.4) shake = 0;
  }

  function update() {
    time += 1 / 60;
    sceneFrame++;
    if (bannerFrame > 0) bannerFrame--;

    if (scene === 'title') {
      var clicks = window.Input.takeClicks();
      for (var i = 0; i < clicks.length; i++) {
        var cl = clicks[i];
        if (cl.x >= START_BUTTON.x && cl.x <= START_BUTTON.x + START_BUTTON.w &&
            cl.y >= START_BUTTON.y && cl.y <= START_BUTTON.y + START_BUTTON.h) {
          window.Sfx.unlock();
          window.Sfx.select();
          startMatch();
          break;
        }
      }
      if (window.Input.pressedCode('Enter')) {
        window.Sfx.unlock();
        window.Sfx.select();
        startMatch();
      }
      p1.update({ left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false }, p2);
      p2.update({ left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false }, p1);
    } else if (scene === 'intro') {
      if (sceneFrame === 80) {
        scene = 'fight';
        sceneFrame = 0;
        showBanner('FIGHT!', 45);
      }
    } else if (scene === 'fight') {
      updateFight();
    } else if (scene === 'roundEnd') {
      p1.update({ left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false }, p2);
      p2.update({ left: false, right: false, jump: false, block: false, jab: false, heavy: false, special: false }, p1);
      if (sceneFrame > 110) {
        if (matchWinner) {
          scene = 'matchEnd';
          sceneFrame = 0;
        } else {
          roundNumber++;
          startRound();
        }
      }
    } else if (scene === 'matchEnd') {
      if (window.Input.pressedCode('Enter') || window.Input.takeClicks().length > 0) {
        startMatch();
      }
    }
    updateParticles();
    window.Input.endFrame();
  }

  // ---- HUD and screens ---------------------------------------------------
  function drawHealthBar(x, y, w, fighter, alignRight) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 3, y - 3, w + 6, 26);
    ctx.fillStyle = '#3a1020';
    ctx.fillRect(x, y, w, 20);
    var hpW = Math.max(0, w * fighter.hp / fighter.maxHp);
    var g = ctx.createLinearGradient(x, y, x + w, y);
    if (alignRight) {
      g.addColorStop(0, '#ff5a3c');
      g.addColorStop(1, '#ffd23c');
      ctx.fillStyle = g;
      ctx.fillRect(x + w - hpW, y, hpW, 20);
    } else {
      g.addColorStop(0, '#ffd23c');
      g.addColorStop(1, '#ff5a3c');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, hpW, 20);
    }
    // Meter bar under the health bar.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 3, y + 25, w + 6, 9);
    ctx.fillStyle = '#14263a';
    ctx.fillRect(x, y + 28, w, 4);
    ctx.fillStyle = fighter.id === 'kara' ? '#ff9a2a' : '#5ab8ff';
    ctx.fillRect(x, y + 28, w * fighter.meter / 100, 4);
    // Round pips.
    for (var i = 0; i < ROUNDS_TO_WIN; i++) {
      ctx.beginPath();
      ctx.arc(x + (alignRight ? w - 12 - i * 22 : 12 + i * 22), y + 46, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < fighter.roundsWon ? '#ffd23c' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Name.
    ctx.font = 'bold 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillText(fighter.name + ' — ' + fighter.title, alignRight ? x + w : x, y - 10);
    ctx.textAlign = 'left';
  }

  function drawHud() {
    drawHealthBar(30, 26, 380, p1, false);
    drawHealthBar(550, 26, 380, p2, true);
    // Timer.
    var secs = Math.max(0, Math.ceil(roundTimer / 60));
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(480, 40, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(secs), 480, 50);
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.textAlign = 'center';
    ctx.fillText('ROUND ' + roundNumber + '  ·  FIRST TO ' + ROUNDS_TO_WIN, 480, 84);
    ctx.textAlign = 'left';
  }

  function drawShadow(f) {
    if (f.state === 'ko') return;
    var h = Math.max(0.3, 1 - (window.Stage.FLOOR_Y - f.y) / 320);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.35 * h).toFixed(2) + ')';
    ctx.beginPath();
    ctx.ellipse(f.x, window.Stage.FLOOR_Y + 6, 34 * h + 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBanner() {
    if (bannerFrame <= 0) return;
    var alpha = Math.min(1, bannerFrame / 20);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1c0a10';
    ctx.strokeText(banner, 480, 250);
    ctx.fillStyle = banner === 'K.O.!' ? '#ff3b30' : '#ffd23c';
    ctx.fillText(banner, 480, 250);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(10,6,18,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1c0a10';
    ctx.strokeText('EMBER CLASH', 480, 180);
    var g = ctx.createLinearGradient(240, 120, 720, 180);
    g.addColorStop(0, '#ffb03a');
    g.addColorStop(0.5, '#ff5a3c');
    g.addColorStop(1, '#7fd4ff');
    ctx.fillStyle = g;
    ctx.fillText('EMBER CLASH', 480, 180);
    ctx.font = 'bold 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#f0e6d0';
    ctx.fillText('KARA the Ember Knight  vs  BRAM the Storm Brawler', 480, 224);
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#c8b8a8';
    ctx.fillText('Two fighters. One arena. First to win 2 rounds takes the match.', 480, 258);
    // Start button.
    var pulse = 0.85 + Math.sin(time * 4) * 0.15;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 3;
    ctx.strokeRect(START_BUTTON.x, START_BUTTON.y, START_BUTTON.w, START_BUTTON.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('START FIGHT', 480, START_BUTTON.y + 37);
    ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#b8a898';
    ctx.fillText('Press Enter or click START  ·  P1: A/D W S F G H   ·   P2: Arrows K L ;', 480, 440);
    ctx.fillText('Jab is fast and short · Heavy reaches further, recovers slowly', 480, 466);
    ctx.fillText('Special (H / ;) needs a full meter bar · Block with S / Down', 480, 490);
    ctx.textAlign = 'left';
  }

  function drawMatchEnd() {
    ctx.fillStyle = 'rgba(10,6,18,0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = matchWinner.id === 'kara' ? '#ffb03a' : '#7fd4ff';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1c0a10';
    ctx.strokeText(matchWinner.name + ' WINS!', 480, 220);
    ctx.fillText(matchWinner.name + ' WINS!', 480, 220);
    ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#f0e6d0';
    ctx.fillText(matchWinner.title + ' takes the match ' + p1.roundsWon + ' – ' + p2.roundsWon, 480, 268);
    ctx.font = '17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#c8b8a8';
    ctx.fillText('Press Enter or click anywhere for a rematch', 480, 320);
    ctx.textAlign = 'left';
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    window.Stage.draw(ctx, time);
    drawShadow(p1);
    drawShadow(p2);
    // Draw the fighter further back first.
    if (p1.y <= p2.y) { p1.draw(ctx, time); p2.draw(ctx, time); }
    else { p2.draw(ctx, time); p1.draw(ctx, time); }
    // Hit sparks and rings.
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (var j = 0; j < particles.length; j++) {
      var pt = particles[j];
      ctx.globalAlpha = Math.max(0, pt.life / 16);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (scene !== 'title') drawHud();
    drawBanner();
    if (scene === 'title') drawTitle();
    if (scene === 'roundEnd' && roundWinner) {
      ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(roundWinner.name + ' takes round ' + roundNumber, 480, 300);
      ctx.textAlign = 'left';
    }
    if (scene === 'matchEnd') drawMatchEnd();
  }

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }

  // Debug hook for the playtest: read-only snapshot of the match state.
  window.EmberClash = {
    state: function () {
      return {
        scene: scene,
        round: roundNumber,
        timerSeconds: Math.ceil(roundTimer / 60),
        p1hp: p1.hp, p2hp: p2.hp,
        p1rounds: p1.roundsWon, p2rounds: p2.roundsWon,
        winner: matchWinner ? matchWinner.name : null,
        roundWinner: roundWinner ? roundWinner.name : null
      };
    }
  };

  requestAnimationFrame(loop);
})();
