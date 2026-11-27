// HSK Sentinel — live price reader (read-only).
// Reads Uniswap v3 slot0() from the verified HSKSwap mainnet pools and
// converts sqrtPriceX96 to a human price. Read-only eth_call: no funds,
// no signing, no live trading. Mainnet RPC is used for price reads because
// the pools live on mainnet (chain 177); no HSKSwap deployment has been
// found on testnet. Paper mode only — LIVE_TRADING stays off.
import { JsonRpcProvider, Contract } from 'ethers'
import { CHAIN, HSK_POOLS, HSK_TOKENS } from './config.js'

const PRICE_RPC_URL = process.env.HSK_PRICE_RPC_URL || CHAIN.mainnet.rpc
const provider = new JsonRpcProvider(PRICE_RPC_URL)

// slot0() -> (sqrtPriceX96, tick, observationIndex, observationCardinality,
// observationCardinalityNext, feeProtocol, unlocked)
const POOL_ABI = ['function slot0() view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)']

// Decimals of each token in the pools (verified on the explorer).
const DECIMALS = {
  [HSK_TOKENS.USDT.toLowerCase()]: 6,
  [HSK_TOKENS.WETH.toLowerCase()]: 18,
  [HSK_TOKENS.WBTC.toLowerCase()]: 8,
  [HSK_TOKENS.WHSK.toLowerCase()]: 18,
}

// sqrtPriceX96 -> price of token1 per token0, adjusted for decimals.
// price = (sqrtPriceX96 / 2^96)^2 * 10^(dec0 - dec1)
// BigInt keeps the ratio exact; converting to Number loses only ~1e-16
// relative precision, far below any signal threshold.
export function sqrtPriceX96ToPrice(sqrtPriceX96, token0, token1) {
  const num = sqrtPriceX96 * sqrtPriceX96
  const den = 2n ** 192n
  const dec0 = DECIMALS[token0.toLowerCase()]
  const dec1 = DECIMALS[token1.toLowerCase()]
  return (Number(num) / Number(den)) * 10 ** (dec0 - dec1)
}

export function poolPrice(sqrtPriceX96, tokenA, tokenB) {
  // token0 is the lower address; price returned is token1 per token0.
  const [token0, token1] = [tokenA, tokenB].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
  return { token0, token1, price: sqrtPriceX96ToPrice(sqrtPriceX96, token0, token1) }
}

async function readPoolPrice(poolAddress, tokenA, tokenB) {
  const pool = new Contract(poolAddress, POOL_ABI, provider)
  const slot0 = await pool.slot0()
  return poolPrice(slot0.sqrtPriceX96, tokenA, tokenB)
}

// Returns { 'HSK/USDT': usdtPerHsk, 'HSK/ETH': ethPerHsk, 'ETH/USDT': usdtPerEth, 'BTC/USDT': usdtPerBtc }
// HSK/USDT = USDT per WHSK (pool price). HSK/ETH = ETH per HSK = (USDT/HSK)/(USDT/ETH).
export async function fetchPoolPrices() {
  const [usdtWeth, usdtWbtc, usdtWhsk] = await Promise.all([
    readPoolPrice(HSK_POOLS['USDT/WETH'], HSK_TOKENS.USDT, HSK_TOKENS.WETH),
    readPoolPrice(HSK_POOLS['USDT/WBTC'], HSK_TOKENS.USDT, HSK_TOKENS.WBTC),
    readPoolPrice(HSK_POOLS['USDT/WHSK'], HSK_TOKENS.USDT, HSK_TOKENS.WHSK),
  ])
  const usdtPerEth = usdtWeth.price // token1 USDT per token0 WETH
  const usdtPerBtc = usdtWbtc.price
  const usdtPerHsk = usdtWhsk.price
  return {
    'HSK/USDT': usdtPerHsk,
    'HSK/ETH': usdtPerHsk / usdtPerEth,
    'ETH/USDT': usdtPerEth,
    'BTC/USDT': usdtPerBtc,
  }
}
