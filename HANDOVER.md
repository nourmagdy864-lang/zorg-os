# ZORG OS rebuild — handover

Written by the dashboard/office task agent before expiry (expires 2026-12-18 22:19 EET).

## What this folder is
A complete working copy of the ZORG OS site with the rebuild work in progress. It runs as a static site: serve the folder and open `/` (office), `/gate.html` (the password screen), `/board/team.json` (the board data).
Cloned from https://github.com/nourmagdy864-lang/zorg-os at commit 1e22366, then modified here.

## Done and tested (local renders only, nothing deployed)
1. **Team board inside the office** — `board.js` (new), `board/team.json` (new), one line added to `index.html`.
   - A live screen on the office wall: "لوحة الفريق" + the real team state in words ("١ مستني منك") + last refresh time.
   - Tapping it opens a full board sheet: two offices, per person status pill, current job, "محتاج منك" when blocked on Nour, last output, last activity; plus the studio strip. Arabic RTL, office palette, works at 320/390/1280.
   - Data comes from `board/team.json`; `#board` in the URL opens the board directly.
   - The JSON is produced by `/downloads/gen_office.py` from the same data as the standalone dashboard page (file-01MA2TKY8R6D2GF6EAPRYGGD6E).
2. **Gate** — `gate.html` (new), `netlify/functions/auth.js`, `netlify/functions/board.js`, `netlify.toml`.
   - Visual: dark card, ZORG mark, one line, one password field, no strength meter. Wrong password: dots thrown out of the box, shake, red underline, "كلمة السر غلط". Right: green underline, "صح", tick, office opens behind it.
   - Security: password compared server-side against a SHA-256 hash in `GATE_PASSWORD_HASH` (constant-time), success sets an HttpOnly/SameSite=Lax/Secure cookie signed with `GATE_SECRET`; `board.js` function serves the team data only with a valid cookie. Nothing about the password is in the page.
   - Needs: a host that runs functions (Netlify free tier planned). Not deployed.
3. **Figures, first pass only** — `scene.js`, `scene2.js`, `styles.css`.
   - Heads scaled to 0.76 with a longer neck, torso path re-cut (wider shoulders, slimmer waist), arms re-anchored to the keyboard, chair backs behind each seat, camera pulled in (`viewBox="46 72 300 350"`), per-person lean/scale variation, idle motion (head bob, typing arms, breathing).
   - Verdict: better, still reads as illustration at full zoom. This is the stage that must be finished before anything ships.

## Not started
- Per-desk monitor view (click a desk → that person's screen: current job, progress, last output).
- Meeting room. Balcony over the sea with Stanley Bridge.

## How to work on it
- Render checks: `python3 -m http.server 8123` in this folder, then headless Chrome:
  `google-chrome-stable --headless=new --no-sandbox --disable-gpu --hide-scrollbars --window-size=390,844 --force-device-scale-factor=3 --virtual-time-budget=4000 --screenshot=/tmp/shot.png http://localhost:8123/`
  Note: headless virtual time freezes CSS transitions mid-way; add `?notrans#wrong` to gate.html to disable transitions when checking animated states.
- The board data: keep `board/team.json` in the shape produced by `/downloads/gen_office.py` (dateLabel, updatedAt, updatedISO, offices[{id,name,sub,members[{name,team,status,job,output,needs?,lastActive}]}], studio[{name,line,lastActive}]).
- Never put an email, phone number, password, credential link, client name or client data in the page or the JSON.

## Deployment (blocked for this agent)
This agent had no write access to the repo (GitHub integration is read-only; the vault entry is a token, not an account password) and the Netlify credential in the vault is dead. Plan agreed with main: the GitHub source-hosting agent commits these files, and the office ships on the github.io URL without the gate; the gate goes up later when a host with functions is available.
