/* fighter.js — one fighter: movement, attacks, blocking, health, meter and
   procedural drawing. KARA (ember knight, tall and slim, fights with a
   flame sword) and BRAM (storm brawler, broad and heavy, fights with
   gauntlets) are built from the same class with different palettes and
   silhouettes. */
(function () {
  'use strict';

  var GRAVITY = 0.9;
  var WALK_SPEED = 3.4;
  var JUMP_VELOCITY = -14.5;
  var BODY_HALF_W = 26;
  var BODY_HEIGHT = 148;

  // Move table: frames at 60 fps. Jab is quick and short, heavy reaches
  // further but recovers slowly, special lunges and hits hardest.
  var MOVES = {
    jab:     { startup: 4,  active: 4, recovery: 10, range: 64,  damage: 6,  knockback: 3,  hitstop: 5, lunge: 1 },
    heavy:   { startup: 12, active: 5, recovery: 22, range: 94,  damage: 13, knockback: 9,  hitstop: 8, lunge: 3 },
    special: { startup: 16, active: 6, recovery: 30, range: 80,  damage: 18, knockback: 14, hitstop: 10, lunge: 9, meterCost: 50 }
  };

  var PALETTES = {
    kara: {
      skin: '#e8b88a', cloth: '#c23b22', clothDark: '#7e2413',
      accent: '#ffb03a', cape: '#e8562a', hair: '#3a1c10', trim: '#ffd98a'
    },
    bram: {
      skin: '#c99a72', cloth: '#2f5fb3', clothDark: '#1c3a72',
      accent: '#7fd4ff', cape: '#5a3fa0', hair: '#101018', trim: '#bfe6ff'
    }
  };

  function Fighter(spec) {
    this.id = spec.id;               // 'kara' or 'bram'
    this.name = spec.name;           // display name
    this.title = spec.title;         // epithet
    this.pal = PALETTES[spec.id];
    this.x = spec.x;
    this.y = spec.y;                 // feet position
    this.vx = 0;
    this.vy = 0;
    this.facing = spec.facing;       // 1 = right, -1 = left
    this.hp = 100;
    this.maxHp = 100;
    this.meter = 0;
    this.state = 'idle';             // idle|walk|jump|block|attack|hit|ko|win
    this.stateFrame = 0;
    this.move = null;                // active move key
    this.moveFrame = 0;
    this.hasHit = false;             // this swing already connected
    this.onGround = true;
    this.roundsWon = 0;
    this.cooldowns = { special: 0 };
    this.walkPhase = 0;
    this.hurtFlash = 0;
  }

  Fighter.prototype.bodyBox = function () {
    return {
      x: this.x - BODY_HALF_W, y: this.y - BODY_HEIGHT,
      w: BODY_HALF_W * 2, h: BODY_HEIGHT
    };
  };

  Fighter.prototype.canAct = function () {
    return this.state !== 'ko' && this.state !== 'hit' && this.state !== 'attack' && this.state !== 'win';
  };

  Fighter.prototype.startMove = function (key) {
    var def = MOVES[key];
    if (!def) return false;
    if (key === 'special') {
      if (this.meter < def.meterCost || this.cooldowns.special > 0) return false;
      this.meter -= def.meterCost;
      this.cooldowns.special = 240;
    }
    this.move = key;
    this.moveFrame = 0;
    this.state = 'attack';
    this.stateFrame = 0;
    this.hasHit = false;
    this.vx = this.facing * def.lunge;
    window.Sfx.swing();
    return true;
  };

  Fighter.prototype.takeHit = function (def, attacker) {
    if (this.state === 'ko') return false;
    var blocked = this.state === 'block' && this.onGround && this.facing !== attacker.facing;
    if (blocked) {
      this.hp -= 1; // chip damage through a block
      this.meter = Math.min(100, this.meter + 4);
      this.vx = attacker.facing * 1.5;
      window.Sfx.block();
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - def.damage);
    this.meter = Math.min(100, this.meter + 6);
    this.vx = attacker.facing * def.knockback;
    this.vy = def.knockback > 10 ? -3 : 0;
    this.onGround = this.vy === 0;
    this.state = 'hit';
    this.stateFrame = 0;
    this.hurtFlash = 6;
    this.move = null;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateFrame = 0;
    }
    return 'hit';
  };

  Fighter.prototype.update = function (input, opponent) {
    this.stateFrame++;
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.cooldowns.special > 0) this.cooldowns.special--;
    if (this.state === 'ko' || this.state === 'win') {
      this.vx *= 0.8;
      this.applyPhysics();
      return;
    }

    if (this.state === 'attack') {
      this.moveFrame++;
      var def = MOVES[this.move];
      var total = def.startup + def.active + def.recovery;
      if (this.moveFrame >= total) {
        this.move = null;
        this.state = this.onGround ? 'idle' : 'jump';
        this.stateFrame = 0;
        this.vx = 0;
      }
      this.applyPhysics();
      return;
    }

    if (this.state === 'hit') {
      if (this.stateFrame >= 14) {
        this.state = this.onGround ? 'idle' : 'jump';
        this.stateFrame = 0;
      }
      this.applyPhysics();
      return;
    }

    // Face the opponent when idle on the ground.
    if (this.onGround) this.facing = opponent.x >= this.x ? 1 : -1;

    if (input.block && this.onGround) {
      this.state = 'block';
      this.vx = 0;
    } else if (input.jump && this.onGround) {
      this.vy = JUMP_VELOCITY;
      this.onGround = false;
      this.state = 'jump';
      this.stateFrame = 0;
      window.Sfx.jump();
    } else if (input.left || input.right) {
      var dir = input.left ? -1 : 1;
      if (input.left && input.right) dir = 0;
      this.vx = dir * WALK_SPEED;
      this.state = dir !== 0 ? 'walk' : 'idle';
      if (dir !== 0) this.walkPhase += 0.35;
    } else {
      this.vx = 0;
      this.state = this.onGround ? 'idle' : 'jump';
    }

    // Attacks are edge-triggered by the caller through input presses.
    if (input.jab) this.startMove('jab');
    else if (input.heavy) this.startMove('heavy');
    else if (input.special) this.startMove('special');

    this.applyPhysics();
  };

  Fighter.prototype.applyPhysics = function () {
    this.x += this.vx;
    this.y += this.vy;
    if (!this.onGround) {
      this.vy += GRAVITY;
      if (this.y >= window.Stage.FLOOR_Y) {
        this.y = window.Stage.FLOOR_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateFrame = 0;
          window.Sfx.land();
        }
      }
    }
    // Keep fighters inside the arena and apart.
    if (this.x < 60) this.x = 60;
    if (this.x > 900) this.x = 900;
    if (this.vx !== 0 && this.state !== 'attack') this.vx *= 0.7;
  };

  // The active hitbox of the current swing, or null when not striking.
  Fighter.prototype.attackBox = function () {
    if (this.state !== 'attack' || !this.move) return null;
    var def = MOVES[this.move];
    if (this.moveFrame < def.startup || this.moveFrame >= def.startup + def.active) return null;
    var reach = def.range;
    var x0 = this.facing === 1 ? this.x + 10 : this.x - 10 - reach;
    return { x: x0, y: this.y - 118, w: reach, h: 62 };
  };

  Fighter.prototype.resetForRound = function (x, facing) {
    this.x = x;
    this.y = window.Stage.FLOOR_Y;
    this.vx = 0; this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    this.meter = 0;
    this.state = 'idle';
    this.stateFrame = 0;
    this.move = null;
    this.hasHit = false;
    this.onGround = true;
    this.cooldowns.special = 0;
    this.hurtFlash = 0;
  };

  // ---- drawing ---------------------------------------------------------
  Fighter.prototype.draw = function (ctx, t) {
    var p = this.pal;
    var dir = this.facing;
    var bob = this.state === 'idle' ? Math.sin(t * 3 + (this.id === 'kara' ? 0 : 2)) * 2 : 0;
    var crouch = this.state === 'block' ? 10 : 0;
    var lean = 0;
    if (this.state === 'walk') lean = Math.sin(this.walkPhase) * 4;
    if (this.state === 'hit') lean = -dir * 10;
    if (this.state === 'ko') lean = 0;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(dir, 1);

    if (this.state === 'ko') {
      this.drawDown(ctx, p);
      ctx.restore();
      return;
    }

    var hipY = -72 - crouch + bob;
    var shoulderY = hipY - 52;

    // Cape (behind the body).
    ctx.fillStyle = p.cape;
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY + 6);
    ctx.quadraticCurveTo(-34 + Math.sin(t * 2) * 4, shoulderY + 40, -26, hipY + 58);
    ctx.lineTo(2, hipY + 52);
    ctx.closePath();
    ctx.fill();

    // Legs.
    ctx.strokeStyle = p.clothDark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    var step = this.state === 'walk' ? Math.sin(this.walkPhase) * 14 : 0;
    ctx.beginPath();
    ctx.moveTo(-4, hipY);
    ctx.lineTo(-12 + step, 0);
    ctx.moveTo(6, hipY);
    ctx.lineTo(16 - step, 0);
    ctx.stroke();

    // Torso: KARA slim with a belt, BRAM broad with shoulder plates.
    ctx.fillStyle = p.cloth;
    var torsoW = this.id === 'kara' ? 30 : 44;
    ctx.beginPath();
    ctx.moveTo(-torsoW / 2, hipY + 4);
    ctx.lineTo(-torsoW / 2 - 2, shoulderY + 8);
    ctx.lineTo(torsoW / 2 + 2, shoulderY + 8);
    ctx.lineTo(torsoW / 2, hipY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(-torsoW / 2, hipY - 2, torsoW, 5);
    if (this.id === 'bram') {
      ctx.fillStyle = p.clothDark;
      ctx.beginPath();
      ctx.arc(-torsoW / 2 - 2, shoulderY + 12, 11, 0, Math.PI * 2);
      ctx.arc(torsoW / 2 + 2, shoulderY + 12, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head.
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(4, shoulderY - 16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.hair;
    ctx.beginPath();
    ctx.arc(2, shoulderY - 21, 15, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fill();
    if (this.id === 'kara') {
      // Ember crest on the helmet.
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(-8, shoulderY - 30);
      ctx.lineTo(4, shoulderY - 42);
      ctx.lineTo(14, shoulderY - 28);
      ctx.closePath();
      ctx.fill();
    } else {
      // Storm mohawk.
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(-8, shoulderY - 28);
      ctx.lineTo(0, shoulderY - 44);
      ctx.lineTo(6, shoulderY - 28);
      ctx.lineTo(12, shoulderY - 40);
      ctx.lineTo(16, shoulderY - 26);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#101018';
    ctx.fillRect(12, shoulderY - 19, 4, 3);

    this.drawArms(ctx, p, shoulderY, hipY, lean);

    // Hurt flash: a brief pale shimmer over the body, not a solid card.
    if (this.hurtFlash > 0) {
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath();
      ctx.roundRect(-26, shoulderY - 32, 52, 108, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  Fighter.prototype.drawArms = function (ctx, p, shoulderY, hipY, lean) {
    var def = this.move ? MOVES[this.move] : null;
    var attacking = this.state === 'attack' && def;
    var phase = attacking ? this.moveFrame : 0;
    var reach = 0;
    var armY = shoulderY + 14;
    if (attacking) {
      if (phase < def.startup) reach = (phase / def.startup) * 14; // wind-up
      else if (phase < def.startup + def.active) reach = def.range * 0.72; // extended
      else reach = def.range * 0.3; // recovering
    }
    if (this.state === 'block') reach = -8;

    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    // Rear arm.
    ctx.beginPath();
    ctx.moveTo(-6, shoulderY + 10);
    ctx.lineTo(-16, armY + 16);
    ctx.stroke();
    // Lead arm extended toward the opponent.
    ctx.beginPath();
    ctx.moveTo(8, shoulderY + 10);
    ctx.lineTo(14 + reach, armY + lean * 0.4);
    ctx.stroke();

    if (this.id === 'kara') {
      // Flame sword in the lead hand, angled by phase.
      var hx = 14 + reach, hy = armY + lean * 0.4;
      var ang = attacking ? -0.5 : -1.1;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(ang);
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(-2, -4, 6, 14); // hilt
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.moveTo(-4, -4); ctx.lineTo(4, -4); ctx.lineTo(2, -52); ctx.lineTo(0, -60); ctx.lineTo(-2, -52);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (this.move === 'special' && attacking) {
        ctx.fillStyle = 'rgba(255, 120, 40, 0.8)';
        ctx.beginPath();
        ctx.arc(hx + 10, hy - 8, 12 + Math.sin(phase * 2) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Storm gauntlets on both fists.
      ctx.fillStyle = p.clothDark;
      ctx.beginPath();
      ctx.arc(14 + reach, armY + lean * 0.4, 13, 0, Math.PI * 2);
      ctx.arc(-16, armY + 16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(14 + reach, armY + lean * 0.4, 6, 0, Math.PI * 2);
      ctx.fill();
      if (this.move === 'special' && attacking) {
        ctx.strokeStyle = 'rgba(127, 212, 255, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(14 + reach - 6, armY - 14);
        ctx.lineTo(14 + reach + 2, armY + 2);
        ctx.lineTo(14 + reach - 4, armY + 2);
        ctx.lineTo(14 + reach + 6, armY + 18);
        ctx.stroke();
      }
    }
  };

  Fighter.prototype.drawDown = function (ctx, p) {
    // Lying flat, defeated.
    ctx.fillStyle = p.cape;
    ctx.beginPath();
    ctx.ellipse(-30, -8, 42, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.cloth;
    ctx.fillRect(-58, -22, 96, 24);
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(48, -14, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.skin;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-52, -14); ctx.lineTo(-72, -30);
    ctx.moveTo(-52, -6); ctx.lineTo(-70, 4);
    ctx.stroke();
    // Dizzy stars.
    ctx.fillStyle = '#ffd98a';
    for (var i = 0; i < 3; i++) {
      var sx = 58 + Math.cos(i * 2.1) * 14;
      var sy = -34 + Math.sin(i * 2.1) * 8;
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  window.Fighter = Fighter;
  window.MOVES = MOVES;
})();
