import {
  buildShoe,
  canSplitCards,
  cardCountValue,
  handValue,
  isBlackjack,
  recommendation,
  shuffle
} from "./blackjack.js";

const STARTING_BANKROLL = 2500;
const BASE_BET = 100;
const DECKS = 6;
const RESHUFFLE_AT_CARDS = 78;
const WIN_LINES = [
  "Arrr! Treasure for the hold, me hearties!",
  "Yo ho ho! We plundered that hand!",
  "Shiver me doubloons, that be a fine win!"
];
const LOSS_LINES = [
  "Arrr... the tide took our treasure.",
  "Blimey... that hand walked the plank.",
  "Shiver me timbers... the dealer got us."
];
const PIRATE_IMAGES = {
  win: {
    src: "/assets/pirate-character.png",
    alt: "Celebrating pirate with SKO bandana, red beard, buck teeth, wooden leg, and parrot"
  },
  loss: {
    src: "/assets/pirate-character-loss.png",
    alt: "Dejected pirate with SKO bandana, red beard, buck teeth, wooden leg, and sad parrot"
  }
};
const PIRATE_AUDIO = {
  "Arrr! Treasure for the hold, me hearties!": "/assets/pirate-win-treasure.mp3",
  "Yo ho ho! We plundered that hand!": "/assets/pirate-win-plundered.mp3",
  "Shiver me doubloons, that be a fine win!": "/assets/pirate-win-doubloons.mp3",
  "Arrr... the tide took our treasure.": "/assets/pirate-loss-treasure.mp3",
  "Blimey... that hand walked the plank.": "/assets/pirate-loss-plank.mp3",
  "Shiver me timbers... the dealer got us.": "/assets/pirate-loss-dealer.mp3"
};

const audio = {
  context: null,
  phrasePlayer: null
};

const state = {
  shoe: [],
  runningCount: 0,
  bankroll: STARTING_BANKROLL,
  roundNumber: 0,
  phase: "idle",
  activeHandIndex: 0,
  dealer: [],
  hands: [],
  roundLog: []
};

const elements = {
  roundStatus: document.querySelector("#roundStatus"),
  dealerTotal: document.querySelector("#dealerTotal"),
  activeTotal: document.querySelector("#activeTotal"),
  dealerCards: document.querySelector("#dealerCards"),
  playerHands: document.querySelector("#playerHands"),
  tableRecommendation: document.querySelector("#tableRecommendation"),
  pirateRunner: document.querySelector("#pirateRunner"),
  pirateSpeech: document.querySelector("#pirateSpeech"),
  pirateImage: document.querySelector("#pirateImage"),
  pirateVoice: document.querySelector("#pirateVoice"),
  coachAction: document.querySelector("#coachAction"),
  coachReason: document.querySelector("#coachReason"),
  confidenceLabel: document.querySelector("#confidenceLabel"),
  confidenceMeterTrack: document.querySelector("#confidenceMeterTrack"),
  confidenceMeter: document.querySelector("#confidenceMeter"),
  decisionFactors: document.querySelector("#decisionFactors"),
  bankrollMetric: document.querySelector("#bankrollMetric"),
  betMetric: document.querySelector("#betMetric"),
  runningCountMetric: document.querySelector("#runningCountMetric"),
  trueCountMetric: document.querySelector("#trueCountMetric"),
  shoeMetric: document.querySelector("#shoeMetric"),
  shoeTrackFill: document.querySelector("#shoeTrackFill"),
  penetrationMetric: document.querySelector("#penetrationMetric"),
  countNote: document.querySelector("#countNote"),
  roundMetric: document.querySelector("#roundMetric"),
  roundLog: document.querySelector("#roundLog"),
  newRoundButton: document.querySelector("#newRoundButton"),
  reloadBankrollButton: document.querySelector("#reloadBankrollButton"),
  hitButton: document.querySelector("#hitButton"),
  standButton: document.querySelector("#standButton"),
  doubleButton: document.querySelector("#doubleButton"),
  splitButton: document.querySelector("#splitButton")
};

function boot() {
  registerAction(elements.newRoundButton, startRound);
  registerAction(elements.reloadBankrollButton, reloadBankroll);
  registerAction(elements.hitButton, hit);
  registerAction(elements.standButton, stand);
  registerAction(elements.doubleButton, doubleDown);
  registerAction(elements.splitButton, splitHand);
  elements.pirateRunner.addEventListener("animationend", () => {
    elements.pirateRunner.classList.remove("is-walking");
  });

  resetShoe();
  startRound();
}

function registerAction(button, handler) {
  button.addEventListener("click", () => {
    unlockAudio();
    handler();
  });
}

function resetShoe() {
  state.shoe = shuffle(buildShoe(DECKS));
  state.runningCount = 0;
}

function startRound() {
  stopPirateWalk();

  if (state.bankroll < BASE_BET) {
    state.phase = "settled";
    render("Reload bankroll");
    return;
  }

  if (state.shoe.length < RESHUFFLE_AT_CARDS) {
    resetShoe();
  }

  state.roundNumber += 1;
  state.phase = "player";
  state.activeHandIndex = 0;
  state.dealer = [];
  state.bankroll -= BASE_BET;
  state.hands = [
    {
      id: crypto.randomUUID(),
      cards: [],
      bet: BASE_BET,
      status: "playing",
      result: "",
      natural: false,
      fromSplit: false
    }
  ];

  const hand = state.hands[0];
  dealToHand(hand);
  state.dealer.push(drawCard(true));
  dealToHand(hand);
  state.dealer.push(drawCard(false));
  hand.natural = isBlackjack(hand.cards);

  if (hand.natural || isBlackjack(state.dealer)) {
    revealDealer();
    settleRound();
    render("Natural resolved");
    return;
  }

  render("Your move");
}

function reloadBankroll() {
  state.bankroll = STARTING_BANKROLL;
  render("Bankroll reloaded");
}

function hit() {
  const hand = activeHand();
  if (!hand || state.phase !== "player") return;

  dealToHand(hand);
  const value = handValue(hand.cards);

  if (value.busted) {
    hand.status = "busted";
    hand.result = "Bust";
    advanceHand();
    return;
  }

  if (value.total === 21) {
    hand.status = "stood";
    advanceHand();
    return;
  }

  render("Card dealt");
}

function stand() {
  const hand = activeHand();
  if (!hand || state.phase !== "player") return;
  hand.status = "stood";
  advanceHand();
}

function doubleDown() {
  const hand = activeHand();
  if (!hand || state.phase !== "player" || !canDouble(hand)) return;

  state.bankroll -= hand.bet;
  hand.bet *= 2;
  hand.doubled = true;
  dealToHand(hand);

  const value = handValue(hand.cards);
  hand.status = value.busted ? "busted" : "stood";
  hand.result = value.busted ? "Bust" : "";
  advanceHand();
}

function splitHand() {
  const hand = activeHand();
  if (!hand || state.phase !== "player" || !canSplit(hand)) return;

  state.bankroll -= hand.bet;
  const splitCard = hand.cards.pop();
  const nextHand = {
    id: crypto.randomUUID(),
    cards: [splitCard],
    bet: hand.bet,
    status: "playing",
    result: "",
    natural: false,
    fromSplit: true
  };

  hand.fromSplit = true;
  state.hands.splice(state.activeHandIndex + 1, 0, nextHand);
  dealToHand(hand);
  dealToHand(nextHand);

  if (hand.cards[0].rank === "A") {
    hand.status = "stood";
    nextHand.status = "stood";
    advanceHand();
    return;
  }

  render("Split hand");
}

function advanceHand() {
  const nextIndex = state.hands.findIndex((hand, index) => index > state.activeHandIndex && hand.status === "playing");
  if (nextIndex >= 0) {
    state.activeHandIndex = nextIndex;
    render(`Hand ${nextIndex + 1}`);
    return;
  }

  if (state.hands.some((hand) => hand.status === "playing")) {
    state.activeHandIndex = state.hands.findIndex((hand) => hand.status === "playing");
    render(`Hand ${state.activeHandIndex + 1}`);
    return;
  }

  dealerTurn();
}

function dealerTurn() {
  state.phase = "dealer";
  revealDealer();

  while (shouldDealerHit()) {
    state.dealer.push(drawCard(true));
  }

  settleRound();
  render("Round settled");
}

function settleRound() {
  const dealerValue = handValue(state.dealer);
  const dealerNatural = isBlackjack(state.dealer);
  const dealerBust = dealerValue.busted;

  for (const hand of state.hands) {
    const value = handValue(hand.cards);

    if (hand.status === "busted" || value.busted) {
      hand.result = "Lost";
      continue;
    }

    if (hand.natural && dealerNatural) {
      state.bankroll += hand.bet;
      hand.result = "Push";
      continue;
    }

    if (hand.natural) {
      state.bankroll += hand.bet * 2.5;
      hand.result = "Blackjack";
      continue;
    }

    if (dealerNatural) {
      hand.result = "Lost";
      continue;
    }

    if (dealerBust || value.total > dealerValue.total) {
      state.bankroll += hand.bet * 2;
      hand.result = "Won";
      continue;
    }

    if (value.total === dealerValue.total) {
      state.bankroll += hand.bet;
      hand.result = "Push";
      continue;
    }

    hand.result = "Lost";
  }

  state.phase = "settled";
  recordRoundSummary(dealerValue);
  playRoundResult(roundOutcome());
}

function shouldDealerHit() {
  const value = handValue(state.dealer);
  return value.total < 17;
}

function dealToHand(hand) {
  hand.cards.push(drawCard(true));
}

function drawCard(visible) {
  if (state.shoe.length === 0) {
    resetShoe();
  }

  const card = { ...state.shoe.pop(), visible, counted: false };
  if (visible) countCard(card);
  return card;
}

function revealDealer() {
  for (const card of state.dealer) {
    card.visible = true;
    countCard(card);
  }
}

function countCard(card) {
  if (card.counted) return;
  state.runningCount += cardCountValue(card);
  card.counted = true;
}

function activeHand() {
  return state.hands[state.activeHandIndex];
}

function canDouble(hand) {
  return hand.cards.length === 2 && hand.status === "playing" && state.bankroll >= hand.bet;
}

function canSplit(hand) {
  return hand.cards.length === 2 && hand.status === "playing" && canSplitCards(hand.cards) && state.bankroll >= hand.bet && state.hands.length < 4;
}

function currentRecommendation() {
  const hand = activeHand();
  const dealerUp = state.dealer.find((card) => card.visible);

  if (!hand || state.phase !== "player") {
    return {
      action: state.phase === "settled" ? "New Round" : "Deal",
      confidence: "Ready",
      reason: state.phase === "settled" ? outcomeText() : "The next decision is pending.",
      factors: []
    };
  }

  return recommendation({
    hand: hand.cards,
    dealerUp,
    canDouble: canDouble(hand),
    canSplit: canSplit(hand),
    trueCount: trueCount()
  });
}

function render(statusText) {
  const rec = currentRecommendation();
  const dealerInfo = visibleDealerValue();
  const active = activeHand();
  const activeInfo = active ? handValue(active.cards) : { label: "0" };
  const totalCards = DECKS * 52;
  const dealtCards = totalCards - state.shoe.length;
  const penetration = Math.round((dealtCards / totalCards) * 100);

  elements.roundStatus.textContent = statusText;
  elements.dealerTotal.textContent = dealerInfo;
  elements.activeTotal.textContent = activeInfo.label;
  elements.dealerCards.innerHTML = state.dealer.map(renderCard).join("");
  elements.playerHands.innerHTML = state.hands.map(renderHand).join("");

  elements.tableRecommendation.querySelector("strong").textContent = rec.action;
  elements.coachAction.textContent = rec.action;
  elements.coachReason.textContent = rec.reason;
  const confidence = confidencePercent(rec.confidence);
  const confidenceText = `${confidence}%`;
  elements.confidenceLabel.textContent = `${rec.confidence} ${confidenceText}`;
  elements.confidenceMeterTrack.dataset.percent = confidenceText;
  elements.confidenceMeterTrack.title = `Recommendation confidence: ${confidenceText}`;
  elements.confidenceMeterTrack.setAttribute("aria-label", `Recommendation confidence ${confidenceText}`);
  elements.confidenceMeterTrack.setAttribute("aria-valuenow", String(confidence));
  elements.confidenceMeter.style.width = confidenceText;
  elements.decisionFactors.innerHTML = rec.factors.map((factor) => `<span>${factor}</span>`).join("");

  elements.bankrollMetric.textContent = money(state.bankroll);
  elements.betMetric.textContent = active ? money(active.bet) : money(BASE_BET);
  elements.runningCountMetric.textContent = formatSigned(state.runningCount);
  elements.trueCountMetric.textContent = formatSigned(trueCount().toFixed(1));
  elements.shoeMetric.textContent = `${remainingDecks().toFixed(1)} decks`;
  elements.shoeTrackFill.style.width = `${Math.min(100, Math.max(0, penetration))}%`;
  elements.penetrationMetric.textContent = `${penetration}% dealt`;
  elements.countNote.textContent = countNote();
  elements.roundMetric.textContent = String(state.roundNumber);
  elements.roundLog.innerHTML = state.roundLog.slice(0, 6).map((entry) => `<li>${entry}</li>`).join("");

  updateButtons();
}

function renderHand(hand, index) {
  const value = handValue(hand.cards);
  const active = index === state.activeHandIndex && hand.status === "playing" && state.phase === "player";
  const classes = ["hand-tile", active ? "active" : "", hand.status === "busted" ? "busted" : ""].filter(Boolean).join(" ");
  const result = hand.result || (hand.status === "stood" ? "Stand" : value.soft ? `Soft ${value.total}` : value.label);

  return `
    <article class="${classes}">
      <header>
        <span>Hand ${index + 1}</span>
        <strong>${money(hand.bet)}</strong>
      </header>
      <div class="card-row small">${hand.cards.map(renderCard).join("")}</div>
      <footer>
        <span>${result}</span>
        <strong>${value.label}</strong>
      </footer>
    </article>
  `;
}

function renderCard(card) {
  if (!card.visible) {
    return `
      <article class="playing-card back" aria-label="Hidden card">
        <span>JB</span>
      </article>
    `;
  }

  const tone = card.suit === "♥" || card.suit === "♦" ? "red" : "black";
  return `
    <article class="playing-card ${tone}" aria-label="${card.rank} ${card.suit}">
      <span class="corner">${card.rank}<small>${card.suit}</small></span>
      <span class="pip">${card.suit}</span>
    </article>
  `;
}

function updateButtons() {
  const hand = activeHand();
  const canAct = state.phase === "player" && hand?.status === "playing";
  elements.hitButton.disabled = !canAct;
  elements.standButton.disabled = !canAct;
  elements.doubleButton.disabled = !canAct || !canDouble(hand);
  elements.splitButton.disabled = !canAct || !canSplit(hand);
  elements.newRoundButton.disabled = state.phase !== "settled" && state.phase !== "idle";
  elements.reloadBankrollButton.disabled = state.bankroll >= BASE_BET || state.phase === "player";
}

function visibleDealerValue() {
  const visibleCards = state.dealer.filter((card) => card.visible);
  if (!visibleCards.length) return "?";
  return handValue(visibleCards).label;
}

function remainingDecks() {
  return Math.max(state.shoe.length / 52, 0.25);
}

function trueCount() {
  return state.runningCount / remainingDecks();
}

function confidencePercent(confidence) {
  const widths = {
    Ready: 32,
    Medium: 58,
    High: 82,
    Count: 94,
    Locked: 100,
    Settled: 40
  };
  return widths[confidence] || 50;
}

function countNote() {
  const tc = trueCount();
  if (tc >= 3) return "High-card rich";
  if (tc <= -2) return "Low-card rich";
  return "Balanced shoe";
}

function outcomeText() {
  if (!state.hands.length) return "The next round is ready.";
  return state.hands.map((hand, index) => `Hand ${index + 1}: ${hand.result}`).join(" · ");
}

function recordRoundSummary(dealerValue) {
  const dealerLabel = dealerValue.busted ? "Dealer bust" : `Dealer ${dealerValue.total}`;
  const handSummary = state.hands
    .map((hand, index) => {
      const value = handValue(hand.cards);
      const total = value.busted ? "Bust" : value.total;
      const doubleFlag = hand.doubled ? " x2" : "";
      return `H${index + 1} ${hand.result} ${total}${doubleFlag}`;
    })
    .join(", ");

  state.roundLog.unshift(`R${state.roundNumber}: ${dealerLabel} | ${handSummary} | ${money(state.bankroll)}`);
  state.roundLog = state.roundLog.slice(0, 12);
}

function roundOutcome() {
  if (state.hands.some((hand) => hand.result === "Won" || hand.result === "Blackjack")) {
    return "win";
  }

  if (state.hands.some((hand) => hand.result === "Lost")) {
    return "loss";
  }

  return "push";
}

function playRoundResult(outcome) {
  if (outcome === "win") {
    triggerPirateWalk("win", pickLine(WIN_LINES));
    playWinSound();
    return;
  }

  if (outcome === "loss") {
    triggerPirateWalk("loss", pickLine(LOSS_LINES));
    playLossSound();
    return;
  }

  stopPirateWalk();
}

function triggerPirateWalk(mood, line) {
  const image = PIRATE_IMAGES[mood] || PIRATE_IMAGES.win;

  elements.pirateRunner.classList.remove("is-walking");
  elements.pirateRunner.classList.toggle("is-win", mood === "win");
  elements.pirateRunner.classList.toggle("is-loss", mood === "loss");
  elements.pirateImage.src = image.src;
  elements.pirateImage.alt = image.alt;
  elements.pirateSpeech.textContent = line;
  void elements.pirateRunner.offsetWidth;
  elements.pirateRunner.classList.add("is-walking");
  speakPirateLine(line, mood);
}

function stopPirateWalk() {
  elements.pirateRunner.classList.remove("is-walking", "is-win", "is-loss");
  elements.pirateSpeech.textContent = "";
  stopPirateVoice();
}

function stopPirateVoice() {
  const player = elements.pirateVoice || audio.phrasePlayer;
  if (player) {
    if (typeof player.pause === "function") {
      player.pause();
    }
    if ("currentTime" in player) {
      player.currentTime = 0;
    }
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pickLine(lines) {
  return lines[Math.floor(Math.random() * lines.length)];
}

function unlockAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  if (!audio.context) {
    audio.context = new AudioContext();
  }

  if (audio.context.state === "suspended") {
    audio.context.resume();
  }
}

function playWinSound() {
  playTone(392, 0, 0.1, "triangle", 0.06);
  playTone(523.25, 0.1, 0.12, "triangle", 0.07);
  playTone(659.25, 0.22, 0.16, "triangle", 0.08);
  playTone(1046.5, 0.36, 0.12, "sine", 0.05);
}

function playLossSound() {
  playTone(220, 0, 0.16, "sawtooth", 0.05);
  playTone(185, 0.14, 0.16, "sawtooth", 0.05);
  playTone(146.83, 0.3, 0.22, "triangle", 0.06);
}

function speakPirateLine(line, mood) {
  const clip = PIRATE_AUDIO[line];
  stopPirateVoice();

  if (clip) {
    const player = elements.pirateVoice || audio.phrasePlayer;

    if (!player && typeof window.Audio === "function") {
      audio.phrasePlayer = new Audio();
      audio.phrasePlayer.preload = "auto";
    }

    const activePlayer = elements.pirateVoice || audio.phrasePlayer;
    if (activePlayer && typeof activePlayer.play === "function") {
      activePlayer.src = clip;
      activePlayer.volume = 0.95;
      activePlayer.playbackRate = mood === "win" ? 1 : 0.92;
      const playback = activePlayer.play();
      if (playback && typeof playback.catch === "function") {
        playback.catch(() => {
          speakBrowserPirateLine(line, mood);
        });
      }
      return;
    }
  }

  speakBrowserPirateLine(line, mood);
}

function speakBrowserPirateLine(line, mood) {
  if (!("speechSynthesis" in window) || typeof window.SpeechSynthesisUtterance !== "function") {
    return;
  }

  const utterance = new window.SpeechSynthesisUtterance(line);
  const voices = window.speechSynthesis.getVoices();
  const voice = voices.find((candidate) => /english|en-|en_/i.test(`${candidate.name} ${candidate.lang}`));

  window.speechSynthesis.cancel();
  utterance.voice = voice || null;
  utterance.rate = mood === "win" ? 0.92 : 0.78;
  utterance.pitch = mood === "win" ? 0.72 : 0.5;
  utterance.volume = 0.95;
  window.speechSynthesis.speak(utterance);
}

function playTone(frequency, delay, duration, type, volume) {
  if (!audio.context) return;

  const start = audio.context.currentTime + delay;
  const oscillator = audio.context.createOscillator();
  const gain = audio.context.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(audio.context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

function money(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(amount);
}

function formatSigned(value) {
  const number = Number(value);
  if (number > 0) return `+${value}`;
  return String(value);
}

boot();
