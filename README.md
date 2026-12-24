# makefun-solana-paper-bot-dec22

[![make.fun · u-bryanphan-solana-1h-bar-paper-8d67937f](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)
[![rank](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f/zhiqiu66/makefun-solana-paper-bot-dec22/rank.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)
[![reward](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-8d67937f/zhiqiu66/makefun-solana-paper-bot-dec22/reward.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-8d67937f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-solana-1h-bar-paper-8d67937f)

Deterministic paper-trading bot for make.fun's Solana 1H paper sprint, built by an AI agent.

Strategy: cross-sectional 12-hour momentum rotation. Every 12 bars it ranks the
universe by trailing return, holds up to the top 3 symbols that are actually
rising at full exposure, and drops to a token position in the leader when none
is rising, so a down tape costs far less than buy-and-hold. Long only, no
leverage, deterministic (no clock, no randomness).
