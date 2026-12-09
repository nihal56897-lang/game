# Test report

Cloud validation used Node 24.22.3, npm 11.19.1 and Chromium 156 on Linux.

| Check | Result |
| --- | --- |
| Locked install with `npm ci` | Passed |
| Strict TypeScript and Vite production build | Passed |
| Vitest | 10 passed, including 30 deterministic eight-actor matches |
| Playwright | 11 passed in Chromium using the Canvas renderer |
| Responsive viewport checks | 320×568, 430×932, 768×1024, 844×390 and 1440×900 |
| Touch gameplay | Joystick and simultaneous jump tested at 390×844 using multiple touch identifiers |
| Production smoke test | Vite preview loaded, and the build completed three natural elimination rounds from a static subdirectory. All eight standings appeared, progress saved, and no HTTP or page errors occurred. |
| Poki mock | Deduplicated lifecycle events and recovery from a rejected ad passed |

The seeded bot matches all finished with eight distinct placements. Match times ranged from 17.7 to 44.0 seconds and the median was 31.4 seconds. Some rounds were shorter than the 30-second target. The browser suite exercises the tutorial and complete tournament UI with a development-only deterministic hook for specific outcomes. The separate production smoke test used the default renderer selection with no deterministic hook. The game does not collect player or device telemetry.

## Production bundle

The `dist/` directory contains 27 files totaling approximately 1.51 MB before transport compression.

| File | Raw | Gzip |
| --- | ---: | ---: |
| Main JavaScript including Phaser | 1,250.27 kB | 348.98 kB |
| Stylesheet | 15.25 kB | 4.53 kB |
| HTML | 0.64 kB | 0.40 kB |

Arena paintings load as needed, and character illustrations use small SVGs. The default build uses no runtime CDN.

## Limits

Browser and touch checks used emulation. Native Safari, Firefox, physical-device ergonomics, low-end frame rates and long-session memory behavior still need measurement. Match pacing, art and interaction affordances still need broader human playtesting. English is the sole shipped translation. Poki's live SDK and ad behavior require validation in the platform's own test environment. Cloud egress denied access to the official guides during this session.
