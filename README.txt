# QuickCharades (PWA)
A minimal, offline-first charades game that runs on Android and desktop (installable PWA).

## Features (per your spec)
- Game styles: Heads Up (tilt) and Classic
- Local pass-and-play (single device) to start
- 60/90/120s round options
- Correct = +1, Skip penalty selectable 0 or −1 (no skip limit)
- Categories: Movies, Songs, Professions, Harry Potter, + Mixed
- Languages: English & Hebrew (RTL UI)
- Mobile controls: tilt down = correct, tilt up = skip
- Desktop controls: right half click = correct, left half = skip
- Team/Couples mode (2 teams) with alternating rounds
- PWA installable, offline support via service worker
- Sound effects (WebAudio) & simple confetti animation
- Custom lists stored in LocalStorage

## Run locally
Service workers require HTTPS or localhost. Use a tiny local server:

### Python 3
```bash
cd quickcharades
python -m http.server 5173
# then open http://localhost:5173 in Chrome/Edge/Firefox
```

### Node (serve)
```bash
npm i -g serve
serve -p 5173 .
```

### Install as PWA
- Android Chrome: open the URL, use ⋮ menu → "Install app".
- Desktop Chrome/Edge: address bar → "Install QuickCharades".

## Tips
- On iOS, the first round may ask permission for motion sensors.
- If tilt is unreliable or you’re on desktop, switch Controls to "Tap screen".
- Add your own Hebrew/English lists in the "Custom Lists" section.
