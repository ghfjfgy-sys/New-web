import React, { useEffect, useRef, useState } from 'react';
import { Brain, ChevronDown, ChevronUp, Send, Sparkles, X } from 'lucide-react';
import { BookItem } from '../types/bookstore';

interface AIConciergeDrawerProps {
  isOpen: boolean;
  books: BookItem[];
  selectedBook: BookItem | null;
  onClose: () => void;
  onSelectBookIn3D: (book: BookItem) => void;
}

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  thoughts?: string;
  isError?: boolean;
}

const SUGGESTED_PROMPTS = [
  'ساعدني في اختيار كتاب مميز من الكتالوج الحالي.',
  'اشرح لي الفكرة الجوهرية للكتاب المعروض حالياً أمامي في المنصة 3D.',
  'ما أفضل تصنيف يناسب قارئاً مهتماً بالتصميم والفلسفة؟',
];

export const AIConciergeDrawer: React.FC<AIConciergeDrawerProps> = ({
  isOpen,
  books,
  selectedBook,
  onClose,
  onSelectBookIn3D,
}) => {
  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: selectedBook
        ? `أهلاً بك في استوديو دار المدار. أنا مستشارك الأدبي المتصل مباشرة بمحرك التفكير العميق. يمكنك سؤالي عن الكتاب المعروض الآن («${selectedBook.titleAr}») أو طلب مقارنات وترشيحات من الكتالوج.`
        : 'أهلاً بك في استوديو دار المدار. أنا مستشارك الأدبي المتصل مباشرة بمحرك التفكير العميق وجاهز لمساعدتك في البحث الأدبي واقتراح القراءات.',
    },
  ]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streaming]);

  if (!isOpen) return null;

  const toggleThought = (id: string) => {
    setExpandedThoughts((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: AIMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      thoughts: '',
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setExpandedThoughts((prev) => ({ ...prev, [assistantId]: true }));
    setInput('');
    setStreaming(true);

    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          selectedBook: selectedBook
            ? {
                id: selectedBook.id,
                titleAr: selectedBook.titleAr,
                titleEn: selectedBook.titleEn,
                authorAr: selectedBook.authorAr,
                category: selectedBook.category,
                price: selectedBook.price,
                pages: selectedBook.pages,
                synopsisAr: selectedBook.synopsisAr,
              }
            : null,
          catalog: books.map((b) => ({
            id: b.id,
            titleAr: b.titleAr,
            titleEn: b.titleEn,
            authorAr: b.authorAr,
            category: b.category,
            price: b.price,
            pages: b.pages,
            synopsisAr: b.synopsisAr,
          })),
        }),
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(
          errJson.message || `خطأ من الخادم (${response.status})`,
        );
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('تعذر قراءة تدفق الاستجابة من الخادم.');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          try {
            const evt = JSON.parse(jsonStr) as {
              type: string;
              text?: string;
              message?: string;
            };
            if (evt.type === 'thought' && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, thoughts: (m.thoughts || '') + evt.text }
                    : m,
                ),
              );
            } else if (evt.type === 'thought_full' && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, thoughts: evt.text } : m,
                ),
              );
            } else if (evt.type === 'text' && evt.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? { ...m, text: m.text + evt.text }
                    : m,
                ),
              );
            } else if (evt.type === 'error') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        text: evt.message || 'حدث خطأ أثناء تشغيل الذكاء الاصطناعي.',
                        isError: true,
                      }
                    : m,
                ),
              );
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'تعذر الاتصال بخادم الذكاء الاصطناعي.';
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: msg, isError: true } : m,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" role="dialog" aria-modal="true">
      <div className="w-full max-w-xl bg-[#F7F5F0] dark:bg-[#161513] border-r border-stone-200 dark:border-stone-800 h-[100dvh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Brain className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
              مستشار القراءة · التفكير العميق
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate max-w-[260px] sm:max-w-none">
              {selectedBook ? `مرتبط بـ: ${selectedBook.titleAr}` : 'المستشار الأدبي العام'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5 sm:space-y-4 atelier-scroll">
          {messages.map((m) => {
            const matchedBooks =
              m.role === 'assistant' && !m.isError
                ? books.filter(
                    (b) =>
                      m.text.includes(b.titleAr) ||
                      m.text.includes(b.titleEn) ||
                      m.text.includes(b.id),
                  )
                : [];

            return (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.role === 'user' ? 'items-start' : 'items-end'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : m.isError
                      ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                      : 'bg-white dark:bg-[#1E1C19] border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100'
                  }`}
                >
                  {/* Thinking Trace Accordion */}
                  {m.role === 'assistant' && m.thoughts && (
                    <div className="mb-3 pb-2.5 border-b border-stone-200 dark:border-stone-700/70">
                      <button
                        type="button"
                        onClick={() => toggleThought(m.id)}
                        className="w-full flex items-center justify-between gap-2 text-xs font-medium text-amber-800 dark:text-amber-400 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5" />
                          مسار التفكير العميق (Thinking Trace)
                        </span>
                        {expandedThoughts[m.id] ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {expandedThoughts[m.id] && (
                        <div className="mt-2 p-2.5 rounded-lg bg-stone-50 dark:bg-[#141311] text-xs text-stone-600 dark:text-stone-400 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto atelier-scroll">
                          {m.thoughts}
                        </div>
                      )}
                    </div>
                  )}

                  {m.text ? (
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  ) : (
                    <span className="text-xs text-stone-500">
                      جارٍ التفكير العميق وصياغة التحليل...
                    </span>
                  )}

                  {/* Quick 3D Inspect buttons for referenced books */}
                  {matchedBooks.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800 flex flex-wrap gap-2">
                      {matchedBooks.slice(0, 3).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => {
                            onSelectBookIn3D(b);
                            onClose();
                          }}
                          className="px-2.5 py-1 text-xs font-medium bg-stone-100 dark:bg-stone-800 hover:bg-amber-800 hover:text-white rounded-md transition-colors cursor-pointer"
                        >
                          معاينة «{b.titleAr}» في 3D
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Suggested Prompts + Input */}
        <div className="p-3 sm:p-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] space-y-2.5 sm:space-y-3">
          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendPrompt(p)}
                  disabled={streaming}
                  className="text-right text-[11px] px-2.5 py-2 sm:py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-lg transition-colors cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={streaming}
              placeholder="اسأل المستشار الذكي عن الكتب..."
              className="flex-1 px-3.5 py-2.5 text-base sm:text-sm bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center p-2.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
              aria-label="إرسال"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
