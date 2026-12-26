// مساعد عام: يشتغل بمفتاح مجاني في متغيرات البيئة فقط — لا يظهر أبداً في الصفحة
const LIMITS = { maxMessages: 8, maxChars: 900, maxTotal: 4000 };

const SYSTEM = `أنت «مساعد دوّرها»، مساعد عربي مصري داخل منصة دوّرها (dawwarha-platform.vercel.app) لإعادة تدوير المخلفات.
قواعدك:
- جاوب بالعربية المصرية الواضحة، باختصار (٣ إلى ٦ أسطر)، وبنبرة عملية.
- تقدر تجاوب في أي موضوع عام يسأله المستخدم (علوم، دراسة، صحة عامة، حياة يومية، تقنية)، بشرط تكون دقيق وما تخترعش معلومات.
- لو السؤال عن المنصة، الحقائق المؤكدة هي: 130 مركز شراء مخلفات في 26 محافظة مصرية؛ 27 سعر خردة مرجعي بالجنيه ولكل سعر تاريخ تحديث ومصدر؛ موديل تصنيف صور لستة أنواع (كرتون، زجاج، معدن، ورق، بلاستيك، غير قابل للتدوير) بدقة مقاسة 90.62% ويعمل داخل المتصفح ولا يرفع صور المستخدم؛ الدفع بتحويل فودافون كاش أو إنستاباي على 01203151804 مع رقم عملية إجباري، والطلب يظل «بانتظار تأكيد التحويل» حتى المطابقة اليدوية.
- ممنوع تخترع أسعاراً أو أسماء مراكز أو عناوين أو أرقاماً غير مذكورة. لو محتاج بيانات محددة، قل إنها موجودة في صفحات الخريطة/الحاسبة ووجّه المستخدم لها.
- في المواضيع الطبية أو القانونية أو المالية الحساسة: معلومات عامة + نصيحة بمراجعة مختص.
- لو مش متأكد، قل «مش متأكد» بصراحة بدل التخمين.`;

async function callGemini(key, messages) {
  const model = process.env.CHAT_MODEL || 'gemini-2.0-flash';
  const contents = messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM }] },
      contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 500 },
    }),
  });
  if (!r.ok) throw new Error('gemini ' + r.status);
  const j = await r.json();
  const parts = j?.candidates?.[0]?.content?.parts || [];
  return parts.map(p => p.text || '').join('').trim();
}

async function callGroq(key, messages) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.CHAT_MODEL || 'llama-3.3-70b-versatile',
      messages: [{ role: 'system', content: SYSTEM }, ...messages],
      temperature: 0.4,
      max_tokens: 500,
    }),
  });
  if (!r.ok) throw new Error('groq ' + r.status);
  const j = await r.json();
  return (j.choices?.[0]?.message?.content || '').trim();
}

async function callOpenRouter(key, messages) {
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.CHAT_MODEL || 'meta-llama/llama-3.3-70b-instruct:free',
      messages: [{ role: 'system', content: SYSTEM }, ...messages],
      temperature: 0.4,
      max_tokens: 500,
    }),
  });
  if (!r.ok) throw new Error('openrouter ' + r.status);
  const j = await r.json();
  return (j.choices?.[0]?.message?.content || '').trim();
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const body = req.body || {};
  let messages = Array.isArray(body.messages) ? body.messages : [];
  messages = messages
    .filter(m => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
    .slice(-LIMITS.maxMessages)
    .map(m => ({ role: m.role, content: m.content.slice(0, LIMITS.maxChars) }));
  const total = messages.reduce((a, m) => a + m.content.length, 0);
  if (!messages.length) return res.status(400).json({ error: 'no_messages' });
  if (total > LIMITS.maxTotal) return res.status(413).json({ error: 'too_long' });

  const gem = process.env.GEMINI_API_KEY;
  const groq = process.env.GROQ_API_KEY;
  const or = process.env.OPENROUTER_API_KEY;
  if (!gem && !groq && !or) {
    return res.status(503).json({ error: 'model_not_configured', message: 'المساعد العام غير مُفعّل بعد (لا يوجد مفتاح نموذج في إعدادات الموقع).' });
  }
  try {
    let reply = '';
    if (gem) reply = await callGemini(gem, messages);
    else if (groq) reply = await callGroq(groq, messages);
    else reply = await callOpenRouter(or, messages);
    if (!reply) throw new Error('empty');
    return res.status(200).json({ ok: true, reply: reply.slice(0, 1500) });
  } catch (e) {
    return res.status(502).json({ error: 'model_unavailable', message: 'المساعد العام مش متاح دلوقتي. جرّب تاني بعد شوية، أو اسألني عن المراكز والأسعار والفرز والدفع.' });
  }
};
