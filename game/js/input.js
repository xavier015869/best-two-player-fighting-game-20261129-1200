/* input.js — keyboard state for both players plus mouse clicks on the canvas.
   Key maps are fixed so the two players never share a key. */
(function () {
  'use strict';

  var keysDown = {};
  var keysPressed = {}; // edge-triggered: consumed once by the game loop

  var PLAYER_KEYS = {
    p1: {
      left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
      jab: 'KeyF', heavy: 'KeyG', special: 'KeyH'
    },
    p2: {
      left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
      jab: 'KeyK', heavy: 'KeyL', special: 'Semicolon'
    }
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    keysDown[e.code] = true;
    keysPressed[e.code] = true;
    if (e.code === 'Enter' || e.code === 'Space' || e.code.indexOf('Arrow') === 0) {
      e.preventDefault();
    }
  }

  function onKeyUp(e) {
    keysDown[e.code] = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', function () {
    keysDown = {};
    keysPressed = {};
  });

  // Mouse clicks on the canvas, reported in canvas coordinates (960x540).
  var clickQueue = [];
  function onCanvasClick(e) {
    var canvas = document.getElementById('game');
    var rect = canvas.getBoundingClientRect();
    clickQueue.push({
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height)
    });
  }

  // The canvas exists by the time this script runs (scripts sit after it).
  document.getElementById('game').addEventListener('click', onCanvasClick);

  // Public API used by game.js.
  window.Input = {
    held: function (player, action) {
      return !!keysDown[PLAYER_KEYS[player][action]];
    },
    pressed: function (player, action) {
      var code = PLAYER_KEYS[player][action];
      if (keysPressed[code]) { keysPressed[code] = false; return true; }
      return false;
    },
    pressedCode: function (code) {
      if (keysPressed[code]) { keysPressed[code] = false; return true; }
      return false;
    },
    anyKeyPressed: function () {
      for (var code in keysPressed) {
        if (keysPressed[code]) { keysPressed[code] = false; return true; }
      }
      return false;
    },
    endFrame: function () { keysPressed = {}; },
    takeClicks: function () {
      var out = clickQueue;
      clickQueue = [];
      return out;
    }
  };
})();
