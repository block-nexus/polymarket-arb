# Setup Guide - Polymarket Arbitrage Bot

Step-by-step instructions to get the bot running.

## Prerequisites

- Node.js 18+ installed
- Polymarket account with API access
- Polygon (MATIC) wallet funded with USDC
- Basic command line knowledge

## Step 1: Get Polymarket API Credentials

1. **Create Polymarket account:**
   - Go to https://polymarket.com
   - Sign up / log in with email or wallet

2. **Get API credentials:**
   - Go to Settings → API
   - Click "Create API Key"
   - Save these securely:
     - API Key
     - Secret
     - Passphrase

3. **Fund your wallet:**
   - You'll need USDC on Polygon
   - Bridge USDC from Ethereum or buy directly
   - Recommended starting amount: $5,000-10,000

## Step 2: Get Your Private Key

Your Ethereum private key is needed for signing transactions.

**Option A: Export from MetaMask**
1. Open MetaMask
2. Click account menu → Account Details
3. Click "Show private key"
4. Enter password
5. Copy the private key (64 hex characters)

**Option B: Create new wallet**
```bash
# Using ethers.js
npx ethers-cli generate
# Save the private key somewhere secure
```

⚠️ **NEVER share your private key with anyone!**

## Step 3: Install the Bot

```bash
# Navigate to project directory
cd polymarket-arb

# Install dependencies
npm install

# Should see output like:
# added 45 packages in 3s
```

## Step 4: Configure Environment

```bash
# Copy the example env file
cp .env.example .env

# Edit with your favorite editor
nano .env
# or
code .env
# or
vim .env
```

Fill in your credentials:

```env
# REQUIRED - Your Polymarket API credentials
PRIVATE_KEY=0x1234567890abcdef...  # Your wallet private key (64 chars)
POLYMARKET_API_KEY=abc123...        # From Polymarket settings
POLYMARKET_SECRET=xyz789...         # From Polymarket settings
POLYMARKET_PASSPHRASE=mypassphrase  # From Polymarket settings

# OPTIONAL - Adjust risk settings
MIN_SPREAD_PERCENT=3        # Only trade if profit ≥ 3%
MAX_POSITION_SIZE=500       # Max $500 per trade
MIN_LIQUIDITY=1000          # Skip markets with <$1k volume
SCAN_INTERVAL_MS=10000      # Scan every 10 seconds
```

## Step 5: Test Run

Before running 24/7, do a test:

```bash
# Dry run (test mode - won't execute trades)
# TODO: Add --dry-run flag to bot.js

# Live run with output
npm start

# You should see:
# 🤖 Polymarket Arbitrage Bot Starting...
# ✅ Polymarket client initialized
# 📍 Wallet: 0xYourAddress...
# 🔍 Starting market scanner...
```

**Watch for:**
- ✅ Client initialized successfully
- ✅ Scanning markets
- 📊 Finding opportunities (if any exist)
- ❌ Any error messages

**If you see errors:**
- "Invalid API key" → Check your `.env` credentials
- "Insufficient balance" → Fund your wallet with USDC
- "Network error" → Check internet connection

## Step 6: Run 24/7

### Option A: Local with PM2

```bash
# Install PM2 (process manager)
npm install -g pm2

# Start bot
pm2 start bot.js --name polymarket-arb

# View logs
pm2 logs polymarket-arb

# Make it auto-start on reboot
pm2 startup
pm2 save

# Useful commands:
pm2 status           # Check if running
pm2 restart polymarket-arb
pm2 stop polymarket-arb
pm2 delete polymarket-arb
```

### Option B: Railway (Cloud)

1. **Create Railway account:**
   - Go to https://railway.app
   - Sign up with GitHub

2. **Create new project:**
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Choose this repository
   - Or use "Empty Project" and connect manually

3. **Set environment variables:**
   - In Railway dashboard → Variables tab
   - Add all variables from your `.env` file
   - Click "Add Variable" for each one

4. **Deploy:**
   - Railway auto-builds and starts the bot
   - Check logs in Railway dashboard
   - Bot runs 24/7 automatically

**Railway advantages:**
- Always online
- Auto-restarts on crash
- Easy monitoring
- No local computer needed

**Cost:** ~$5-10/month

## Step 7: Monitor Performance

### Web Dashboard

```bash
# Start dashboard (separate terminal)
node dashboard.js

# Open browser to:
# http://localhost:3000
```

Shows:
- Total profit
- Trade count
- Recent trades
- Success rate

### Logs

```bash
# If using PM2:
pm2 logs polymarket-arb

# If running directly:
# Already visible in terminal
```

### Notifications

To get alerts via Signal/Telegram:

1. Set up OpenClaw webhook (if you have it)
2. Add to `.env`:
   ```
   NOTIFY_URL=https://your-openclaw-instance/webhook
   ```
3. Restart bot

You'll get alerts for:
- Every trade executed
- Errors
- Daily summaries

## Troubleshooting

### "No opportunities found" for hours

**This is normal!** Markets can be efficient for long periods.

Try:
- Lower `MIN_SPREAD_PERCENT` to 2% or 1.5%
- Increase scan frequency (`SCAN_INTERVAL_MS=5000`)
- Wait for market volatility (elections, major events)

### Orders failing

Check:
- Wallet has enough USDC balance
- API credentials are correct
- Wallet approved USDC spending on Polymarket

### High gas fees

Polygon gas is usually $0.01-0.10. If higher:
- Use better RPC endpoint (Alchemy, Infura)
- Reduce scan frequency

### Bot crashes

If using PM2:
```bash
pm2 logs polymarket-arb --err  # Check error logs
```

Common causes:
- Network timeout → Will auto-restart
- API rate limit → Increase `SCAN_INTERVAL_MS`
- Out of memory → Restart bot daily with cron

## Security Checklist

✅ **Never commit `.env` to git**  
✅ **Store private key securely (password manager)**  
✅ **Use separate wallet for bot (not your main holdings)**  
✅ **Start with small capital ($5k-10k)**  
✅ **Enable 2FA on Polymarket account**  
✅ **Monitor bot regularly (at least daily)**  
✅ **Set position limits you're comfortable with**

## Next Steps

Once running successfully:

1. **Monitor for 1 week** - Track actual performance vs expectations
2. **Analyze results** - Which markets are profitable? What spreads work?
3. **Optimize settings** - Adjust `MIN_SPREAD_PERCENT` based on results
4. **Scale gradually** - If profitable, increase `MAX_POSITION_SIZE`
5. **Add features** - Cross-platform arb, better execution, ML predictions

## Support

Questions? Issues?

- Check logs first (`pm2 logs` or terminal output)
- Review README.md for common issues
- Open issue on GitHub
- Contact: Block Nexus Labs

---

**Happy arbing! 🤖💰**
