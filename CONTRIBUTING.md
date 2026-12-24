# Contributing to ClearMux

## Local Setup
1. Rust `1.84+` with `wasm32v1-none` target (`rustup target add wasm32v1-none`)
2. Stellar CLI `30.0.1+`
3. Node.js `22.12+`

## Verification Commands
Run all contract, CLI, MCP, scenario, and Next.js build checks before opening a pull request:

```bash
npm run test:all
node scripts/validate_scenarios.mjs
npm run web:build
stellar contract build
```

## Commit Style
Use atomic conventional commits (`feat(contract):`, `test(contract):`, `feat(mcp):`, `feat(ui):`, `docs:`, `ci:`). Never commit `.env` files or secret keys.
