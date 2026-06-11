import assert from "node:assert/strict";
import { recommendation } from "../public/blackjack.js";

const card = (rank, suit = "♠") => ({ rank, suit, value: rank === "A" ? 11 : Number(rank) || 10 });

const cases = [
  {
    name: "splits eights against dealer ten",
    hand: [card("8"), card("8", "♥")],
    dealerUp: card("10"),
    canDouble: true,
    canSplit: true,
    trueCount: -1,
    action: "Split"
  },
  {
    name: "keeps tens together",
    hand: [card("K"), card("Q", "♥")],
    dealerUp: card("6"),
    canDouble: true,
    canSplit: true,
    trueCount: 0,
    action: "Stand"
  },
  {
    name: "hits soft eighteen against dealer nine",
    hand: [card("A"), card("7", "♥")],
    dealerUp: card("9"),
    canDouble: true,
    canSplit: false,
    trueCount: 0,
    action: "Hit"
  },
  {
    name: "doubles eleven against dealer ace",
    hand: [card("5"), card("6", "♥")],
    dealerUp: card("A"),
    canDouble: true,
    canSplit: false,
    trueCount: 0,
    action: "Double"
  },
  {
    name: "stands twelve against dealer six",
    hand: [card("10"), card("2", "♥")],
    dealerUp: card("6"),
    canDouble: true,
    canSplit: false,
    trueCount: 0,
    action: "Stand"
  },
  {
    name: "uses count index for hard sixteen against dealer ten",
    hand: [card("10"), card("6", "♥")],
    dealerUp: card("10"),
    canDouble: true,
    canSplit: false,
    trueCount: 1,
    action: "Stand"
  }
];

for (const testCase of cases) {
  const actual = recommendation(testCase);
  assert.equal(actual.action, testCase.action, testCase.name);
}

console.log(`strategy tests passed: ${cases.length}`);
