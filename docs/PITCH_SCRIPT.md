# First Light — Pitch Script (3:30 min)

**Team:** Alfarus (`github.com/EzeAlfaro/alfarus-devex`)  
**Track:** Cardano DevX Hackathon 2026 · Built on Cardano Preprod with `cardano-init` & `ContractsLibrary`

---

## [0:00 – 0:45] Opening Hook — Galileo's Anagram

> "In 1610, Galileo Galilei pointed his telescope at Venus and saw something that shattered the geocentric model: Venus has phases, just like the Moon.
>
> He had a huge problem. If he published immediately without verifying his observations, someone else could steal credit—or worse, rush out a flawed claim. If he stayed silent, another astronomer could scoop him.
>
> So Galileo invented history's first cryptographic **commit-reveal scheme**. He sent Johannes Kepler a Latin anagram:
>
> *'Haec immatura a me iam frustra leguntur o.y.'* — *'These things are still immature and read in vain by me.'*
>
> Months later, once his evidence was airtight, Galileo rearranged the exact same letters to reveal:
>
> *'Cynthiae figuras aemulatur mater amorum'* — *'The mother of love [Venus] emulates the figures of Cynthia [the Moon].'*
>
> In astronomy, **First Light** is the moment a new telescope opens its shutter for the very first time. We built **First Light** on Cardano to solve the exact same dilemma in Web3 security."

---

## [0:45 – 1:35] The Problem — The Bug Bounty Standoff

> "Every DeFi protocol needs white-hat hackers and autonomous security agents. Yet traditional bug bounties are broken on both sides:
>
> 1. **For researchers and AI security agents:** If you submit a zero-day on-chain or in a public mempool, MEV bots and copycats can front-run your exploit or steal your proof of discovery. If you report off-chain via email, you trust the protocol not to silently patch and stiff you.
> 2. **For protocols:** Once a critical vulnerability is discovered, funds remain exposed while governance scrambles to freeze withdrawals.
>
> Cardano's deterministic **eUTxO model** and `ContractsLibrary` give us the cleanest possible primitive to fix both sides at once."

---

## [1:35 – 2:35] Solution & Architecture — How First Light Works

> "**First Light** is a non-custodial, commit-reveal bug bounty vault on **Cardano Preprod**, scaffolded with `cardano-init` and gated by IOG's `ContractsLibrary::Settings`.
>
> It works in three steps:
>
> 1. **Vault Locking:** A protocol locks ADA rewards into an Aiken **Bounty Vault** UTxO with explicit commit and reveal windows.
> 2. **Blind Commit (`blake2b_256`):** Our autonomous **Hunter Agent**—or any white-hat researcher—hashes the exploit PoC concatenated with a 32-byte secret salt: `blake2b_256(report || salt)`. Only that 32-byte hash goes on-chain. Zero exploit details leak.
> 3. **Verified Reveal & Emergency Pause:** When the reveal window opens, the Hunter submits the report and salt. The validator verifies the hash on-chain and checks the **`ContractsLibrary` `Settings` reference input**. If a critical bug triggers `pause_protocol = true`, emergency pause gates redemptions across the protocol safely within the `applyDelay` governance window."

---

## [2:35 – 3:15] Live Demo Walkthrough (Preprod + Hunter Agent + Dashboard)

> "Let's look at it live:
> - Here in the **First Light Preprod Observatory** (`just frontend`), we connect directly to **Cardano Preprod** via keyless Koios or Blockfrost—no Demeter lock-in.
> - You see the live Preprod block height, the `ContractsLibrary` `Settings` pause banner, active Bounty Vaults, and every Commit-Reveal tx hash linked straight to **Cardanoscan Preprod**.
> - In the terminal, we run `npm run hunter -- demo`: the Hunter Agent generates a fresh 32-byte salt, produces the `blake2b_256` commitment, and proves that even a 1-character tamper fails verification."

---

## [3:15 – 3:35] DevEx Impact & Closing

> "Along the way, we stress-tested `cardano-init` on Windows and documented concrete DevEx improvements in `DEVEX-FEEDBACK.md`—from switching defaults from `preview` to `preprod`, adding official Blockfrost and keyless Koios support, to shipping a browser dashboard out of the box.
>
> Just like Galileo's anagram proved discovery before the world was ready to see it, **First Light** lets security researchers prove exploits safely, and lets Cardano protocols sleep soundly. Thank you."
