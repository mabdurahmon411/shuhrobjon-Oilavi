exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return { statusCode: 503, body: JSON.stringify({ ok: false, error: 'Telegram ҳанӯз танзим нашудааст.' }) };
  }
  try {
    const order = JSON.parse(event.body || '{}');
    const clean = (v, max = 500) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, max);
    const name = clean(order.name, 100);
    const phone = clean(order.phone, 40);
    const address = clean(order.address, 300);
    const comment = clean(order.comment, 500);
    if (!name || !phone || !address || !Array.isArray(order.items) || !order.items.length || order.items.length > 20) {
      return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'Маълумоти фармоиш нопурра аст.' }) };
    }
    const items = order.items.map(x => clean(x, 160)).filter(Boolean);
    if (!items.length) return { statusCode: 400, body: JSON.stringify({ ok: false, error: 'Дар сабад маҳсулот нест.' }) };
    const delivery = clean(order.delivery || 'Нархи расонидан мувофиқа мешавад', 160);
    const message = `🍢 SUHROJON OILAVI — ФАРМОИШИ НАВ\n\n👤 Ном: ${name}\n📞 Телефон: ${phone}\n📍 Суроға: ${address}\n\n🛒 Фармоиш:\n${items.map(x => '• ' + x).join('\n')}\n\n🛵 ${delivery}\n💬 Шарҳ: ${comment || '—'}`;
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true })
    });
    const result = await tg.json();
    if (!tg.ok || !result.ok) throw new Error(result.description || 'Telegram API error');
    return { statusCode: 200, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ok: true }) };
  } catch (err) {
    console.error('Telegram order error:', err.message);
    return { statusCode: 502, body: JSON.stringify({ ok: false, error: 'Фармоиш ба Telegram фиристода нашуд. Баъдтар такрор кунед.' }) };
  }
};
