export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS = ["♠", "♥", "♦", "♣"];

const TEN_VALUE_RANKS = new Set(["10", "J", "Q", "K"]);

export function buildShoe(decks = 6) {
  const cards = [];
  for (let deck = 0; deck < decks; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `${deck}-${suit}-${rank}`,
          rank,
          suit,
          value: cardValue(rank),
          visible: true,
          counted: false
        });
      }
    }
  }
  return cards;
}

export function shuffle(cards, random = Math.random) {
  const shuffled = [...cards];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

export function cardValue(rank) {
  if (rank === "A") return 11;
  if (TEN_VALUE_RANKS.has(rank)) return 10;
  return Number(rank);
}

export function cardCountValue(card) {
  if (["2", "3", "4", "5", "6"].includes(card.rank)) return 1;
  if (["10", "J", "Q", "K", "A"].includes(card.rank)) return -1;
  return 0;
}

export function handValue(cards) {
  let total = 0;
  let softAces = 0;

  for (const card of cards) {
    if (card.rank === "A") {
      total += 11;
      softAces += 1;
    } else {
      total += cardValue(card.rank);
    }
  }

  while (total > 21 && softAces > 0) {
    total -= 10;
    softAces -= 1;
  }

  return {
    total,
    soft: softAces > 0 && total <= 21,
    busted: total > 21,
    label: total > 21 ? "Bust" : String(total)
  };
}

export function isBlackjack(cards) {
  return cards.length === 2 && handValue(cards).total === 21;
}

export function dealerUpValue(card) {
  if (!card) return 0;
  if (card.rank === "A") return 11;
  return cardValue(card.rank);
}

export function pairGroup(cards) {
  if (cards.length !== 2) return "";
  const [first, second] = cards;
  const firstGroup = TEN_VALUE_RANKS.has(first.rank) ? "10" : first.rank;
  const secondGroup = TEN_VALUE_RANKS.has(second.rank) ? "10" : second.rank;
  return firstGroup === secondGroup ? firstGroup : "";
}

export function canSplitCards(cards) {
  return Boolean(pairGroup(cards));
}

export function recommendation({ hand, dealerUp, canDouble = false, canSplit = false, trueCount = 0 }) {
  const info = handValue(hand);
  const dealer = dealerUpValue(dealerUp);
  const pair = pairGroup(hand);
  const roundedTrueCount = Number(trueCount.toFixed(1));

  if (!dealer || hand.length === 0) {
    return decision("Deal", "Ready", "The table is waiting for the next hand.", []);
  }

  if (info.busted) {
    return decision("Bust", "Settled", "This hand is over.", []);
  }

  if (isBlackjack(hand)) {
    return decision("Stand", "Locked", "Natural blackjack already has the best total.", ["Watch dealer"]);
  }

  let base;

  if (canSplit && pair) {
    base = pairDecision(pair, dealer, canDouble);
  }

  if (!base && info.soft) {
    base = softDecision(info.total, dealer, canDouble);
  }

  if (!base) {
    base = hardDecision(info.total, dealer, canDouble);
  }

  return applyCountAdjustment(base, {
    total: info.total,
    soft: info.soft,
    pair,
    dealer,
    trueCount: roundedTrueCount,
    canDouble
  });
}

function pairDecision(pair, dealer, canDouble) {
  if (pair === "A" || pair === "8") {
    return decision("Split", "High", `${pairLabel(pair)} protects the hand from a weak combined total.`, ["Build two hands"]);
  }

  if (pair === "10") {
    return decision("Stand", "High", "Twenty is already stronger than any split value.", ["Keep 20"]);
  }

  if (pair === "9") {
    if ([2, 3, 4, 5, 6, 8, 9].includes(dealer)) {
      return decision("Split", "High", "Two nines attack dealer pressure cards better as separate hands.", ["Avoid 7, 10, A"]);
    }
    return decision("Stand", "High", "Eighteen is strong against this dealer upcard.", ["Keep 18"]);
  }

  if (pair === "7") {
    if (dealer >= 2 && dealer <= 7) return decision("Split", "High", "Dealer is vulnerable enough for two starting sevens.", ["Create two 7s"]);
    return decision("Hit", "Medium", "Dealer strength makes fourteen too fragile to keep.", ["Avoid split"]);
  }

  if (pair === "6") {
    if (dealer >= 2 && dealer <= 6) return decision("Split", "Medium", "Dealer bust pressure gives split sixes room to improve.", ["Create two 6s"]);
    return decision("Hit", "Medium", "Twelve needs help against this upcard.", ["Avoid split"]);
  }

  if (pair === "5") {
    if (dealer >= 2 && dealer <= 9) return doubleOrHit(canDouble, "Ten is a strong doubling total against this dealer card.");
    return decision("Hit", "High", "Ten is playable, but the dealer is too strong for a double.", ["Avoid split"]);
  }

  if (pair === "4") {
    if (dealer === 5 || dealer === 6) return decision("Split", "Medium", "Dealer weakness makes split fours viable.", ["Create two 4s"]);
    return decision("Hit", "Medium", "Eight needs a card before it can apply pressure.", ["Avoid split"]);
  }

  if (pair === "3" || pair === "2") {
    if (dealer >= 2 && dealer <= 7) return decision("Split", "Medium", `Dealer range supports splitting ${pairLabel(pair)}.`, ["Create two hands"]);
    return decision("Hit", "Medium", "The dealer upcard is too strong for this split.", ["Build total"]);
  }

  return null;
}

function softDecision(total, dealer, canDouble) {
  if (total >= 19) {
    return decision("Stand", "High", `Soft ${total} is already ahead of most dealer outcomes.`, ["Protect total"]);
  }

  if (total === 18) {
    if (dealer >= 3 && dealer <= 6) return doubleOrStand(canDouble, "Soft eighteen is a strong double against dealer bust cards.");
    if ([2, 7, 8].includes(dealer)) return decision("Stand", "High", "Soft eighteen is strong enough against this dealer upcard.", ["Keep 18"]);
    return decision("Hit", "Medium", "Soft eighteen trails the dealer's strongest upcards.", ["Improve total"]);
  }

  if (total === 17) {
    if (dealer >= 3 && dealer <= 6) return doubleOrHit(canDouble, "Soft seventeen gains value by doubling into dealer weakness.");
    return decision("Hit", "Medium", "Soft seventeen has upgrade room without bust risk.", ["Build total"]);
  }

  if (total === 15 || total === 16) {
    if (dealer >= 4 && dealer <= 6) return doubleOrHit(canDouble, `Soft ${total} doubles well into a weak dealer card.`);
    return decision("Hit", "Medium", `Soft ${total} needs improvement.`, ["Build total"]);
  }

  if (total === 13 || total === 14) {
    if (dealer >= 5 && dealer <= 6) return doubleOrHit(canDouble, `Soft ${total} can press a dealer bust card.`);
    return decision("Hit", "Medium", `Soft ${total} is too light to hold.`, ["Build total"]);
  }

  return decision("Hit", "Medium", `Soft ${total} has safe room to improve.`, ["Build total"]);
}

function hardDecision(total, dealer, canDouble) {
  if (total >= 17) {
    return decision("Stand", "High", `${total} is strong enough to let the dealer act.`, ["Protect total"]);
  }

  if (total >= 13 && total <= 16) {
    if (dealer >= 2 && dealer <= 6) return decision("Stand", "High", `${total} leans on dealer bust pressure.`, ["Let dealer draw"]);
    return decision("Hit", "Medium", `${total} is behind the dealer's made-card range.`, ["Improve total"]);
  }

  if (total === 12) {
    if (dealer >= 4 && dealer <= 6) return decision("Stand", "High", "Twelve is playable against dealer bust cards.", ["Let dealer draw"]);
    return decision("Hit", "Medium", "Twelve needs improvement against this upcard.", ["Build total"]);
  }

  if (total === 11) {
    return doubleOrHit(canDouble, "Eleven is the best hard doubling total.");
  }

  if (total === 10) {
    if (dealer >= 2 && dealer <= 9) return doubleOrHit(canDouble, "Ten can beat most dealer starts with one strong draw.");
    return decision("Hit", "High", "Dealer ten or ace is too strong for a standard double.", ["Build total"]);
  }

  if (total === 9) {
    if (dealer >= 3 && dealer <= 6) return doubleOrHit(canDouble, "Nine doubles well against dealer bust cards.");
    return decision("Hit", "Medium", "Nine needs a stronger draw first.", ["Build total"]);
  }

  return decision("Hit", "High", `${total} is too low to stand.`, ["Build total"]);
}

function applyCountAdjustment(base, context) {
  if (context.soft || context.pair) return base;

  const { total, dealer, trueCount, canDouble } = context;

  if (total === 16 && dealer === 10 && trueCount >= 0 && base.action === "Hit") {
    return decision("Stand", "Count", "Hi-Lo count is rich enough to stand on hard 16 versus dealer 10.", [
      `TC ${formatSigned(trueCount)}`,
      "Index play"
    ]);
  }

  if (total === 15 && dealer === 10 && trueCount >= 4 && base.action === "Hit") {
    return decision("Stand", "Count", "A very high true count makes standing on 15 versus 10 profitable.", [
      `TC ${formatSigned(trueCount)}`,
      "Index play"
    ]);
  }

  if (total === 12 && dealer === 3 && trueCount >= 2 && base.action === "Hit") {
    return decision("Stand", "Count", "The count supports standing on 12 against dealer 3.", [
      `TC ${formatSigned(trueCount)}`,
      "Index play"
    ]);
  }

  if (total === 12 && dealer === 2 && trueCount >= 3 && base.action === "Hit") {
    return decision("Stand", "Count", "The count supports standing on 12 against dealer 2.", [
      `TC ${formatSigned(trueCount)}`,
      "Index play"
    ]);
  }

  if (total === 10 && dealer === 11 && trueCount >= 4 && canDouble) {
    return decision("Double", "Count", "A rich shoe makes hard 10 versus ace a stronger double.", [
      `TC ${formatSigned(trueCount)}`,
      "Index play"
    ]);
  }

  return base;
}

function doubleOrHit(canDouble, reason) {
  if (canDouble) return decision("Double", "High", reason, ["One-card pressure"]);
  return decision("Hit", "Medium", `${reason} Hit because doubling is unavailable.`, ["Build total"]);
}

function doubleOrStand(canDouble, reason) {
  if (canDouble) return decision("Double", "High", reason, ["One-card pressure"]);
  return decision("Stand", "Medium", `${reason} Stand because doubling is unavailable.`, ["Protect total"]);
}

function decision(action, confidence, reason, factors) {
  return { action, confidence, reason, factors };
}

function pairLabel(pair) {
  if (pair === "A") return "aces";
  if (pair === "10") return "tens";
  return `${pair}s`;
}

function formatSigned(number) {
  return number > 0 ? `+${number}` : String(number);
}
