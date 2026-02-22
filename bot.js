#!/usr/bin/env node
import 'dotenv/config';
import { ClobClient } from '@polymarket/clob-client';
import { ethers } from 'ethers';
import fetch from 'node-fetch';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const DATA_FILE = join(__dirname, 'trades.json');

// ============================================================
// CONFIGURATION
// ============================================================

const CONFIG = {
  // Risk controls
  MIN_SPREAD_PERCENT: parseFloat(process.env.MIN_SPREAD_PERCENT || '3'), // Min 3% profit
  MAX_POSITION_SIZE: parseFloat(process.env.MAX_POSITION_SIZE || '500'), // $500 max per trade
  MIN_LIQUIDITY: parseFloat(process.env.MIN_LIQUIDITY || '1000'), // Skip if <$1k liquidity
  
  // Scanning
  SCAN_INTERVAL_MS: parseInt(process.env.SCAN_INTERVAL_MS || '10000'), // 10 seconds
  
  // Polymarket API
  CHAIN_ID: process.env.CHAIN_ID || '137', // Polygon mainnet
  RPC_URL: process.env.RPC_URL || 'https://polygon-rpc.com',
  
  // Notifications
  NOTIFY_URL: process.env.NOTIFY_URL || null, // Webhook for alerts
  
  // API keys (required)
  PRIVATE_KEY: process.env.PRIVATE_KEY,
  POLYMARKET_API_KEY: process.env.POLYMARKET_API_KEY,
  POLYMARKET_SECRET: process.env.POLYMARKET_SECRET,
  POLYMARKET_PASSPHRASE: process.env.POLYMARKET_PASSPHRASE
};

// Validate required env vars
if (!CONFIG.PRIVATE_KEY) {
  console.error('❌ PRIVATE_KEY environment variable required');
  process.exit(1);
}

// ============================================================
// STATE
// ============================================================

const state = {
  running: true,
  trades: [],
  stats: {
    scans: 0,
    opportunities: 0,
    trades: 0,
    profit: 0,
    startTime: Date.now()
  }
};

// ============================================================
// POLYMARKET CLIENT
// ============================================================

let clobClient;
let wallet;

async function initializeClient() {
  try {
    wallet = new ethers.Wallet(CONFIG.PRIVATE_KEY);
    
    // Initialize CLOB client
    clobClient = new ClobClient(
      CONFIG.RPC_URL,
      CONFIG.CHAIN_ID,
      wallet,
      {
        apiKey: CONFIG.POLYMARKET_API_KEY,
        secret: CONFIG.POLYMARKET_SECRET,
        passphrase: CONFIG.POLYMARKET_PASSPHRASE
      }
    );
    
    console.log('✅ Polymarket client initialized');
    console.log(`📍 Wallet: ${wallet.address}`);
  } catch (err) {
    console.error('❌ Failed to initialize client:', err.message);
    process.exit(1);
  }
}

// ============================================================
// MARKET SCANNER
// ============================================================

async function getActiveMarkets() {
  try {
    // Fetch active markets from Polymarket API
    const response = await fetch('https://clob.polymarket.com/markets');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    const markets = await response.json();
    
    // Filter for active binary markets with decent volume
    return markets.filter(m => 
      m.active && 
      m.closed === false &&
      m.volume_24hr > CONFIG.MIN_LIQUIDITY
    );
  } catch (err) {
    console.error('❌ Failed to fetch markets:', err.message);
    return [];
  }
}

async function findArbitrageOpportunities() {
  const markets = await getActiveMarkets();
  const opportunities = [];
  
  for (const market of markets) {
    try {
      // Get orderbook for YES and NO
      const yesBook = await clobClient.getOrderBook(market.condition_id, 'YES');
      const noBook = await clobClient.getOrderBook(market.condition_id, 'NO');
      
      if (!yesBook?.asks?.length || !noBook?.asks?.length) continue;
      
      // Best ask prices (what we'd pay to buy)
      const yesBestAsk = parseFloat(yesBook.asks[0].price);
      const noBestAsk = parseFloat(noBook.asks[0].price);
      
      // Calculate total cost and profit
      const totalCost = yesBestAsk + noBestAsk;
      const profit = 1.0 - totalCost;
      const profitPercent = (profit / totalCost) * 100;
      
      // Check if opportunity meets criteria
      if (profitPercent >= CONFIG.MIN_SPREAD_PERCENT && totalCost < 1.0) {
        // Calculate position sizes based on available liquidity
        const yesLiquidity = parseFloat(yesBook.asks[0].size);
        const noLiquidity = parseFloat(noBook.asks[0].size);
        
        const maxSize = Math.min(
          CONFIG.MAX_POSITION_SIZE / totalCost,
          yesLiquidity,
          noLiquidity
        );
        
        if (maxSize * totalCost >= 10) { // Min $10 trade
          opportunities.push({
            market: market.question,
            conditionId: market.condition_id,
            yesPrice: yesBestAsk,
            noPrice: noBestAsk,
            totalCost,
            profit,
            profitPercent,
            size: Math.floor(maxSize * 100) / 100, // Round to 2 decimals
            potentialProfit: profit * maxSize
          });
        }
      }
    } catch (err) {
      // Skip market on error (likely no liquidity)
      continue;
    }
  }
  
  return opportunities.sort((a, b) => b.profitPercent - a.profitPercent);
}

// ============================================================
// TRADE EXECUTION
// ============================================================

async function executeTrade(opp) {
  console.log(`\n🎯 EXECUTING TRADE:`);
  console.log(`   Market: ${opp.market}`);
  console.log(`   Size: ${opp.size} contracts`);
  console.log(`   YES @ $${opp.yesPrice} + NO @ $${opp.noPrice}`);
  console.log(`   Total cost: $${opp.totalCost.toFixed(4)}`);
  console.log(`   Expected profit: $${opp.potentialProfit.toFixed(2)} (${opp.profitPercent.toFixed(2)}%)`);
  
  try {
    // Place YES order (FOK = Fill-Or-Kill for true arbitrage)
    const yesOrder = await clobClient.createOrder({
      tokenID: opp.conditionId,
      price: opp.yesPrice,
      side: 'BUY',
      size: opp.size,
      orderType: 'FOK'  // All-or-nothing execution
    });
    
    console.log(`✅ YES order placed: ${yesOrder.orderID}`);
    
    // Place NO order (FOK = Fill-Or-Kill for true arbitrage)
    const noOrder = await clobClient.createOrder({
      tokenID: opp.conditionId,
      price: opp.noPrice,
      side: 'BUY',
      size: opp.size,
      orderType: 'FOK'  // All-or-nothing execution
    });
    
    console.log(`✅ NO order placed: ${noOrder.orderID}`);
    
    // Record trade
    const trade = {
      timestamp: Date.now(),
      market: opp.market,
      size: opp.size,
      yesPrice: opp.yesPrice,
      noPrice: opp.noPrice,
      cost: opp.totalCost * opp.size,
      expectedProfit: opp.potentialProfit,
      yesOrderId: yesOrder.orderID,
      noOrderId: noOrder.orderID
    };
    
    state.trades.push(trade);
    state.stats.trades++;
    state.stats.profit += opp.potentialProfit;
    
    // Save state to disk
    await saveState();
    
    // Send notification
    await sendNotification(`✅ Arbitrage executed\n${opp.market}\nProfit: $${opp.potentialProfit.toFixed(2)} (${opp.profitPercent.toFixed(1)}%)`);
    
    return trade;
  } catch (err) {
    console.error(`❌ Trade execution failed:`, err.message);
    await sendNotification(`❌ Trade failed: ${err.message}`);
    return null;
  }
}

// ============================================================
// NOTIFICATIONS
// ============================================================

async function sendNotification(message) {
  if (!CONFIG.NOTIFY_URL) return;
  
  try {
    await fetch(CONFIG.NOTIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: message })
    });
  } catch (err) {
    console.error('Failed to send notification:', err.message);
  }
}

// ============================================================
// DATA PERSISTENCE
// ============================================================

async function saveState() {
  try {
    await fs.writeFile(DATA_FILE, JSON.stringify({
      trades: state.trades,
      stats: state.stats,
      lastUpdate: Date.now()
    }, null, 2));
  } catch (err) {
    console.error('Failed to save state:', err.message);
  }
}

async function loadState() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    const saved = JSON.parse(data);
    state.trades = saved.trades || [];
    state.stats = { ...state.stats, ...saved.stats };
    console.log(`✅ Loaded ${state.trades.length} previous trades`);
  } catch {
    // No saved state, start fresh
  }
}

// ============================================================
// MAIN LOOP
// ============================================================

async function scan() {
  state.stats.scans++;
  
  const opportunities = await findArbitrageOpportunities();
  
  if (opportunities.length > 0) {
    console.log(`\n📊 Found ${opportunities.length} arbitrage opportunities:`);
    
    opportunities.slice(0, 5).forEach((opp, i) => {
      console.log(`   ${i + 1}. ${opp.market.substring(0, 60)}...`);
      console.log(`      Spread: ${opp.profitPercent.toFixed(2)}% | Profit: $${opp.potentialProfit.toFixed(2)}`);
    });
    
    state.stats.opportunities += opportunities.length;
    
    // Execute best opportunity
    const best = opportunities[0];
    await executeTrade(best);
  } else {
    console.log(`⏳ [Scan #${state.stats.scans}] No opportunities found (checked ${state.stats.scans} times)`);
  }
}

async function runBot() {
  console.log('\n🤖 Polymarket Arbitrage Bot Starting...\n');
  console.log('⚙️  Configuration:');
  console.log(`   Min spread: ${CONFIG.MIN_SPREAD_PERCENT}%`);
  console.log(`   Max position: $${CONFIG.MAX_POSITION_SIZE}`);
  console.log(`   Scan interval: ${CONFIG.SCAN_INTERVAL_MS / 1000}s`);
  console.log(`   Notifications: ${CONFIG.NOTIFY_URL ? 'Enabled' : 'Disabled'}\n`);
  
  await loadState();
  await initializeClient();
  
  console.log('🔍 Starting market scanner...\n');
  
  // Main scan loop
  while (state.running) {
    try {
      await scan();
    } catch (err) {
      console.error('❌ Scan error:', err.message);
      await sendNotification(`⚠️ Bot error: ${err.message}`);
    }
    
    // Wait before next scan
    await new Promise(resolve => setTimeout(resolve, CONFIG.SCAN_INTERVAL_MS));
  }
}

// ============================================================
// STARTUP
// ============================================================

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n🛑 Shutting down...');
  state.running = false;
  
  const runtime = (Date.now() - state.stats.startTime) / 1000 / 60;
  console.log('\n📊 Session Stats:');
  console.log(`   Runtime: ${runtime.toFixed(1)} minutes`);
  console.log(`   Scans: ${state.stats.scans}`);
  console.log(`   Opportunities: ${state.stats.opportunities}`);
  console.log(`   Trades executed: ${state.stats.trades}`);
  console.log(`   Total profit: $${state.stats.profit.toFixed(2)}`);
  
  process.exit(0);
});

// Start the bot
runBot().catch(err => {
  console.error('❌ Bot crashed:', err);
  process.exit(1);
});
