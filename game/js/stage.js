/* stage.js — draws the arena backdrop: a dusk sky, distant peaks, torch-lit
   stone hall and floor. Pure canvas shapes, kept dark and flat so the
   fighters always read against it. */
(function () {
  'use strict';

  var W = 960, H = 540, FLOOR_Y = 452;

  function drawSky(ctx, t) {
    var g = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    g.addColorStop(0, '#2a1740');
    g.addColorStop(0.55, '#7a2f3d');
    g.addColorStop(1, '#e07b39');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR_Y);
    // Low sun.
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(480, 330, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 138, 0.25)';
    ctx.beginPath();
    ctx.arc(480, 330, 74, 0, Math.PI * 2);
    ctx.fill();
    // Drifting embers.
    ctx.fillStyle = 'rgba(255, 190, 90, 0.7)';
    for (var i = 0; i < 14; i++) {
      var x = (i * 137 + t * (12 + i * 2)) % W;
      var y = 60 + ((i * 89) % 300) - ((t * 9 + i * 31) % 120);
      ctx.fillRect(x, y, 3, 3);
    }
  }

  function drawPeaks(ctx) {
    ctx.fillStyle = '#3a2140';
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(0, 330); ctx.lineTo(120, 240); ctx.lineTo(230, 330);
    ctx.lineTo(330, 260); ctx.lineTo(430, 340); ctx.lineTo(540, 250);
    ctx.lineTo(650, 335); ctx.lineTo(760, 265); ctx.lineTo(870, 335);
    ctx.lineTo(960, 280); ctx.lineTo(960, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
    // Snow caps on the two tallest peaks.
    ctx.fillStyle = '#d8c8e8';
    ctx.beginPath();
    ctx.moveTo(96, 258); ctx.lineTo(120, 240); ctx.lineTo(144, 258);
    ctx.lineTo(132, 252); ctx.lineTo(120, 262); ctx.lineTo(108, 252);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(516, 268); ctx.lineTo(540, 250); ctx.lineTo(564, 268);
    ctx.lineTo(552, 262); ctx.lineTo(540, 272); ctx.lineTo(528, 262);
    ctx.closePath();
    ctx.fill();
  }

  function drawHall(ctx, t) {
    // Stone pillars at the edges.
    ctx.fillStyle = '#241a30';
    ctx.fillRect(28, 120, 46, FLOOR_Y - 120);
    ctx.fillRect(886, 120, 46, FLOOR_Y - 120);
    ctx.fillStyle = '#3a2c4a';
    ctx.fillRect(22, 108, 58, 16);
    ctx.fillRect(880, 108, 58, 16);
    // Hanging banners.
    ctx.fillStyle = '#a33327';
    ctx.fillRect(96, 96, 34, 150);
    ctx.fillStyle = '#2f6db3';
    ctx.fillRect(830, 96, 34, 150);
    ctx.fillStyle = '#f0c060';
    ctx.beginPath();
    ctx.moveTo(96, 246); ctx.lineTo(113, 228); ctx.lineTo(130, 246);
    ctx.moveTo(830, 246); ctx.lineTo(847, 228); ctx.lineTo(864, 246);
    ctx.fill();
    // Torches with flickering flames.
    drawTorch(ctx, 76, 210, t);
    drawTorch(ctx, 884, 210, t);
  }

  function drawTorch(ctx, x, y, t) {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x - 4, y, 8, 34);
    var flick = Math.sin(t * 9 + x) * 3;
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(x - 9, y);
    ctx.quadraticCurveTo(x + flick, y - 26, x, y - 34);
    ctx.quadraticCurveTo(x - flick, y - 26, x + 9, y);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.quadraticCurveTo(x, y - 16, x, y - 20);
    ctx.quadraticCurveTo(x, y - 16, x + 4, y);
    ctx.fill();
  }

  function drawFloor(ctx) {
    var g = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
    g.addColorStop(0, '#4a3a52');
    g.addColorStop(1, '#241a30');
    ctx.fillStyle = g;
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = '#5d4a68';
    ctx.fillRect(0, FLOOR_Y, W, 4);
    // Flagstones.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (var i = 0; i < 8; i++) {
      var x = i * 120 + 40;
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y + 6);
      ctx.lineTo(x - 18, H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y + 46);
    ctx.lineTo(W, FLOOR_Y + 46);
    ctx.stroke();
    // Soft contact shadows are drawn by game.js under each fighter.
  }

  window.Stage = {
    FLOOR_Y: FLOOR_Y,
    draw: function (ctx, t) {
      drawSky(ctx, t);
      drawPeaks(ctx);
      drawHall(ctx, t);
      drawFloor(ctx);
    }
  };
})();
