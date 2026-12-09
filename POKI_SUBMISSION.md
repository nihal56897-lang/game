# Poki submission checklist

- [x] Build the game as a static site with relative paths.
- [x] Include original artwork and label AI-controlled opponents.
- [x] Keep gameplay usable without an SDK, persistent storage or network access.
- [x] Emit loading-finished and deduplicated gameplay start and stop events through the adapter.
- [x] Run commercial breaks only at a replay transition, with simulation stopped and audio suspended. Recover from errors. A rewarded-break adapter exists, with no reward prompt in the standard game.
- [x] Test lifecycle and rejected commercial breaks with a mock SDK.
- [ ] Review the current official SDK and quality guides. Cloud egress returned HTTP 403 for the requested developer documentation.
- [ ] Validate initialization, loading and ad events in Poki's own test environment, including focus restoration and ad completion.
- [ ] Test current Safari, Firefox and physical low-end Android and iOS devices. Tune quality defaults using device frame times and memory profiles.
- [ ] Prepare platform-specific artwork crops and confirm publication requirements with Poki.

The standard build has no SDK download. For hosted SDK testing run `VITE_POKI=true npm run build`, or use a host-provided `window.PokiSDK`. The opt-in build requests the Poki SDK script from `game-cdn.poki.com`. Default local play always works with the SDK absent.

[Phaser SDK](https://developers.poki.com/guide/sdk-phaser) · [HTML5 SDK](https://developers.poki.com/guide/sdk-html5) · [Quality](https://developers.poki.com/guide/requirements-quality) · [What Poki looks for](https://developers.poki.com/guide/what-we-look-for) · [Engagement](https://developers.poki.com/guide/engagement)
