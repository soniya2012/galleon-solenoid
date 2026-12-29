"use strict";

const LEVELS = Object.freeze([
  { id: 1, name: "Harbor Ignition" },
  { id: 2, name: "Copper Reef" },
  { id: 3, name: "Magnetic Squall" },
  { id: 4, name: "Ironclad Strait" },
  { id: 5, name: "Solenoid Spire" }
]);

function getLevel(index) {
  return LEVELS[index] || LEVELS[0];
}
