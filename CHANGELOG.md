# Changelog

## [1.1.0] - 2026-12-27
### Added
- Two-page human-first Next.js 15.5.31 web interface deployed at `https://clearmux.vercel.app`:
  - `/` (**Overview**): Plain-English explanation, verified live Testnet payment receipt, and collapsible technical proof drawer (`W...` address, Poseidon2 digest, Reflector rate, tx links).
  - `/try` (**Live Testnet Sandbox**): One-click live Stellar Testnet split runner with auto-funded sandbox default, optional custom `G...` payout wallet addresses, interactive `+0.01%` (`1 bps`) Poseidon2 tamper check, and live order status lookup.
- Custom **Mux Fork** vector brand mark across navbar, browser favicon (`icon.svg`), touch icon (`apple-icon.png`), and `assets/`.

## [1.0.0] - 2026-12-24
### Added
- Protocol 30 CAP-0084 `W...` virtual checkout & private BN254 Poseidon2 revenue-split router (`CBW4RDZVMWM4GXWFXNT7UVZNRS2LZMZCQSC7WOOBFZL76CYGWNHG3JYD`).
- Reflector SEP-40 live USD floor enforcement (`BelowUsdFloor`), `RouteAlreadyPaid` single-pay guarantee, and `SplitProofInvalid` 1-bps tamper guard.
- 8 modular Soroban test suites including a 200-step zero-custody state-machine property fuzzer.
- Stellar Wallets Kit v2.8 browser wallet signing (`open_route`).
- 8-tool stdio MCP server (`mcp/`), `clearmux-router` Stellar Skill, and `/llms.txt`.
