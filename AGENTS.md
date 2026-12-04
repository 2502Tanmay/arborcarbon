# ArborCarbon: project instructions

Urban tree inventory and carbon assessment platform.

- `frontend-react`: React 18 + Vite, react-router, recharts, react-leaflet. Styles are plain CSS in `src/index.css` (no Tailwind).
- `backend-spring`: Spring Boot 3 + MySQL. Run `mvn spring-boot:run` in `backend-spring`.
- `ai-service-python`: FastAPI service on port 8001 (`python server.py`).
- Start everything on Windows with `start-all.bat`; dev frontend is `npm run dev` in `frontend-react`.
- Check config before running: database credentials live in `backend-spring/src/main/resources/application.properties`.

## Design skills (installed in `.agents/skills/`)

These are read on demand. Load the one that matches the task instead of applying them all at once.

| Skill | Use it for |
| --- | --- |
| `antislop` | Always for UI, copy or comment work: the core filter (40 rules, delivery gate). |
| `antislop-ui` | Layout, colour, components, decoration, motion, performance. |
| `antislop-copywriting` | Headlines, CTAs, tone, absence of fake stats. |
| `antislop-human` | Contrast, keyboard, focus, interaction states. |
| `antislop-layoutmobile` | Breakpoints, reflow, overflow, tap targets. |
| `antislop-code` | Comment hygiene only. |
| `design-taste-frontend` | Building or redesigning pages; needs Node 22+ and Chrome/Edge. |
| `ui-ux-pro-max` | Design intelligence: styles, palettes, font pairings, chart choice, per-stack guidance. |
| `design`, `design-system`, `brand`, `ui-styling`, `banner-design`, `slides` | The ui-ux-pro-max companion skills. `ui-styling` is shadcn/Tailwind oriented, which this project does not use. |
| `hallmark` | Direction, layout, motion and review for websites and new pages. |
| `impeccable` | Design audit, critique and polish; the CLI detector runs via `npx impeccable`. |

Notes:

- `antislop` and `design-taste-frontend` overlap. Use `antislop` as the filter and one of the others for direction, not both as direction.
- `impeccable` was copied manually, so its editor design hook and subagents are not installed. Run `npx impeccable install` if the hook is wanted.
- The skills are third-party MIT code under `.agents/skills/`. Do not edit their files or game their checks; waive a false positive in the skill's own waiver file with a reason.
- Do not restyle or redesign existing screens unless asked. Report findings and let the owner choose.
