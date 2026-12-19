import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Lock, MessageCircle, Send, User as UserIcon, X } from 'lucide-react';
import {
  ensureConversationExists,
  sendPrivateChatMessage,
  subscribeToAllConversations,
  subscribeToConversationMessages,
} from '../services/firestoreService';
import { BookItem, ChatMessage, ChatThread, UserAccount } from '../types/bookstore';

interface PrivateChatDrawerProps {
  isOpen: boolean;
  user: UserAccount | null;
  books: BookItem[];
  contextBook: BookItem | null;
  initialCustomerId?: string;
  onClose: () => void;
  onSignIn: () => void;
}

export const PrivateChatDrawer: React.FC<PrivateChatDrawerProps> = ({
  isOpen,
  user,
  books,
  contextBook,
  initialCustomerId,
  onClose,
  onSignIn,
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<string>('');
  const [convReady, setConvReady] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [attachedBookId, setAttachedBookId] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (contextBook) setAttachedBookId(contextBook.id);
  }, [contextBook]);

  useEffect(() => {
    if (initialCustomerId && user?.role === 'admin') {
      setActiveCustomerId(initialCustomerId);
    }
  }, [initialCustomerId, user?.role]);

  useEffect(() => {
    if (!isOpen || !user) {
      setConvReady(false);
      return;
    }
    if (user.role === 'admin') {
      setConvReady(true);
      const unsub = subscribeToAllConversations((list) => {
        setThreads(list);
        if (!activeCustomerId && list.length > 0) {
          setActiveCustomerId(list[0].customerId);
        }
      });
      return () => unsub();
    } else {
      let cancelled = false;
      setConvReady(false);
      setActiveCustomerId(user.uid);
      ensureConversationExists(user)
        .then(() => {
          if (!cancelled) setConvReady(true);
        })
        .catch(() => {
          if (!cancelled) setErrorMsg('تعذر تهيئة قناة المحادثة الخاصة.');
        });
      return () => {
        cancelled = true;
      };
    }
  }, [isOpen, user?.uid, user?.role]);

  useEffect(() => {
    if (!isOpen || !user || !activeCustomerId || !convReady) return;
    const unsub = subscribeToConversationMessages(activeCustomerId, setMessages);
    return () => unsub();
  }, [isOpen, user?.uid, activeCustomerId, convReady]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeCustomerId || !draft.trim()) return;
    setSending(true);
    setErrorMsg('');
    try {
      await sendPrivateChatMessage({
        customerId: activeCustomerId,
        sender: user,
        senderRole: user.role === 'admin' ? 'admin' : 'customer',
        text: draft,
        bookRefId: attachedBookId,
      });
      setDraft('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-[#F7F5F0] dark:bg-[#161513] border-r border-stone-200 dark:border-stone-800 h-[100dvh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
              {user?.role === 'admin'
                ? 'صندوق رسائل العملاء الخاص'
                : 'دردشة خاصة مع مالك المكتبة'}
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              محادثة سرية مباشرة ومحمية بقواعد الأمان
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

        {!user ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <MessageCircle className="w-10 h-10 text-amber-700 dark:text-amber-500 mb-3" />
            <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 mb-2">
              تواصل مباشرة مع إدارة المتجر
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-400 mb-6 max-w-sm">
              سجّل الدخول بحساب Google لبدء محادثة خاصة ومؤمنة للاستفسار عن الطبعات الخاصة أو الطلبات.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 text-sm font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer"
            >
              تسجيل الدخول عبر Google
            </button>
          </div>
        ) : (
          <>
            {/* Admin Inbox Selector if Store Owner */}
            {user.role === 'admin' && (
              <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 bg-stone-100/70 dark:bg-[#1C1A17] flex items-center gap-2 overflow-x-auto">
                {threads.length === 0 ? (
                  <span className="text-xs text-stone-500">لا توجد محادثات عملاء بعد.</span>
                ) : (
                  threads.map((t) => (
                    <button
                      key={t.customerId}
                      type="button"
                      onClick={() => setActiveCustomerId(t.customerId)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
                        activeCustomerId === t.customerId
                          ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 border-stone-900'
                          : 'bg-white dark:bg-[#161513] text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {t.customerPhoto ? (
                        <img
                          src={t.customerPhoto}
                          alt={t.customerName}
                          className="w-4 h-4 rounded-full object-cover"
                        />
                      ) : (
                        <UserIcon className="w-3.5 h-3.5" />
                      )}
                      <span>{t.customerName}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Messages Timeline */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3 atelier-scroll">
              {messages.length === 0 ? (
                <div className="text-center py-12 text-sm text-stone-500 dark:text-stone-400">
                  ابدأ المحادثة الآن — تصلك الإجابات هنا مباشرة وبشكل خاص.
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = m.senderId === user.uid;
                  const refBook = m.bookRefId
                    ? books.find((b) => b.id === m.bookRefId)
                    : null;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                          isMine
                            ? 'bg-amber-800 text-white'
                            : 'bg-white dark:bg-[#221F1C] border border-stone-200 dark:border-stone-800 text-stone-900 dark:text-stone-100'
                        }`}
                      >
                        <div className="text-[11px] opacity-75 mb-1">
                          {m.senderName} · {m.senderRole === 'admin' ? 'مالك المكتبة' : 'عميل'}
                        </div>
                        {refBook && (
                          <div className="mb-1.5 text-[11px] opacity-90 flex items-center gap-1 border-b border-current/20 pb-1">
                            <BookOpen className="w-3 h-3" />
                            <span>بخصوص: {refBook.titleAr}</span>
                          </div>
                        )}
                        <p>{m.text}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="p-3 sm:p-4 border-t border-stone-200 dark:border-stone-800 bg-white dark:bg-[#1A1816] space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <label className="text-xs text-stone-500 whitespace-nowrap">ربط بكتاب:</label>
                <select
                  value={attachedBookId}
                  onChange={(e) => setAttachedBookId(e.target.value)}
                  className="flex-1 text-base sm:text-xs px-2.5 py-1.5 bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-800 dark:text-stone-200"
                >
                  <option value="">بدون تحديد كتاب</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.titleAr}
                    </option>
                  ))}
                </select>
              </div>
              {errorMsg && (
                <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="اكتب رسالتك الخاصة هنا..."
                  className="flex-1 px-3.5 py-2.5 text-base sm:text-sm bg-stone-50 dark:bg-[#121110] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim() || !activeCustomerId}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center p-2.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
                  aria-label="إرسال"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
