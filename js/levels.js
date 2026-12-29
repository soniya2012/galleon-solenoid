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
    locks: buildLocks([1, 2, 3, 4, 5, 6], [1.6, 1.6, 1.5, 1.5, 1.4, 1.4])
  },
  {
    id: 2,
    name: "Copper Reef",
    locks: buildLocks([2, 1, 4, 3, 6, 5], [1.5, 1.4, 1.5, 1.3, 1.4, 1.3])
  },
  {
    id: 3,
    name: "Magnetic Squall",
    locks: buildLocks([3, 1, 5, 2, 6, 4], [1.4, 1.3, 1.3, 1.2, 1.3, 1.2])
  },
  {
    id: 4,
    name: "Ironclad Strait",
    locks: buildLocks([6, 4, 2, 1, 3, 5], [1.3, 1.2, 1.2, 1.1, 1.2, 1.1])
  },
  {
    id: 5,
    name: "Solenoid Spire",
    locks: buildLocks([4, 6, 1, 5, 2, 3], [1.2, 1.1, 1.0, 1.1, 1.0, 0.95])
  }
]);

function getLevel(index) {
  return LEVELS[index] || LEVELS[0];
}
