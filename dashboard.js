#!/usr/bin/env node
import express from 'express';
import { promises as fs } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.DASHBOARD_PORT || 3000;
const DATA_FILE = join(__dirname, 'trades.json');

// Read trades data
async function getTrades() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { trades: [], stats: {} };
  }
}

// Simple dashboard HTML
app.get('/', async (req, res) => {
  const data = await getTrades();
  const trades = data.trades || [];
  const stats = data.stats || {};
  
  const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Polymarket Arb Bot Dashboard</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      background: #0a0e27;
      color: #fff;
      padding: 20px;
    }
    .container { max-width: 1200px; margin: 0 auto; }
    h1 { margin-bottom: 30px; font-size: 32px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 40px;
    }
    .stat-card {
      background: linear-gradient(135deg, #1e2139 0%, #252945 100%);
      border-radius: 12px;
      padding: 20px;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .stat-label {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #8b92b0;
      margin-bottom: 8px;
    }
    .stat-value {
      font-size: 28px;
      font-weight: 700;
      color: #5dfdcb;
    }
    .trades {
      background: #1e2139;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(255,255,255,0.1);
    }
    .trades-header {
      background: #252945;
      padding: 20px;
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }
    .trades-header h2 {
      font-size: 18px;
      font-weight: 600;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 16px 20px;
      text-align: left;
      border-bottom: 1px solid rgba(255,255,255,0.05);
    }
    th {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #8b92b0;
      font-weight: 600;
    }
    td {
      font-size: 14px;
    }
    .profit { color: #5dfdcb; font-weight: 600; }
    .market-name {
      max-width: 400px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .empty {
      text-align: center;
      padding: 60px 20px;
      color: #8b92b0;
    }
    .refresh {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: #5dfdcb;
      color: #0a0e27;
      border: none;
      padding: 12px 24px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(93, 253, 203, 0.3);
    }
    .refresh:hover {
      background: #4ee3b7;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🤖 Polymarket Arb Bot</h1>
    
    <div class="stats">
      <div class="stat-card">
        <div class="stat-label">Total Profit</div>
        <div class="stat-value">$${(stats.profit || 0).toFixed(2)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Trades Executed</div>
        <div class="stat-value">${stats.trades || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Opportunities Found</div>
        <div class="stat-value">${stats.opportunities || 0}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Market Scans</div>
        <div class="stat-value">${stats.scans || 0}</div>
      </div>
    </div>
    
    <div class="trades">
      <div class="trades-header">
        <h2>Recent Trades</h2>
      </div>
      ${trades.length === 0 ? `
        <div class="empty">
          <p>No trades yet. Bot is scanning for opportunities...</p>
        </div>
      ` : `
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Market</th>
              <th>Size</th>
              <th>YES</th>
              <th>NO</th>
              <th>Total Cost</th>
              <th>Profit</th>
            </tr>
          </thead>
          <tbody>
            ${trades.slice(-20).reverse().map(t => `
              <tr>
                <td>${new Date(t.timestamp).toLocaleString()}</td>
                <td class="market-name" title="${t.market}">${t.market}</td>
                <td>${t.size}</td>
                <td>$${t.yesPrice.toFixed(4)}</td>
                <td>$${t.noPrice.toFixed(4)}</td>
                <td>$${t.cost.toFixed(2)}</td>
                <td class="profit">+$${t.expectedProfit.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `}
    </div>
  </div>
  
  <button class="refresh" onclick="location.reload()">Refresh</button>
  
  <script>
    // Auto-refresh every 30 seconds
    setTimeout(() => location.reload(), 30000);
  </script>
</body>
</html>
  `;
  
  res.send(html);
});

// API endpoint for stats
app.get('/api/stats', async (req, res) => {
  const data = await getTrades();
  res.json(data);
});

app.listen(PORT, () => {
  console.log(`📊 Dashboard running at http://localhost:${PORT}`);
});
