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
    leverCount: 4,
    lockCount: 2,
    timeLimit: 50,
    waterRiseInterval: 8,
    waterWarningTime: 2.0,
    timingTolerance: 0.22,
    ballastSpeed: 145,
    hints: "Two lanes, 1 lock each. Pulse on the tighter beat!",
    locks: buildLocks([1, 0, 2, 0], [1.3, 1.3, 1.25, 1.25])
  },
  {
    id: 3,
    name: "Magnetic Squall",
    leverCount: 5,
    lockCount: 5,
    timeLimit: 55,
    waterRiseInterval: 9,
    waterWarningTime: 2.2,
    timingTolerance: 0.25,
    ballastSpeed: 155,
    hints: "5 levers! Alternate sides to stay ahead of the sliding ballast.",
    locks: buildLocks([1, 3, 5, 2, 4], [1.4, 1.35, 1.3, 1.35, 1.4])
  },
  {
    id: 4,
    name: "Ironclad Strait",
    leverCount: 6,
    lockCount: 3,
    pumpLeverIndex: 3,
    timeLimit: 50,
    waterRiseInterval: 9,
    waterWarningTime: 2.2,
    timingTolerance: 0.24,
    ballastSpeed: 185,
    hints: "Lever 4 is a one-use PUMP—pulse it to lower the water once!",
    locks: buildLocks([1, 0, 2, 0, 3, 0], [1.3, 1.3, 1.2, 1.2, 1.15, 1.15])
  },
  {
    id: 5,
    name: "Solenoid Spire",
    leverCount: 6,
    lockCount: 4,
    pumpLeverIndex: 3,
    timeLimit: 50,
    waterRiseInterval: 9,
    waterWarningTime: 2.2,
    timingTolerance: 0.22,
    ballastSpeed: 210,
    hints: "Split lanes! Alternate left/right on the fast beat. Lever 4 is a PUMP.",
    locks: buildLocks([1, 0, 3, 0, 2, 4], [1.15, 1.15, 1.1, 1.1, 1.05, 1.05])
  }
]);

function getLevel(index) {
  return LEVELS[index] || LEVELS[0];
}
