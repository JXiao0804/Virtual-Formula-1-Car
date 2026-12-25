# Inside a 2026 F1 car

An interactive 3D car that explains itself in plain language. Drag to turn it, tap a dot to learn about a part, look inside, take it apart, and watch air, electricity, fuel and data move.

## Run it

The site needs no build step, but browsers block its modules when the file is opened directly. Start any static server in this folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Where things are

| Path | What it holds |
| --- | --- |
| `js/data.js` | All the words: parts, sensors, tour, sources |
| `js/car/` | The car's shape: `body`, `wings`, `wheels`, `internals` |
| `js/geo.js` | Helpers that turn measurements into surfaces |
| `js/materials.js` | Paint, carbon, glass |
| `js/flows.js` | Moving air, power, fuel and data, plus the pit wall |
| `js/main.js` | Camera, dots, cards, controls |
| `docs/RESEARCH.md` | Facts used, where they came from, and what is estimated |

To change an explanation, edit its entry in `js/data.js`.

Three.js (MIT) and the Saira and Atkinson Hyperlegible fonts (SIL Open Font License) are stored in `vendor/`.

This is an independent teaching project. It is not connected to the FIA, Formula 1 or any team.
