# First Light — Cardano Preprod Live Deployment & Demo

- **Network:** Cardano Preprod (`networkId = 0`)
- **Provider:** Koios (`https://preprod.koios.rest/api/v1`)
- **Deploy timestamp:** `2026-12-11T04:06:44.661Z`
- **Treasury / Auth / Staking (Eze):** [`addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq`](https://preprod.cardanoscan.io/address/addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq)
  - `paymentKeyHash` (`propose_auth` / `apply_auth`): `d573afd5f2e85e49e125027395f75699fcf36369224fa234d414121d`
  - `stakeCredentialHash` (`first_light` script staking): `2e920d44eb093dc59a752565402b4d3c1c556839b8fc1e682c994c6e`

---

## 1. Script Addresses & Policy IDs

| Component | Policy ID / Script Hash | Preprod Address | Parameters / Notes |
|---|---|---|---|
| **Economic Settings** (`settings_typed`) | [`eecad37d390992b5e29bcd372989dcafa6e57bf596026a05dc0ce748`](https://preprod.cardanoscan.io/tokenPolicy/eecad37d390992b5e29bcd372989dcafa6e57bf596026a05dc0ce748) | [`addr_test1wrhv45ma8yye9d0zn0xnw2vfmjh6detm7ktqy6s9msxwwjqx59yff`](https://preprod.cardanoscan.io/address/addr_test1wrhv45ma8yye9d0zn0xnw2vfmjh6detm7ktqy6s9msxwwjqx59yff) | `fee_bps = 250` (2.5%), `apply_delay = 86_400_000` ms (24 h), `treasury = Eze` |
| **First Light** (`first_light.{mint,spend}`) | [`9e785e49e930080be4b23b49ea4bac0e66eee3c80ff8a26655ded0c0`](https://preprod.cardanoscan.io/tokenPolicy/9e785e49e930080be4b23b49ea4bac0e66eee3c80ff8a26655ded0c0) | [`addr_test1zz08shjfaycqszlykga5n6jt4s8xdmhreq8l3gnx2h0dpspwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hqjulmxa`](https://preprod.cardanoscan.io/address/addr_test1zz08shjfaycqszlykga5n6jt4s8xdmhreq8l3gnx2h0dpspwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hqjulmxa) | Parameterized by Economic Settings + Eze's staking credential |
| **Breaker** (`breaker.{mint,spend}`) | [`725ce74b04cea5f49b323dd36a84ade42841ff846e4ecb0725ba9707`](https://preprod.cardanoscan.io/tokenPolicy/725ce74b04cea5f49b323dd36a84ade42841ff846e4ecb0725ba9707) | [`addr_test1wpe9ee6tqn82taymxg7ax65y4hjzss0ls3hyajc8ykafwpc3cdhw6`](https://preprod.cardanoscan.io/address/addr_test1wpe9ee6tqn82taymxg7ax65y4hjzss0ls3hyajc8ykafwpc3cdhw6) | `prefix_bytes = 2`, token `BROKEN` (`42524f4b454e`) |
| **Emergency Settings** (`settings_typed`) | [`28798ba652f4aed02340760f86c2a2481c3418e133024d88710c86be`](https://preprod.cardanoscan.io/tokenPolicy/28798ba652f4aed02340760f86c2a2481c3418e133024d88710c86be) | [`addr_test1wq58nzax2t62a5prgpmqlpkz5fypcdqcuyesynvgwyxgd0scf0elz`](https://preprod.cardanoscan.io/address/addr_test1wq58nzax2t62a5prgpmqlpkz5fypcdqcuyesynvgwyxgd0scf0elz) | `apply_delay = 0` ms, window `{ paused_at, pause_until }` |
| **Rover v1** (`rover.spend`) | `bee81e4dcee35ccb6e281cf0b29c0302ad21f1c8a87add2c5ed3a7cc` | [`addr_test1wzlws8jdem34ejmw9qw0pv5uqvp26g03ez584hfvtmf60nqq0uhqw`](https://preprod.cardanoscan.io/address/addr_test1wzlws8jdem34ejmw9qw0pv5uqvp26g03ez584hfvtmf60nqq0uhqw) | `version = 1`, `max_pause = 3_600_000` ms, `canary_policy = 742cfbac...145c` |
| **Quantum Canary** (external, cardanobikes v2) | [`742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c`](https://preprod.cardanoscan.io/tokenPolicy/742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c) | [`addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg`](https://preprod.cardanoscan.io/address/addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg) | Referenced UTxO [`1b057c27...#0`](https://preprod.cardanoscan.io/transaction/1b057c2797508ae6794f9b7b1924f09b79d0c96694f4cabbc09ef185bacfb46c) |
| **GiftCard Settings** (template, unmodified) | [`5510291ce9f5f26a5e1695c1664be3e3cdd3f535ad125daa4a129f88`](https://preprod.cardanoscan.io/tokenPolicy/5510291ce9f5f26a5e1695c1664be3e3cdd3f535ad125daa4a129f88) | [`addr_test1wp23q2gua86ly6j7z62uzejtu03um5l4xkk3yhd2fgfflzqd65220`](https://preprod.cardanoscan.io/address/addr_test1wp23q2gua86ly6j7z62uzejtu03um5l4xkk3yhd2fgfflzqd65220) | `apply_delay = 0` ms, `ProtocolSettings { pause_protocol }` |

### Program IDs Deployed
- **Rover v1 Program ID:** `37d578cd26b57d584de11b1e9902ceddd28da32f0e56c9d86f88468a` (`20 ADA` initial bounty)
- **GiftCard Program ID:** `3ff369b0976bfcb9fd25283d5e4c986549fb4e8ac73c45869af40f8e` (`10 ADA` initial bounty)

---

## 2. Confirmed Preprod Transactions (Deploy Steps 1–7)

| Step | Action | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|
| 0 | Split faucet UTxO (10 tADA collateral) | [`8efaf24e67d5c7df178de0dc6b6c2b77bef446757e0a7f3be673999c8ebd1b0f`](https://preprod.cardanoscan.io/transaction/8efaf24e67d5c7df178de0dc6b6c2b77bef446757e0a7f3be673999c8ebd1b0f) |
| 1 | Launch Economic Settings (`apply_delay = 24h`) | [`6d0b732d9d91880017907b6a76fa17e1e6bfa96b810a200eedcc467dd38e860c`](https://preprod.cardanoscan.io/transaction/6d0b732d9d91880017907b6a76fa17e1e6bfa96b810a200eedcc467dd38e860c) |
| 4 | Launch Emergency Settings (`apply_delay = 0`) | [`cdc6725ea2cf41672915a42c840f27e0f6d5e9ee1f53551b5220bfa1a1159bf7`](https://preprod.cardanoscan.io/transaction/cdc6725ea2cf41672915a42c840f27e0f6d5e9ee1f53551b5220bfa1a1159bf7) |
| 5 | Lock Rover v1 UTxO (`x=0, y=0`) | [`4813c500c87905cd35052b46e4c43a90077ec82931dda89b048c4f68aa2eed05`](https://preprod.cardanoscan.io/transaction/4813c500c87905cd35052b46e4c43a90077ec82931dda89b048c4f68aa2eed05) |
| 6 | Create First Light Program (Rover v1) | [`dabe0183b8885f27290966637a0fd710571dad711c81716792d96f64acadb4aa`](https://preprod.cardanoscan.io/transaction/dabe0183b8885f27290966637a0fd710571dad711c81716792d96f64acadb4aa) |
| 7a | Launch GiftCard Settings (`apply_delay = 0`) | [`7df622ae41067b6aeff167682e3ee4816d38ea2af15b033888f3ae75dfa04fc6`](https://preprod.cardanoscan.io/transaction/7df622ae41067b6aeff167682e3ee4816d38ea2af15b033888f3ae75dfa04fc6) |
| 7b | Mint unmodified template GiftCard (`5 ADA`) | [`bf7a0d05707568337176102ad7e9dfe4f5e6deb348a4ebe46362c2362ed19a53`](https://preprod.cardanoscan.io/transaction/bf7a0d05707568337176102ad7e9dfe4f5e6deb348a4ebe46362c2362ed19a53) |
| 7c | Create First Light Program (GiftCard) | [`15a7a823356b4adddf2d4007e25cbc3f8eb960fb8df32943840b6572f41c42bb`](https://preprod.cardanoscan.io/transaction/15a7a823356b4adddf2d4007e25cbc3f8eb960fb8df32943840b6572f41c42bb) |

---

## 3. Confirmed Preprod Demo Transactions (Rover + Breaker + GiftCard Protection)

| Demo Step | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|
| Rover Commit (`blake2b_256(digest ‖ salt)`) | Confirmed | [`806c2c65bbea842c64187b1fb3ca37cb45499ec60aa48d30a12f2b101db831e3`](https://preprod.cardanoscan.io/transaction/806c2c65bbea842c64187b1fb3ca37cb45499ec60aa48d30a12f2b101db831e3) |
| Rover Reveal (`report_digest` only on-chain) | Confirmed | [`846f61f1661064a627fe019dec8e767468e31ea3317925cbfd18940f0c0a8dca`](https://preprod.cardanoscan.io/transaction/846f61f1661064a627fe019dec8e767468e31ea3317925cbfd18940f0c0a8dca) |
| Emergency Pause Propose (`{paused_at, pause_until}`) | Confirmed | [`7ccfdc9aed1c218f6b508f8fad320809d39657dca82ee4f96ed0e8b70ca9a135`](https://preprod.cardanoscan.io/transaction/7ccfdc9aed1c218f6b508f8fad320809d39657dca82ee4f96ed0e8b70ca9a135) |
| Emergency Pause Apply (`15 min` window) | Confirmed | [`3c6789527febfbac074e3877ec53eb25eaa8dd5c7c1cd6a5a95e5e0f45cb2c06`](https://preprod.cardanoscan.io/transaction/3c6789527febfbac074e3877ec53eb25eaa8dd5c7c1cd6a5a95e5e0f45cb2c06) |
| Rover Accept (`payout = 10 ADA`, `treasuryFee` = `1 ADA` floor) | Confirmed | [`9b9edb4032627bc39cd3121bc16f1473e32d9cd6282162d082a53537e3c36fd7`](https://preprod.cardanoscan.io/transaction/9b9edb4032627bc39cd3121bc16f1473e32d9cd6282162d082a53537e3c36fd7) |
| Breaker(`prefix_bytes = 2`) mint & lock `BROKEN` | Confirmed | [`e14301f8f00518aa8bdbf1578e9504268d1f26376289ef669716573e5e9a1b29`](https://preprod.cardanoscan.io/transaction/e14301f8f00518aa8bdbf1578e9504268d1f26376289ef669716573e5e9a1b29) |
| GiftCard Commit (finding against unmodified `giftcard`) | Confirmed | [`c24a9b880e6fda05e2d25f4fb1af8206c50be87fa58a70ea63fe5568e9485bb8`](https://preprod.cardanoscan.io/transaction/c24a9b880e6fda05e2d25f4fb1af8206c50be87fa58a70ea63fe5568e9485bb8) |
| GiftCard Emergency Pause (`pause_protocol = True`) | Confirmed | [`1101e0593802037cf4e5aa353f099c1fde5cbb402e931528df19d9c2f72911d0`](https://preprod.cardanoscan.io/transaction/1101e0593802037cf4e5aa353f099c1fde5cbb402e931528df19d9c2f72911d0) |
| GiftCard `redeemGiftCard` while paused | **Rejected (verified)** | Rejected during Plutus script evaluation (`!settings.pause_protocol`) |
| GiftCard Unpause (`pause_protocol = False`) | Confirmed | [`1fb3b97add1807399ebd616808e7ff258a701e9c17d01464048f4c6779e8b8b5`](https://preprod.cardanoscan.io/transaction/1fb3b97add1807399ebd616808e7ff258a701e9c17d01464048f4c6779e8b8b5) |
| GiftCard `redeemGiftCard` after unpause | Confirmed | [`80acfaec3d47ca36ee16c7122604ff7301afb898384420b88ee06354611bb0d1`](https://preprod.cardanoscan.io/transaction/80acfaec3d47ca36ee16c7122604ff7301afb898384420b88ee06354611bb0d1) |

---

## 4. Limitaciones conocidas

- **Piso de `minUTxO` en fees menores a ~0.97 ADA:** En la demo de Preprod (`tiers = [10, 5, 2] ADA`, `fee_bps = 250`), el 2.5% sobre 10 ADA da `250_000` lovelace (`0.25 ADA`), por debajo del `minUTxO` de Cardano (~`969_750` lovelace para la dirección base del tesoro). El off-chain aplica un piso mínimo de `1 ADA` (`1_000_000` lovelace) en la salida `treasuryFee`; ese complemento sale **estrictamente de la wallet del comité** y nunca del vault (el validador on-chain exige `paid_to_address >= fee` y `change >= -(payout + fee)`). Para evitar ese piso en producción y futuras demos, `deploy-preprod.ts` fue actualizado a tiers ascendentes `[20, 50, 100] ADA` (donde el tier crítico de 100 ADA genera `2.5 ADA` de fee, por encima del `minUTxO` sin complemento).
