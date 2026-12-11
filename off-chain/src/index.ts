// Library entry point. Re-exports the framework-agnostic core so the package
// can be imported from a backend or a frontend:
//
//   import { GiftCardContract, ProtocolSettings } from "alfarus-devex-off-chain";
//
// Node-only helpers (reading the blueprint from disk, building a wallet from
// environment variables, persisting the Settings deployment) live behind the
// "alfarus-devex-off-chain/node" subpath so they never reach a browser
// bundle.
export * from "./contract.js";
export * from "./first-light.js";
export * from "./hunter.js";
export * from "./mission.js";
export * from "./settings.js";
