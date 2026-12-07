// SUHROJON OILAVI — Telegram order relay. Never expose bot credentials in browser code.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const https = require('https');
const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const MAX_BODY = 20_000;
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml' };

function telegramSend(message) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ chat_id: CHAT_ID, text: message, disable_web_page_preview: true });
    const req = https.request({
      hostname: 'api.telegram.org', path: `/bot${TOKEN}/sendMessage`, method: 'POST',
      headers: { 'Content-Type':'application/json', 'Content-Length':Buffer.byteLength(body) }, timeout: 10000
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { const result = JSON.parse(data); result.ok ? resolve() : reject(new Error(result.description || 'Telegram API error')); }
        catch { reject(new Error('Invalid Telegram response')); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Telegram request timed out')));
    req.on('error', reject);
    req.end(body);
  });
}
function clean(value, max = 500) {
  return String(value ?? '').replace(/[<>]/g, '').trim().slice(0, max);
}
function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' });
  res.end(JSON.stringify(data));
}
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/health') return sendJson(res, 200, { ok:true, service:'Suhrojon Oilavi' });
  if (req.method === 'POST' && req.url === '/api/order') {
    if (!TOKEN || !CHAT_ID) return sendJson(res, 503, { ok:false, error:'Telegram ҳанӯз танзим нашудааст.' });
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > MAX_BODY) { req.destroy(); }
    });
    req.on('end', async () => {
      try {
        const order = JSON.parse(raw);
        const name = clean(order.name, 100), phone = clean(order.phone, 40), address = clean(order.address, 300);
        const comment = clean(order.comment, 500);
        if (!name || !phone || !address || !Array.isArray(order.items) || !order.items.length || order.items.length > 20)
          return sendJson(res, 400, { ok:false, error:'Маълумоти фармоиш нопурра аст.' });
        const items = order.items.map(item => clean(item, 160)).filter(Boolean);
        if (!items.length) return sendJson(res, 400, { ok:false, error:'Дар сабад маҳсулот нест.' });
        const delivery = clean(order.delivery || 'Нархи расонидан мувофиқа мешавад', 160);
        const message = `🍢 SUHROJON OILAVI — ФАРМОИШИ НАВ\n\n👤 Ном: ${name}\n📞 Телефон: ${phone}\n📍 Суроға: ${address}\n\n🛒 Фармоиш:\n${items.map(item => '• ' + item).join('\n')}\n\n🛵 ${delivery}\n💬 Шарҳ: ${comment || '—'}`;
        await telegramSend(message);
        return sendJson(res, 200, { ok:true });
      } catch (error) {
        console.error('Order delivery failed:', error.message);
        return sendJson(res, 502, { ok:false, error:'Фармоиш ба Telegram фиристода нашуд. Баъдтар такрор кунед.' });
      }
    });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { ok:false, error:'Method not allowed' });
  let pathname;
  try { pathname = decodeURIComponent((req.url || '/').split('?')[0]); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  const target = path.resolve(ROOT, '.' + (pathname === '/' ? '/index.html' : pathname));
  const relative = path.relative(ROOT, target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(target, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type':types[path.extname(target)] || 'application/octet-stream' });
    res.end(data);
  });
});
server.listen(PORT, () => console.log(`SUHROJON OILAVI running on port ${PORT}`));
