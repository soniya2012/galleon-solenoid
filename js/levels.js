"use strict";

function buildLocks(orderList, intervals) {
  return orderList.map((order, index) => ({
    order,
    interval: intervals[index],
    phase: index * 0.2
  }));
}

const LEVELS = Object.freeze([
  {
    id: 1,
    name: "Harbor Ignition",
    leverCount: 3,
    lockCount: 1,
    timeLimit: 60,
    waterRiseInterval: 10,
    waterWarningTime: 2.5,
    ballastSpeed: 0,
    hints: "Press 1 (or click lever 1) when the beat turns cyan.",
    locks: buildLocks([1, 0, 0], [1.6, 1.6, 1.6])
  },
  {
    id: 2,
    name: "Copper Reef",
    leverCount: 6,
    lockCount: 6,
    timeLimit: 60,
    waterRiseInterval: 10,
    waterWarningTime: 2.5,
    ballastSpeed: 135,
    hints: "Follow the SEQUENCE order. Avoid the moving ballast!",
    locks: buildLocks([2, 1, 4, 3, 6, 5], [1.5, 1.4, 1.5, 1.3, 1.4, 1.3])
  },
  {
    id: 3,
    name: "Magnetic Squall",
    leverCount: 6,
    lockCount: 6,
    timeLimit: 55,
    waterRiseInterval: 10,
    waterWarningTime: 2.5,
    ballastSpeed: 165,
    hints: "Watch the faster rhythm bars before pulsing.",
    locks: buildLocks([3, 1, 5, 2, 6, 4], [1.4, 1.3, 1.3, 1.2, 1.3, 1.2])
  },
  {
    id: 4,
    name: "Ironclad Strait",
    leverCount: 6,
    lockCount: 6,
    timeLimit: 50,
    waterRiseInterval: 10,
    waterWarningTime: 2.5,
    ballastSpeed: 195,
    hints: "Flooded lower levers cost you the run—stay sharp!",
    locks: buildLocks([6, 4, 2, 1, 3, 5], [1.3, 1.2, 1.2, 1.1, 1.2, 1.1])
  },
  {
    id: 5,
    name: "Solenoid Spire",
    leverCount: 6,
    lockCount: 6,
    timeLimit: 45,
    waterRiseInterval: 10,
    waterWarningTime: 2.5,
    ballastSpeed: 225,
    hints: "Final spire: master order, rhythm, and ballast timing.",
    locks: buildLocks([4, 6, 1, 5, 2, 3], [1.2, 1.1, 1.0, 1.1, 1.0, 0.95])
  }
]);

function getLevel(index) {
  return LEVELS[index] || LEVELS[0];
}
