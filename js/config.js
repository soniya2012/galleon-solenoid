"use strict";

const CONFIG = Object.freeze({
  TITLE: "GALLEON SOLENOID",
  WIDTH: 960,
  HEIGHT: 600,
  MAX_LEVELS: 5,
  MAX_DT: 0.033,
  PULSE_DURATION: 0.24,
  PULSE_COOLDOWN: 0.3,
  TIMING_TOLERANCE: 0.3,
  WATER_RISE_INTERVAL: 10,
  WATER_WARNING_TIME: 2.5,
  WATER_RISE_STEP: 24,
  MAX_LIVES: 3,
  LEVEL_TIME_LIMIT: 60,
  COLORS: Object.freeze({
    skyTop: "#081421",
    skyBottom: "#0f2d47",
    waterTop: "#0c3552",
    waterBottom: "#071f33",
    title: "#f4d35e",
    titleGlow: "rgba(244, 211, 94, 0.35)",
    text: "#e6f2ff",
    muted: "#9ec2da",
    border: "#2b6f94",
    coilCyan: "#4be1ec",
    hull: "#5c3d28",
    hullLight: "#7c5539",
    sail: "#e8e1cf",
    overlay: "rgba(7, 17, 27, 0.62)",
    win: "#5ce1a3",
    lose: "#ff6b6b"
  }),
  STATES: Object.freeze({
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    WIN: "WIN",
    LOSE: "LOSE"
  })
});
