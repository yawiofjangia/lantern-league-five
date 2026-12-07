# Lantern League — Floodlight Five

A five-a-side night soccer match under the string lights of Meridian Roof.
You lead the **Harbor Lanterns** (amber) against the pressing **Violet
Comets**: shape moves with aimed passes, charge shots that rise toward the
corners, sprint on a stamina budget, and tackle before their forwards turn.
Two 45-minute halves on the broadcast clock, throw-ins, corners, goal
kicks, keeper dives, a crowd that erupts on goals, and a full-time card
with scorers and match statistics.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts        # then visit http://localhost:8080
```

- **Move** — WASD or arrow keys
- **Aim** — mouse (the dashed arrow shows where the ball will go)
- **Pass** — J / Z, or click (goes to the teammate your aim picks)
- **Shoot** — hold K / X to charge power, release to strike
- **Sprint** — Shift / L (drains the stamina bar)
- **Tackle** — Space when defending
- **Switch player** — Q · **Pause** — P · **Mute** — M

Difficulty (Amateur / Pro / Star) is chosen on the title screen with
keys 1–3 or a click; it tunes how fast the Comets press and how quickly
their keeper reacts.

## Layout

- `game/` — the playable game: plain static files, no build step, no
  network. Source is split one job per file under `game/src/`:
  `config` (clubs, kits, tuning), `projection` (broadcast camera),
  `pitch` (arena painting), `crowd` (supporters, flags, confetti),
  `players` (movement, stamina, kit figures), `ball` (physics, posts,
  goals), `ai` (formations, pressing, keeper brain), `match` (phases,
  score, clock, restarts, statistics), `input`, `hud` (score bug,
  banners, title and full-time cards), `audio` (synthesized sound),
  `shots` (staged screenshot scenes), `render`, `main`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the kit library in
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (cover, attack, goal,
  full time), staged by `game/src/shots.js` and listed in `shots.json`.
- `serve.ts` — local static server for play-testing.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Everything in the game — clubs, players, sponsors, art and sound — is
original to this entry. MIT licensed; see `LICENSE`.
