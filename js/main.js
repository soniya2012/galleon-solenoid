"use strict";

window.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("gameCanvas");
  if (!canvas) {
    return;
  }

  const game = new Game(canvas);
  game.start();

  window.addEventListener("beforeunload", () => {
    game.stop();
  });
});
