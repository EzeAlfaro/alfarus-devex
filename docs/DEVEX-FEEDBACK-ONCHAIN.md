# DevEx feedback — on-chain side (Aiken, contracts-library)

What we ran into while building First Light's validators on `cardano-init`
0.6.1 with `--contracts-library` (contracts-library-aiken v0.1.0, Aiken
v1.1.24). Each item says what happened, why it mattered and what would help.
See [`DEVEX-FEEDBACK.md`](../DEVEX-FEEDBACK.md) for the off-chain and tooling
side.

## contracts-library

1. **One `apply_delay` per Settings instance.** A protocol fee should change
   slowly (users need notice) but an emergency pause must be instant. With a
   single delay per instance we deployed **two** Settings instances (economic,
   ≥ 24 h; emergency, 0). Works well, but it's a pattern worth documenting, or
   a per-field delay in the library.
2. **A pause can't expire.** `pause_protocol: Bool` stays `True` until someone
   writes `False`, so a compromised or absent quorum can freeze a protocol
   forever. We store a window `{paused_at, pause_until}` and every consumer
   ignores windows longer than `max_pause`. A first-class "pause with expiry"
   value type in the library would make this the safe default.
3. **`settings_typed` requires a single-field record.** Needing to wrap values
   (`EmergencySettings { window: PauseWindow { .. } }`) is documented in the
   generated code but easy to miss; a short example with a multi-field value
   in the docs would save a compile/deploy round trip.
4. **`is_authorized` is a great primitive.** It let our committee be a key on
   devnet and an M-of-N smart wallet on preprod with no code change. The
   withdraw-0 path needs the script's stake credential registered first;
   a line about it next to the helper would help newcomers.
5. **Composability across projects.** Every template project ships the same
   Settings pause. If the library published a standard "guardian" credential
   recipe (smart wallet as `apply_auth`, `apply_delay = 0`), an alarm like First
   Light could protect any of them without code changes — which is what our
   demo does with the template's own gift card.

## cardano-init template

6. **Preview, not preprod.** The generated off-chain targets preview and a
   Demeter key, while the hackathon (and most tutorials) use preprod with
   Blockfrost or Koios. Switching meant editing several files.
7. **No frontend scaffold**, though the hackathon requires one with a single
   documented command.
8. **Dependencies are fetched from `codeload.github.com`.** In locked-down
   networks (CI, corporate proxies) `aiken check` fails to resolve packages even
   when `github.com` is reachable. We vendored them into `build/packages` with
   `git clone`. A documented offline/vendored mode would help.

## Aiken (stack-level)

9. **Unused `let` bindings are silently discarded.** A validation helper we
   wrote as `let _out = continuing(...)` (to "check and discard") compiled with
   only a warning and **would not have run on-chain**. We switched to
   `expect _ = ...`. Promoting this warning for validator code, or a lint in the
   template's `just test`, would prevent a real class of security bugs.
10. **Closures can't live in tuples/data.** Returning `(datum, fn(Int) -> Bool)`
    from a helper fails with a clear message; fine, just worth a doc example.
