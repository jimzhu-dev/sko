# JackBlack

JackBlack is a blackjack game and trainer built for an OCI hackathon. It runs as a static browser app served by a tiny Node.js server, so it can live in a GitHub repository and deploy cleanly on an OCI VM.

## Features

- Playable blackjack rounds with hit, stand, double, split, bankroll, multi-hand resolution, and automatic shoe reshuffle.
- Live basic-strategy recommendations based on the player hand and dealer upcard.
- Hi-Lo shoe intelligence with running count, true count, penetration, and selected index-play adjustments.
- Responsive table UI designed for desktop demos and mobile judging.
- No frontend build step and no runtime npm dependencies.

## Run locally

```bash
npm start
```

Open `http://localhost:3000`.

## Checks

```bash
npm run check
npm test
```

## Run on an OCI VM

1. Install Node.js 18 or newer on the VM.
2. Clone the GitHub repository.
3. Start the app:

```bash
PORT=3000 npm start
```

4. Allow inbound traffic to the selected port in the VM firewall and the OCI network security list or NSG.

For a container-based deployment:

```bash
docker build -t jackblack .
docker run -p 3000:3000 jackblack
```

## Project Structure

```text
public/
  app.js              Browser game controller
  blackjack.js        Strategy and blackjack scoring logic
  styles.css          Responsive UI styling
  assets/             JackBlack visual assets
server.js             Static Node.js server
test/strategy.test.js Strategy recommendation checks
```
