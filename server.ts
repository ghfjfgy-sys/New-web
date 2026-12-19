import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ChatTurnInput {
  role: 'user' | 'assistant';
  text: string;
}

interface CatalogSummaryItem {
  id: string;
  titleAr: string;
  titleEn: string;
  authorAr: string;
  category: string;
  price: number;
  pages: number;
  synopsisAr: string;
}

function extractThoughtText(summary: unknown): string {
  if (!Array.isArray(summary)) return '';
  return summary
    .filter(
      (part): part is { type?: string; text?: string } =>
        Boolean(part) && typeof part === 'object' && (part as { type?: string }).type === 'text',
    )
    .map((part) => part.text || '')
    .join('');
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
    );
    res.json({ ok: true, aiConfigured: hasKey });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY_MISSING',
        message:
          'مفتاح Gemini API غير مهيأ على بيئة الخادم حالياً. أضف GEMINI_API_KEY في لوحة Settings > Secrets لتشغيل المساعد الذكي.',
      });
      return;
    }

    const {
      message,
      history = [],
      selectedBook,
      catalog = [],
    }: {
      message?: string;
      history?: ChatTurnInput[];
      selectedBook?: CatalogSummaryItem | null;
      catalog?: CatalogSummaryItem[];
    } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'يرجى إدخال سؤالك الأدبي أولاً.',
      });
      return;
    }

    const catalogContext = catalog
      .slice(0, 12)
      .map(
        (b) =>
          `- [${b.id}] "${b.titleAr}" (${b.titleEn}) تأليف ${b.authorAr} | التصنيف: ${b.category} | السعر: $${b.price} | ${b.pages} صفحة | نبذة: ${b.synopsisAr}`,
      )
      .join('\n');

    const activeBookContext = selectedBook
      ? `الكتاب المعروض حالياً أمام العميل في منصة العرض ثلاثية الأبعاد (3D): "${selectedBook.titleAr}" (${selectedBook.titleEn}) للمؤلف ${selectedBook.authorAr} بسعر $${selectedBook.price}.`
      : '';

    const systemInstruction = `أنت "أمين مكتبة المدار الذكي"، مستشار أدبي وفلسفي ومعماري متخصص يعمل داخل متجر ومعرض كتب ثلاثي الأبعاد راقٍ (دار المدار).
أجب دائماً باللغة العربية الفصيحة الأنيقة والواضحة، مع تقديم ترشيحات دقيقة من كتالوج المتجر عند ملاءمتها، وتحليل معمق للأفكار والكتب عند الأسئلة الفلسفية أو التقنية المعقدة.
اعمل بعقلية بيئة التشغيل الحية (Runner Context) واربط تحليلك بتجربة المعاينة ثلاثية الأبعاد وتفضيلات القارئ.

${activeBookContext}

كتالوج المتجر المتاح حالياً:
${catalogContext}`;

    const historyPrompt =
      Array.isArray(history) && history.length > 0
        ? history
            .slice(-8)
            .map((turn) =>
              `${turn.role === 'user' ? 'القارئ' : 'المستشار'}: ${turn.text}`,
            )
            .join('\n') +
          `\nالقارئ: ${message.trim()}`
        : message.trim();

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const stream = await ai.interactions.create({
        model: 'gemini-helium',
        input: historyPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'high',
        },
        stream: true,
        store: false,
      });

      let fullThought = '';
      let emittedText = '';

      for await (const event of stream) {
        if (event.event_type === 'step.delta' && event.delta) {
          const delta = event.delta as {
            type?: string;
            text?: string;
            thought?: string;
            summary?: unknown;
          };
          if (delta.type === 'text' && delta.text) {
            emittedText += delta.text;
            sendEvent({ type: 'text', text: delta.text });
          } else if (delta.type === 'thought' && (delta.text || delta.thought)) {
            const t = delta.text || delta.thought || '';
            fullThought += t;
            sendEvent({ type: 'thought', text: t });
          } else if (delta.type === 'thought_summary') {
            const t =
              typeof delta.summary === 'string'
                ? delta.summary
                : extractThoughtText(delta.summary) || delta.text || '';
            if (t) {
              fullThought += t;
              sendEvent({ type: 'thought', text: t });
            }
          }
        } else if (event.event_type === 'interaction.completed' && event.interaction) {
          const steps = (
            event.interaction as {
              steps?: Array<{
                type?: string;
                summary?: unknown;
                content?: Array<{ type?: string; text?: string }>;
              }>;
            }
          ).steps || [];
          const collectedThought = steps
            .filter((s) => s.type === 'thought')
            .map((s) => extractThoughtText(s.summary))
            .filter(Boolean)
            .join('\n');
          if (collectedThought && collectedThought.length > fullThought.length) {
            sendEvent({ type: 'thought_full', text: collectedThought });
          }
          if (!emittedText) {
            const fallbackText = steps
              .filter((s) => s.type === 'model_output')
              .flatMap((s) => s.content || [])
              .filter((c) => c.type === 'text' && c.text)
              .map((c) => c.text || '')
              .join('');
            if (fallbackText) {
              sendEvent({ type: 'text', text: fallbackText });
            }
          }
        }
      }

      sendEvent({ type: 'done' });
      res.end();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      let friendly = `تعذر إتمام استعلام الذكاء الاصطناعي: ${msg}`;
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
        friendly =
          'مفتاح Gemini API غير صالح أو يفتقر إلى الصلاحية. يرجى التحقق من المفتاح في Settings > Secrets.';
      } else if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        friendly =
          'تم بلوغ حد الاستخدام المؤقت لواجهة Gemini API. يرجى المحاولة لاحقاً أو الترقية من Settings > Secrets.';
      }
      sendEvent({ type: 'error', message: friendly });
      res.end();
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Madar 3D Bookstore server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
