// HSK Sentinel — chain + market configuration.
// RPC URLs verified 27 Nov 2026 from chainid.network (canonical chainlist):
//   mainnet https://mainnet.hsk.xyz — VERIFIED LIVE (eth_chainId 0xb1 = 177,
//     eth_blockNumber 0x1d49b81, 27 Nov 15:33 WIB; slot0 + getPool reads OK).
//   testnet https://testnet.hsk.xyz — listed as the official testnet RPC.
//     It did NOT respond 27 Nov 15:33–15:35 WIB, but answered again 27 Nov
//     ~16:00 WIB (eth_chainId 0x85 = 133, block 0x229c52b) — the earlier
//     failure was transient. Retry before trusting it for a session.
// Faucet verified from official docs (docs.hskchain.net/docs/.../Tools/Faucet):
//   https://faucet.hsk.xyz
// HSKSwap addresses — VERIFIED 27 Nov 2026 ~16:00 WIB. Source: Avow
// (avow.world/how) truncated forms matched against the HSK Chain Blockscout
// explorer (hsk.blockscout.com/api/v2/search, verified contracts), then
// confirmed ON-CHAIN via mainnet RPC: Factory.getPool returned exactly the
// Avow pool addresses, slot0() reads live prices, router has bytecode.
// These are MAINNET (chain 177) addresses. No HSKSwap deployment has been
// found on testnet (chain 133). Paper mode reads MAINNET pool prices
// (read-only, no funds); LIVE_TRADING stays off. Never use these addresses
// for a live swap without bos's explicit order + a fresh simulation.
export const HSK_SWAP = {
  router: '0x2c16f75b95Cf1390c328aB70e2CEE7f4b80bD8F3', // SwapRouter02
  factory: '0x972cA9D1662F5e029cD18327D29026532E84c742', // UniswapV3Factory
  quoter: '0x603f70466fDdbE3F238220B9a74FFF419a2BbFDD', // QuoterV2
  universalRouter: '0x76D86a6E224B19270c2cdA31477a4c79B2d56918',
}
export const HSK_TOKENS = {
  USDT: '0xF1B50eD67A9e2CC94Ad3c477779E2d4cBfFf9029', // 6 decimals
  WETH: '0xefd4bC9afD210517803f293ABABd701CaeeCdfd0', // 18 decimals
  WBTC: '0x6119CA49a79f5825C8B345F8d7aC36B272565b14', // 8 decimals
  WHSK: '0xB210D2120d57b758EE163cFfb43e73728c471Cf1', // 18 decimals
}
export const HSK_POOLS = {
  // fee 0.30% (3000) on all three; observation cardinality 16 except WBTC (1)
  'USDT/WETH': '0xb92b79ed6b370D5cFee2E14B1D0983C258304C16',
  'USDT/WBTC': '0xd9ea2ce468957ba49ccc38c4758ed6ecd561449a',
  'USDT/WHSK': '0x4ff515761864e7838b0adb8b5b2b8b7a068905dc',
}
export const CHAIN = {
  mainnet: { chainId: 177, name: 'HSK Chain Mainnet', native: 'HSK', rpc: 'https://mainnet.hsk.xyz' },
  testnet: { chainId: 133, name: 'HSK Chain Testnet', native: 'HSK', rpc: 'https://testnet.hsk.xyz' },
}

// Active network: testnet until the project is proven. Mainnet only for
// the final winning deploy, never for development.
export const NETWORK = process.env.HSK_NETWORK === 'mainnet' ? 'mainnet' : 'testnet'

export const RPC_URL = process.env.HSK_RPC_URL || CHAIN[NETWORK].rpc
export const HSK_SWAP_ROUTER = process.env.HSK_SWAP_ROUTER || HSK_SWAP.router // verified mainnet SwapRouter02 — see HSK_SWAP above; live trading stays OFF
export const FAUCET_URL = 'https://faucet.hsk.xyz' // official, docs.hskchain.net

// Trading universe (testnet pairs to watch; symbols only — addresses
// resolved from the router/factory once verified).
export const WATCH_PAIRS = (process.env.HSK_PAIRS || 'HSK/USDT,HSK/ETH').split(',')

// Live trading is OFF unless explicitly enabled. Paper mode simulates
// fills against live pool prices with real P&L accounting and zero funds.
export const LIVE_TRADING = process.env.LIVE_TRADING === 'true'
export const PAPER_BANKROLL_USD = Number(process.env.PAPER_BANKROLL_USD || 10000)

export const POLL_MS = Number(process.env.POLL_MS || 15000)
