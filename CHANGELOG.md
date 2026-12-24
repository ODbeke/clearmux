# Changelog

## [0.2.0] - 2026-12-24
### Added
- Modular Soroban contract architecture (`errors`, `types`, `events`, `storage`, `mux`, `poseidon`) with 90-day persistent ledger TTL extension.
- `verify_terms_commitment` on-chain selective auditor disclosure check, `cancel_invoice` pre-financing cancellation flow, and `verify_mux_target` CAP-0084 inspection helper.
- 14 Soroban Rust unit & property test suites, including a 200-step deterministic PRNG state-machine invariant fuzzer and 10-lender race test.
- 8-tool ClearMux stdio MCP server (`mcp/`), Stellar Agent Skill (`skills/clearmux-factoring/`), and `/llms.txt`.
- Modular Next.js 15 workbench with selective auditor disclosure tester, CAP-0084 40-byte `W...` payload encoder, live ledger ticker, and optional Varial/Freighter browser wallet connect.
- GitHub Actions 3-job CI workflow and trade-finance corridor scenario fixtures.

## [0.1.0] - 2026-12-24
### Added
- Initial ClearMux Protocol 25 Poseidon2 + Protocol 30 `W...` Muxed Contract deployment on Stellar Testnet.
