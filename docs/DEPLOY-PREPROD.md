# First Light — Cardano Preprod Live Deployment & Demo

- **Network:** Cardano Preprod (`networkId = 0`)
- **Provider:** Koios (`https://preprod.koios.rest/api/v1`)
- **Blueprint commit:** `675ae9d` (`breaker(seed, prefix_bytes)` `Arm`/`Break` `+1/-1 ALIVE`, `rover` requires `ALIVE` ref input, strictly ascending tiers, 20 min max validity window)
- **Deploy timestamp:** `2026-12-11T11:45:30.453Z` (`breaker` + `rover` redeployed; Settings, `first_light`, and `giftCard` unchanged from `25f328b`)
- **Treasury / Auth / Staking (Eze):** [`addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq`](https://preprod.cardanoscan.io/address/addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq)
  - `paymentKeyHash` (`propose_auth` / `apply_auth`): `d573afd5f2e85e49e125027395f75699fcf36369224fa234d414121d`
  - `stakeCredentialHash` (`first_light` script staking): `2e920d44eb093dc59a752565402b4d3c1c556839b8fc1e682c994c6e`

---

## 1. Script Addresses & Policy IDs

| Component | Policy ID / Script Hash | Preprod Address | Parameters / Notes |
|---|---|---|---|
| **Economic Settings** (`settings_typed`) | [`224410065030b0a51b369f64cad1a9186c780b504a98f3282d92cec1`](https://preprod.cardanoscan.io/tokenPolicy/224410065030b0a51b369f64cad1a9186c780b504a98f3282d92cec1) | [`addr_test1wq3ygyqx2qctpfgmx60kfjk34yvxc7qt2p9f3ueg9kfvasgndhgpf`](https://preprod.cardanoscan.io/address/addr_test1wq3ygyqx2qctpfgmx60kfjk34yvxc7qt2p9f3ueg9kfvasgndhgpf) | `fee_bps = 250` (2.5%), `apply_delay = 86_400_000` ms (24 h), `treasury = Eze` |
| **First Light** (`first_light.{mint,spend}`) | [`a5d409c8f527110c7802424842374cac720b47f1ae19e874f2a87a79`](https://preprod.cardanoscan.io/tokenPolicy/a5d409c8f527110c7802424842374cac720b47f1ae19e874f2a87a79) | [`addr_test1zzjagzwg75n3zrrcqfpyss3hfjk8yz687xhpn6r5725857fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0dq4h9`](https://preprod.cardanoscan.io/address/addr_test1zzjagzwg75n3zrrcqfpyss3hfjk8yz687xhpn6r5725857fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0dq4h9) | Parameterized by Economic Settings + Eze's staking credential (`25f328b` hash) |
| **Breaker** (`breaker(seed, prefix_bytes).{mint,spend}`) | [`e8c620562acd331d61132e7c18a9d3e97af06d1c6b263a9adf274806`](https://preprod.cardanoscan.io/tokenPolicy/e8c620562acd331d61132e7c18a9d3e97af06d1c6b263a9adf274806) | [`addr_test1wr5vvgzk9txnx8tpzvh8cx9f605h4urdr34jvw56mun5spshqldel`](https://preprod.cardanoscan.io/address/addr_test1wr5vvgzk9txnx8tpzvh8cx9f605h4urdr34jvw56mun5spshqldel) | `seed = bf7ffb92...3359#1`, `prefix_bytes = 2`, token `ALIVE` (`414c495645`) |
| **Emergency Settings** (`settings_typed`) | [`05ad005fc351ed9fddb45becd42ab573276098786abd9a0d25954123`](https://preprod.cardanoscan.io/tokenPolicy/05ad005fc351ed9fddb45becd42ab573276098786abd9a0d25954123) | [`addr_test1wqz66qzlcdg7m87ak3d7e4p2k4ejwcyc0p4tmxsdyk25zgcupadct`](https://preprod.cardanoscan.io/address/addr_test1wqz66qzlcdg7m87ak3d7e4p2k4ejwcyc0p4tmxsdyk25zgcupadct) | `apply_delay = 0` ms, window `{ paused_at, pause_until }` |
| **Rover v1** (`rover.spend`) | `b6932341160fe024686bee4d6f1766a3caa10c407803f2712621aba3` | [`addr_test1wzmfxg6pzc87qfrgd0hy6mchv63u4ggvgpuq8un3ycs6hgcfx5hhr`](https://preprod.cardanoscan.io/address/addr_test1wzmfxg6pzc87qfrgd0hy6mchv63u4ggvgpuq8un3ycs6hgcfx5hhr) | `version = 1`, `max_pause = 3_600_000` ms, `breaker_policy = e8c62056...4806`, `canary_policy = 742cfbac...145c` |
| **Quantum Canary** (external, cardanobikes v2) | [`742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c`](https://preprod.cardanoscan.io/tokenPolicy/742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c) | [`addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg`](https://preprod.cardanoscan.io/address/addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg) | Referenced UTxO [`1b057c27...#0`](https://preprod.cardanoscan.io/transaction/1b057c2797508ae6794f9b7b1924f09b79d0c96694f4cabbc09ef185bacfb46c) |
| **GiftCard Settings** (template, unmodified) | [`96c31ae1dbe536d6632f7939e75557301f234d232ab958366c7f5aa3`](https://preprod.cardanoscan.io/tokenPolicy/96c31ae1dbe536d6632f7939e75557301f234d232ab958366c7f5aa3) | [`addr_test1wztvxxhpm0jnd4nr9aunne642ucp7g6dyv4tjkpkd3l44gc6tqw7j`](https://preprod.cardanoscan.io/address/addr_test1wztvxxhpm0jnd4nr9aunne642ucp7g6dyv4tjkpkd3l44gc6tqw7j) | `apply_delay = 0` ms, `ProtocolSettings { pause_protocol }` |

### Program IDs Deployed
- **Rover v1 Program ID:** `5bcb6a08568846627438edc0e825b6b6ab496e00bca7dc3b8352a290` (`200 ADA` initial bounty, ascending tiers `[20, 50, 100] ADA`)
- **GiftCard Program ID:** `ffbebf8906327f446ac63079df13134bb03b758f0a2e80f865671a5a` (`10 ADA` initial bounty, ascending tiers `[2, 5] ADA`)

---

## 2. Confirmed Preprod Transactions (Deploy Steps 1–7)

| Step | Action | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|
| 1 | Launch Economic Settings (`apply_delay = 24h`) | [`de187a8146b75d42c820dd201a65db67d72b51fa157308ba9fc8089c3156ce19`](https://preprod.cardanoscan.io/transaction/de187a8146b75d42c820dd201a65db67d72b51fa157308ba9fc8089c3156ce19) |
| 3 | Arm `breaker(seed, 2)` (`+1 ALIVE` locked at breaker address) | [`28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada`](https://preprod.cardanoscan.io/transaction/28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada) |
| 4 | Launch Emergency Settings (`apply_delay = 0`) | [`96471433696cbf4c7afdee7d1d2f9e45030795790c2644e3257c93394bc55a74`](https://preprod.cardanoscan.io/transaction/96471433696cbf4c7afdee7d1d2f9e45030795790c2644e3257c93394bc55a74) |
| 5 | Lock Rover v1 UTxO (`x=0, y=0`, bound to `e8c62056...4806`) | [`7696b79c3bd65c90f003f5cf2b701fc54f10197dcb9fe6b9b5984a20979b11bd`](https://preprod.cardanoscan.io/transaction/7696b79c3bd65c90f003f5cf2b701fc54f10197dcb9fe6b9b5984a20979b11bd) |
| 6 | Create First Light Program (Rover v1, `200 ADA`, `[20, 50, 100] ADA`) | [`f36e481fd994fc240d5cfef759f0bfd0f811e729ff2070ddb499e62761b0b87d`](https://preprod.cardanoscan.io/transaction/f36e481fd994fc240d5cfef759f0bfd0f811e729ff2070ddb499e62761b0b87d) |
| 7a | Launch GiftCard Settings (`apply_delay = 0`) | [`43fefb16933a544f171d1997f05b6ad450a64f60505b03c2632b2d6d59adc62f`](https://preprod.cardanoscan.io/transaction/43fefb16933a544f171d1997f05b6ad450a64f60505b03c2632b2d6d59adc62f) |
| 7b | Mint unmodified template GiftCard (`5 ADA`) | [`9f085f1230727b8744e3a31c8a9c8433c2fca121f534c0bc2031497717f720b7`](https://preprod.cardanoscan.io/transaction/9f085f1230727b8744e3a31c8a9c8433c2fca121f534c0bc2031497717f720b7) |
| 7c | Create First Light Program (GiftCard, `10 ADA`, `[2, 5] ADA`) | [`886354921d91f02b55f5a573bae41aed106b0203261107ae675da984f55e7ae4`](https://preprod.cardanoscan.io/transaction/886354921d91f02b55f5a573bae41aed106b0203261107ae675da984f55e7ae4) |

---

## 3. Confirmed Preprod Demo Transactions (Rover + Breaker + GiftCard Protection)

| Demo Step | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|
| Rover Commit (`severity_claim = 2`, `blake2b_256(digest ‖ salt)`) | Confirmed | [`68a8a8e8cd3b3c3abd90b86e38b7b97816720803a87c609115b84d42c409ba18`](https://preprod.cardanoscan.io/transaction/68a8a8e8cd3b3c3abd90b86e38b7b97816720803a87c609115b84d42c409ba18) |
| Rover Reveal (`report_digest` only on-chain) | Confirmed | [`900e46133e61527b059c04377d737522323d2d857044ffbce24082b562356f89`](https://preprod.cardanoscan.io/transaction/900e46133e61527b059c04377d737522323d2d857044ffbce24082b562356f89) |
| Emergency Pause Propose (`{paused_at, pause_until}`) | Confirmed | [`3756b3bde84d3b1969ac71b60a7495b3f86278be4bf55b15151259f761d06902`](https://preprod.cardanoscan.io/transaction/3756b3bde84d3b1969ac71b60a7495b3f86278be4bf55b15151259f761d06902) |
| Emergency Pause Apply (`15 min` window) | Confirmed | [`3acb7b3373adcb00ba86f61cd806dd26133fc12ef5fb8fd5fa72869d699a0266`](https://preprod.cardanoscan.io/transaction/3acb7b3373adcb00ba86f61cd806dd26133fc12ef5fb8fd5fa72869d699a0266) |
| Rover Accept (`tier 2 = 100 ADA` payout + `2.5 ADA` natural treasury fee, `97.5 ADA` vault remaining) | Confirmed | [`bf7ffb9248a39f6da8d3f113806518160fda245c434e22d9613a2a9305da3359`](https://preprod.cardanoscan.io/transaction/bf7ffb9248a39f6da8d3f113806518160fda245c434e22d9613a2a9305da3359) |
| Rover Move (`(0,0) -> (1,0)` with `ALIVE` + Quantum Canary ref inputs) | Confirmed | [`1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3`](https://preprod.cardanoscan.io/transaction/1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3) |
| Breaker(`prefix_bytes = 2`) spend `ALIVE` UTxO (`Proof`) & burn `-1 ALIVE` | Confirmed | [`dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab`](https://preprod.cardanoscan.io/transaction/dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab) |
| Rover Move after `ALIVE` burned | **Rejected (verified)** | Rejected (`ALIVE` token burned and no longer exists on-chain) |
| GiftCard Commit (finding against unmodified `giftcard`) | Confirmed | [`52f2ab4b1a1a627b82c81f9d693eff9e5a9c0c41b2979d6abb15b01f4df2dd91`](https://preprod.cardanoscan.io/transaction/52f2ab4b1a1a627b82c81f9d693eff9e5a9c0c41b2979d6abb15b01f4df2dd91) |
| GiftCard Emergency Pause (`pause_protocol = True`) | Confirmed | [`70f1998779e6e42a6a922c0b9390581af5f51179516631a0aba85bfcb2feea1a`](https://preprod.cardanoscan.io/transaction/70f1998779e6e42a6a922c0b9390581af5f51179516631a0aba85bfcb2feea1a) |
| GiftCard `redeemGiftCard` while paused | **Rejected (verified)** | Rejected during Plutus script evaluation (`!settings.pause_protocol`) |
| GiftCard Unpause (`pause_protocol = False`) | Confirmed | [`024156e2679e470436f02405dbf9acd5fda340e0bbf794cbd406fcfd6fd772c2`](https://preprod.cardanoscan.io/transaction/024156e2679e470436f02405dbf9acd5fda340e0bbf794cbd406fcfd6fd772c2) |
| GiftCard `redeemGiftCard` after unpause | Confirmed | [`901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9`](https://preprod.cardanoscan.io/transaction/901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9) |

---

## 4. Mission Pool (`"asteroid-demo"`, `spec/first-light.md §9`)

### Activo (`df2eddc`, `currency = Ada`, brief `x402/missions/asteroid-demo.json`)

- **Policy ID / Script Hash:** [`a2ff60b76394be5b42abc18bd15b83963a782d112758d9ce87e3cbfa`](https://preprod.cardanoscan.io/tokenPolicy/a2ff60b76394be5b42abc18bd15b83963a782d112758d9ce87e3cbfa)
- **Script Address:** [`addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2`](https://preprod.cardanoscan.io/address/addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2)
- **Seed UTxO:** `901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9#0`
- **Currency:** `Ada` (`Constr 0 []`)
- **Brief ([`x402/missions/asteroid-demo.json`](../x402/missions/asteroid-demo.json)) `blake2b_256`:** `835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda`
- **4-Leaf Merkle Root (Shard 0):** `0fa65fed173934d77023c233ff69382dd44220dccd08aeed29d8317cd5192ea2`
- **Shards:** 2 × `10 ADA` (`0000`, `0001`), `claimed` inicial `0x0000`, `deadline` = `+7 días` (`1797647549000` POSIX ms)

| Step | Action | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| 1 | `Open` (`2 shards × 10 ADA`, `currency = Ada`, `claimed = 0x0000`, `committee = Eze`) | Confirmed | [`799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818`](https://preprod.cardanoscan.io/transaction/799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818) |
| 2 | `Publish { root }` (4 hojas `≥ 1.5 ADA`, Shard 0) | Confirmed | [`f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433`](https://preprod.cardanoscan.io/transaction/f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433) |
| 3 | `ClaimShare` hoja 0 (`2 ADA` → base Eze, bitmap `0x8000`) | Confirmed | [`82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c`](https://preprod.cardanoscan.io/transaction/82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c) |
| 4 | `ClaimShare` hoja 1 (`2 ADA` → enterprise Eze, bitmap `0xc000`) | Confirmed | [`93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e`](https://preprod.cardanoscan.io/transaction/93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e) |
| 5 | Repetir `ClaimShare` hoja 0 sobre `0xc000` | **Rejected (verified)** | Rechazado on-chain (`!bytearray.test_bit(d.claimed, index)`) |

### `"crypto-break"` (`security`, `currency = Ada`, brief `x402/missions/crypto-break.json`)

- **Policy ID / Script Hash:** [`3af41e5f46b4dfc338e61690f150ac2d681f15e32a99f295425949a1`](https://preprod.cardanoscan.io/tokenPolicy/3af41e5f46b4dfc338e61690f150ac2d681f15e32a99f295425949a1)
- **Script Address:** [`addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9`](https://preprod.cardanoscan.io/address/addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9)
- **Seed UTxO:** `28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada#1`
- **Brief ([`x402/missions/crypto-break.json`](../x402/missions/crypto-break.json)) `blake2b_256`:** `94cd775880b80702d4ef8e0f7580e73b9543ddbf0e118d847946798579a31c4d`
- **4-Leaf Merkle Root (Shard 0):** `0fa65fed173934d77023c233ff69382dd44220dccd08aeed29d8317cd5192ea2`
- **Shards:** 2 × `10 ADA` (`0000`, `0001`), `deadline` = `+7 días` (`1797650231000` POSIX ms)

| Step | Action | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| 1 | `Open` (`2 shards × 10 ADA`, `currency = Ada`) | Confirmed | [`8051225c6860948e05a88590767916152f88ca0afd0468564fcce3a46cfee141`](https://preprod.cardanoscan.io/transaction/8051225c6860948e05a88590767916152f88ca0afd0468564fcce3a46cfee141) |
| 2 | `Publish { root }` (4 hojas `≥ 1.5 ADA`, Shard 0) | Confirmed | [`f4fde44095aa064073a6b47da9a8ebd4b38c8d222d24524f25e96325885a66f1`](https://preprod.cardanoscan.io/transaction/f4fde44095aa064073a6b47da9a8ebd4b38c8d222d24524f25e96325885a66f1) |
| 3 | `ClaimShare` hoja 0 (`2 ADA` → base Eze, bitmap `0x8000`) | Confirmed | [`6c05a1e94b9900852052cb66959154b19b63c906b6baed1d5536912cb9185514`](https://preprod.cardanoscan.io/transaction/6c05a1e94b9900852052cb66959154b19b63c906b6baed1d5536912cb9185514) |

### `"antibiotic-demo"` (`medicine`, `currency = Ada`, brief `x402/missions/antibiotic-demo.json`)

- **Policy ID / Script Hash:** [`782bf2b09a51695c7ffb563dd5b21e9ff40b21ce33f7f98d8b6606e4`](https://preprod.cardanoscan.io/tokenPolicy/782bf2b09a51695c7ffb563dd5b21e9ff40b21ce33f7f98d8b6606e4)
- **Script Address:** [`addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn`](https://preprod.cardanoscan.io/address/addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn)
- **Seed UTxO:** `dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab#0`
- **Brief ([`x402/missions/antibiotic-demo.json`](../x402/missions/antibiotic-demo.json)) `blake2b_256`:** `6ac91ef82a262dbfd8803f06e8654ea625a31737c7fb72cc1a1190c359a2cc37`
- **4-Leaf Merkle Root (Shard 0):** `0fa65fed173934d77023c233ff69382dd44220dccd08aeed29d8317cd5192ea2`
- **Shards:** 2 × `10 ADA` (`0000`, `0001`), `deadline` = `+7 días` (`1797650326000` POSIX ms)

| Step | Action | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| 1 | `Open` (`2 shards × 10 ADA`, `currency = Ada`) | Confirmed | [`f558dc102ff6cb25bc678a373a2ca4957e97c5afcd826f2ff2e4172c670a6f21`](https://preprod.cardanoscan.io/transaction/f558dc102ff6cb25bc678a373a2ca4957e97c5afcd826f2ff2e4172c670a6f21) |
| 2 | `Publish { root }` (4 hojas `≥ 1.5 ADA`, Shard 0) | Confirmed | [`c678130b7a2d0c79d2799e73b5c0e1274acd1e382f9b3d11064beca816ac7ce2`](https://preprod.cardanoscan.io/transaction/c678130b7a2d0c79d2799e73b5c0e1274acd1e382f9b3d11064beca816ac7ce2) |
| 3 | `ClaimShare` hoja 0 (`2 ADA` → base Eze, bitmap `0x8000`) | Confirmed | [`030ad6eac643c854c94a9e2e65cf5af8faaec7f0d326b3bc11c5bfc719673964`](https://preprod.cardanoscan.io/transaction/030ad6eac643c854c94a9e2e65cf5af8faaec7f0d326b3bc11c5bfc719673964) |

### Histórico (v0, solo ADA, reemplazada)

- **Policy ID / Script Hash:** [`4ccf70647b4d05449c2363e6a85875808624e1a7aea92aae5912dd06`](https://preprod.cardanoscan.io/tokenPolicy/4ccf70647b4d05449c2363e6a85875808624e1a7aea92aae5912dd06) · **Address:** [`addr_test1wpxv7ury0dxs23yuyd37d2zcwkqgvf8p57h2j24wtyfd6ps9vl8e0`](https://preprod.cardanoscan.io/address/addr_test1wpxv7ury0dxs23yuyd37d2zcwkqgvf8p57h2j24wtyfd6ps9vl8e0)
- **Open:** [`7354b160...`](https://preprod.cardanoscan.io/transaction/7354b1608ae4abcb466417ae86b28f53c00bb4e563c4209b5ecd8cd68a5cbaf4) · **Publish:** [`eca852be...`](https://preprod.cardanoscan.io/transaction/eca852bee8a8678d20ad7fdbaa723345665e2644b4b0b6d12a64cfc8f5f8d626) · **Claims:** [`10cfaf3e...`](https://preprod.cardanoscan.io/transaction/10cfaf3e38e399ddc17b8a8ce7110c1f8bcad803a40d2c81ae9f9bc96dadfd50), [`29abdcb9...`](https://preprod.cardanoscan.io/transaction/29abdcb9e90553fb42f7f3358c404fc90a33cc8f883c0bd577622cdc0d4c918c)

---

## 5. x402 Mission Gateway (`Preprod`)

- **Agent Test Wallet (throwaway, no mnemonic in repo):** [`addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr`](https://preprod.cardanoscan.io/address/addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr)
- **Payee (`X402_PAY_TO`):** [`addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq`](https://preprod.cardanoscan.io/address/addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq)
- **Mission Brief Fingerprint (`blake2b_256`):** `835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda`
- **Sanitized Agent Run Output:** [`docs/x402-agent-run.txt`](x402-agent-run.txt)
- **Generated Seal Commitment (`2026-FL4`):** `2bd8d611e69175ab6e526f02656ae3a4f317d38d7b8cdee7a15d0ba777c76e0f`

| Endpoint | Price Paid | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| `GET /missions/asteroid-demo/data` | `1 ADA` (`1_000_000` lovelace) | 12 archive frames (`8` candidate detections) | [`0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3`](https://preprod.cardanoscan.io/transaction/0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3) |
| `POST /missions/asteroid-demo/verify` | `1 ADA` (`1_000_000` lovelace) | `valid: true` (`2026-FL4` track match) | [`16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72`](https://preprod.cardanoscan.io/transaction/16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72) |

### Corrida `crypto-break`

- **Mission Brief Fingerprint (`blake2b_256`):** `94cd775880b80702d4ef8e0f7580e73b9543ddbf0e118d847946798579a31c4d`
- **Sanitized Agent Run Output:** [`docs/x402-agent-run-crypto-break.txt`](x402-agent-run-crypto-break.txt)
- **Collision Verified:** `"first-light-2837"` (`66697273742d6c696768742d32383337`) vs `"first-light-4640"` (`66697273742d6c696768742d34363430`), prefix `b6215d`
- **Generated Seal Commitment:** `6cb86bf92986aaa736ea287cdf36ec46f9e6b298b7cae4733d7c7da7bbafdb09`

| Endpoint | Price Paid | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| `GET /missions/crypto-break/data` | `1 ADA` (`1_000_000` lovelace) | Challenge parameters (`prefixBytes = 3`) | [`0cec3e12780ad7d25a5be4d8c9f1296cd8a82c1c48f7e2e4d8b9dbda6db16d59`](https://preprod.cardanoscan.io/transaction/0cec3e12780ad7d25a5be4d8c9f1296cd8a82c1c48f7e2e4d8b9dbda6db16d59) |
| `POST /missions/crypto-break/verify` | `1 ADA` (`1_000_000` lovelace) | `valid: true` (`prefix = b6215d`) | [`2ca9d905dfe9796fb74ca7b9c046a05748d17c066d7bd7f616420f52e839559a`](https://preprod.cardanoscan.io/transaction/2ca9d905dfe9796fb74ca7b9c046a05748d17c066d7bd7f616420f52e839559a) |

### Corrida `antibiotic-demo`

- **Mission Brief Fingerprint (`blake2b_256`):** `6ac91ef82a262dbfd8803f06e8654ea625a31737c7fb72cc1a1190c359a2cc37`
- **Sanitized Agent Run Output:** [`docs/x402-agent-run-antibiotic.txt`](x402-agent-run-antibiotic.txt)
- **Generated Seal Commitment (`AB-2039`, `MIC=2`, `SI=115.62`):** `13007d5fa160f07d7d952946f0600c1e160044ebba65cde850cfd090f0203eb6`

| Endpoint | Price Paid | Result | Transaction Hash (Cardanoscan Preprod) |
|---|---|---|---|
| `GET /missions/antibiotic-demo/data` | `1 ADA` (`1_000_000` lovelace) | 40 compounds screen (`9` potent candidates) | [`5b5cfdd8a0ae64c8b67bc22cd380bc51b4284d194d4da7d1bf4f9899b16f84ab`](https://preprod.cardanoscan.io/transaction/5b5cfdd8a0ae64c8b67bc22cd380bc51b4284d194d4da7d1bf4f9899b16f84ab) |
| `POST /missions/antibiotic-demo/verify` | `1 ADA` (`1_000_000` lovelace) | `valid: true` (`AB-2039` potent, selective & drug-like) | [`4083389f6898c806758da0e95ec91cb437e92f419c16d1e22cd5a08e11c2e551`](https://preprod.cardanoscan.io/transaction/4083389f6898c806758da0e95ec91cb437e92f419c16d1e22cd5a08e11c2e551) |

---

## 6. Limitaciones conocidas

- **Piso de `minUTxO` en x402 `GET /data`:** El precio original de `500_000` lovelace (`0.5 ADA`) fue rechazado por el facilitador `@x402/cardano` (`invalid_exact_cardano_payload_min_utxo_insufficient`, ya que el mínimo en Preprod para la dirección base del tesoro es `969_750` lovelace). Se elevó `prices.data` a `1_000_000` lovelace (`1 ADA`) en `x402/src/missions.ts` sin alterar `x402/missions/asteroid-demo.json` para conservar su hash canónico `blake2b_256` on-chain.
- **Piso de `minUTxO` en fees menores a ~0.97 ADA:** En programas con tiers bajos (por ejemplo `10 ADA` con `fee_bps = 250`), el 2.5% da `250_000` lovelace (`0.25 ADA`), por debajo del `minUTxO` de Cardano (~`969_750` lovelace para la dirección base del tesoro). El off-chain aplica un piso mínimo de `1 ADA` (`1_000_000` lovelace) en la salida `treasuryFee`; ese complemento sale **estrictamente de la wallet del comité** y nunca del vault (el validador on-chain exige `paid_to_address >= fee` y `change >= -(payout + fee)`). En el deploy final (`tiers = [20, 50, 100] ADA`), el tier 2 (`100 ADA`) genera `2.5 ADA` de fee al tesoro por encima del `minUTxO` sin necesitar complemento.
