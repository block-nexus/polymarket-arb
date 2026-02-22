# Polymarket Arbitrage Bot 🤖💰

Automatically profit from prediction market inefficiencies by buying both YES and NO when the total cost is less than $1.00.

## How It Works

1. **Scans** all active Polymarket markets every 10 seconds
2. **Identifies** opportunities where YES price + NO price < $1.00
3. **Calculates** expected profit after fees
4. **Executes** both trades simultaneously when spread ≥ 3%
5. **Locks in profit** guaranteed at market settlement

**Example:**
- YES trading at $0.45
- NO trading at $0.48
- Total cost: $0.93
- **Profit at settlement: $0.07 (7.5%)**

## Quick Start

### 1. Get Polymarket API Credentials

1. Go to https://polymarket.com/settings/api
2. Create API credentials (API Key, Secret, Passphrase)
3. Fund your Polygon wallet with USDC

### 2. Install & Configure

```bash
# Clone/navigate to project
cd polymarket-arb

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your credentials
nano .env  # or use your editor
```

### 3. Run the Bot

```bash
# Test run (with live output)
npm start

# Production (with PM2 for auto-restart)
npm install -g pm2
pm2 start bot.js --name polymarket-arb
pm2 logs polymarket-arb
```

## Configuration

Edit `.env` to customize:

| Variable | Default | Description |
|----------|---------|-------------|
| `MIN_SPREAD_PERCENT` | 3 | Minimum profit % to execute trade |
| `MAX_POSITION_SIZE` | 500 | Maximum $ per trade |
| `MIN_LIQUIDITY` | 1000 | Skip markets with low volume |
| `SCAN_INTERVAL_MS` | 10000 | Time between scans (milliseconds) |
| `NOTIFY_URL` | null | Webhook for trade notifications |

## Risk Controls

Built-in safety features:

✅ **Position limits** - Never risk more than `MAX_POSITION_SIZE` per trade  
✅ **Spread threshold** - Only trades with ≥3% profit margin  
✅ **Liquidity checks** - Skips thin markets to avoid slippage  
✅ **Simultaneous execution** - Both YES + NO orders placed together  
✅ **Error handling** - Graceful failures with notifications

## Monitoring

The bot logs all activity:

```
🔍 Starting market scanner...

📊 Found 3 arbitrage opportunities:
   1. Will Bitcoin hit $100k by March?
      Spread: 4.2% | Profit: $21.50
   
🎯 EXECUTING TRADE:
   Market: Will Bitcoin hit $100k by March?
   Size: 500 contracts
   YES @ $0.46 + NO @ $0.50
   Total cost: $0.9600
   Expected profit: $21.50 (4.2%)
   
✅ YES order placed: 0x1234...
✅ NO order placed: 0x5678...
```

## Deployment (24/7)

### Railway

1. Create new project on Railway
2. Add this repo
3. Set environment variables in Railway dashboard
4. Deploy!

Railway will auto-start the bot and keep it running 24/7.

### Local (with PM2)

```bash
pm2 start bot.js --name polymarket-arb
pm2 startup  # Enable auto-start on reboot
pm2 save
```

## Notifications

To receive alerts via Signal/Telegram through OpenClaw:

1. Set up OpenClaw message webhook
2. Add webhook URL to `.env`:
   ```
   NOTIFY_URL=https://your-openclaw-instance/api/webhook
   ```
3. Bot will send alerts on:
   - Trade executions
   - Errors
   - Daily P&L summaries

## Capital Recommendations

**Start small, scale smart:**

| Capital | Position Size | Est. Daily Trades | Est. Monthly Profit |
|---------|---------------|-------------------|---------------------|
| $5,000 | $250 | 3-5 | $150-500 |
| $10,000 | $500 | 5-10 | $500-1,500 |
| $25,000 | $1,000 | 10-20 | $1,500-5,000 |
| $50,000+ | $2,500 | 20-40 | $5,000-15,000 |

*Estimates assume 2-4% average spread, 3-10 opportunities/day. YMMV.*

## Fees & Costs

**Polymarket fees:**
- Trading fee: ~2% per side
- Gas fees: $0.01-0.10 per transaction (Polygon)
- Settlement: Free (automatic)

**Net profit example:**
- Spread: 5% ($50 on $1,000 position)
- Fees: 2% × 2 sides = 4% ($40)
- Gas: ~$0.20
- **Net profit: $9.80 (0.98%)**

Still profitable, but tighter margins than pure spread.

## Safety Notes

⚠️ **This is real money trading** - Start with capital you can afford to lose  
⚠️ **Market risk** - Rare edge cases (market cancellation, oracle issues)  
⚠️ **Execution risk** - Prices can move between scanning and order placement  
⚠️ **API limits** - Polymarket may rate-limit aggressive scanning  
⚠️ **Competition** - Other bots are hunting the same opportunities

## Troubleshooting

**Bot not finding opportunities?**
- Markets might be efficient right now
- Lower `MIN_SPREAD_PERCENT` to 2% or 1%
- Check Polymarket is operating normally

**Orders failing?**
- Insufficient USDC balance
- Check API credentials
- Verify wallet has approved USDC spending

**High gas fees?**
- Use faster RPC endpoint (Alchemy, Infura)
- Increase `SCAN_INTERVAL_MS` to reduce transaction frequency

## License

MIT - Use at your own risk. No warranties.

---

**Built with:**
- [@polymarket/clob-client](https://github.com/Polymarket/clob-client) - Polymarket SDK
- [ethers.js](https://docs.ethers.org/) - Ethereum interactions
- Node.js 18+

For questions or support: Open an issue or contact Block Nexus Labs
