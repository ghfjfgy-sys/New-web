import React, { useEffect, useState } from 'react';
import {
  BookCheck,
  BookPlus,
  Brain,
  Crown,
  MessageSquare,
  PackageCheck,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import {
  addBookComment,
  deleteBookComment,
  subscribeToBookComments,
} from '../services/firestoreService';
import { BookComment, UserAccount } from '../types/bookstore';

interface StorefrontLoungeProps {
  user: UserAccount | null;
  booksCount: number;
  onSignIn: () => void;
  onOpenChat: () => void;
  onOpenAI: () => void;
  onOpenAdminStudio?: () => void;
}

const STOREFRONT_THREAD_ID = 'storefront';

export const StorefrontLounge: React.FC<StorefrontLoungeProps> = ({
  user,
  booksCount,
  onSignIn,
  onOpenChat,
  onOpenAI,
  onOpenAdminStudio,
}) => {
  const [comments, setComments] = useState<BookComment[]>([]);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsub = subscribeToBookComments(STOREFRONT_THREAD_ID, setComments);
    return () => unsub();
  }, []);

  const isAdmin = user?.role === 'admin';

  const avgRating =
    comments.length > 0
      ? (
          comments.reduce((sum, c) => sum + Number(c.rating || 5), 0) /
          comments.length
        ).toFixed(1)
      : '5.0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !body.trim()) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await addBookComment(
        user,
        STOREFRONT_THREAD_ID,
        rating,
        body,
        'مجلس دار المدار',
      );
      setBody('');
      setRating(5);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر نشر التعليق حالياً.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="community"
      className="max-w-[1320px] mx-auto px-4 md:px-8 pb-16 md:pb-20"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-8 items-stretch">
        {/* Right Column: Owner Direct Trust & Conversion Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl p-5 md:p-8 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-stone-800">
              <div>
                <p className="text-xs text-amber-800 dark:text-amber-400 font-medium mb-1">
                  بإدارة المالك مباشرة · اقتناء موثوق
                </p>
                <h2 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-stone-100">
                  لماذا تشتري من دار المدار؟
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-amber-400 shrink-0">
                <Crown className="w-4 h-4" />
                إشراف مباشر
              </span>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 leading-relaxed">
              لا تتعامل هنا مع متجر آلي صامت؛ كل كتاب يُفحص ويُنتقى بعناية من مالك المكتبة مع إمكانية المعاينة ثلاثية الأبعاد، وطلب طبعات خاصة، والمحادثة الفورية قبل الشراء وبعده.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5 pt-1">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                    ضمان الأصالة وجودة التجليد
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    نسخ أصلية مفحوصة يدوياً مع تغليف يحمي الكعب والزوايا أثناء الشحن.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MessageSquare className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                    دردشة خاصة وطلبات مخصصة
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    تبحث عن عنوان غير موجود؟ راسل المالك خاصاً لتوفيره وحجزه لك.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <PackageCheck className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                    متابعة الطلب وإشعارات الجرس
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    يصل إشعار فوري عند تأكيد طلبك، شحنه، أو رد المالك على رسالتك.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <BookCheck className="w-4 h-4 text-amber-800 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                    كتالوج حي متجدد ({booksCount} إصدارات)
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    تُضاف الإصدارات الجديدة لحظياً لتظهر أمامك في المنصة ثلاثية الأبعاد.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 mt-6 border-t border-stone-200 dark:border-stone-800 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenChat}
              className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              تواصل مع المالك خاصاً
            </button>
            <button
              type="button"
              onClick={onOpenAI}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Brain className="w-4 h-4" />
              المستشار
            </button>
            {isAdmin && onOpenAdminStudio ? (
              <button
                type="button"
                onClick={onOpenAdminStudio}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold bg-amber-950 text-amber-100 border border-amber-700/60 hover:bg-amber-900 rounded-lg transition-colors cursor-pointer"
              >
                <BookPlus className="w-4 h-4 text-amber-400" />
                إضافة ونشر كتاب من لوحة المالك
              </button>
            ) : !user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-amber-700/40 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                هل أنت مالك المكتبة؟ سجّل الدخول عبر Google للنشر
              </button>
            ) : null}
          </div>
        </div>

        {/* Left Column: Live Public Storefront Comments & Ratings */}
        <div className="lg:col-span-7 bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl p-5 md:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-200 dark:border-stone-800 mb-5">
              <div>
                <h2 className="text-xl md:text-2xl font-bold text-stone-900 dark:text-stone-100">
                  مجلس القراء والتعليقات المباشرة
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  شارك رأيك، اطرح استفسارك العام للمالك، أو اقرأ انطباعات الزوار
                </p>
              </div>
              <div className="text-left">
                <div className="flex items-center gap-1.5 text-sm font-bold text-stone-900 dark:text-stone-100 font-mono-tabular">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  <span>{avgRating}</span>
                  <span className="text-xs font-normal text-stone-500">
                    ({comments.length})
                  </span>
                </div>
              </div>
            </div>

            {/* Comment Composer */}
            {user ? (
              <form
                onSubmit={handleSubmit}
                className="mb-6 bg-[#F7F5F0] dark:bg-[#131210] border border-stone-200 dark:border-stone-800 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <UserIcon className="w-5 h-5 text-stone-400 shrink-0" />
                    )}
                    <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate">
                      {user.displayName}
                    </span>
                    {isAdmin && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                        <Crown className="w-3 h-3" />
                        مالك المكتبة
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        aria-label={`تقييم ${n}`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            n <= rating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-stone-300 dark:text-stone-700'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={2}
                  maxLength={1000}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder={
                    isAdmin
                      ? 'اكتب رسالة ترحيب أو رداً للزوار والقراء...'
                      : 'اكتب تعليقك، سؤالك عن كتاب تبحث عنه، أو تجربتك مع دار المدار...'
                  }
                  className="w-full px-3 py-2.5 text-base sm:text-sm bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-lg text-stone-900 dark:text-stone-100"
                />

                {errorMsg && (
                  <p className="text-xs text-red-600 dark:text-red-400">
                    {errorMsg}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    يصل إشعار فوري للمالك فور نشر تعليقك
                  </span>
                  <button
                    type="submit"
                    disabled={submitting || !body.trim()}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-amber-800 dark:hover:bg-amber-400 rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? 'جارٍ النشر...' : 'نشر التعليق'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mb-6 bg-[#F7F5F0] dark:bg-[#131210] border border-stone-200 dark:border-stone-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                    هل ترغب في ترك تعليق أو سؤال للمالك؟
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    سجّل الدخول بحساب Google في ثانية واحدة لتظهر صورتك واسمك مع تعليقك.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  تسجيل الدخول للتعليق
                </button>
              </div>
            )}

            {/* Comments List */}
            <div className="space-y-3 max-h-[360px] overflow-y-auto atelier-scroll pl-1">
              {comments.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-stone-200 dark:border-stone-800 rounded-xl">
                  <p className="text-sm font-medium text-stone-700 dark:text-stone-300">
                    لا توجد تعليقات عامة بعد
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    كن أول من يكتب كلمة أو استفساراً لمالك دار المدار.
                  </p>
                </div>
              ) : (
                comments.map((c) => {
                  const isOwnerReply = c.authorRole === 'admin';
                  return (
                    <div
                      key={c.id}
                      className={`rounded-xl p-3.5 sm:p-4 border ${
                        isOwnerReply
                          ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300/70 dark:border-amber-700/50'
                          : 'bg-[#F7F5F0]/70 dark:bg-[#141311] border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          {c.authorPhoto ? (
                            <img
                              src={c.authorPhoto}
                              alt={c.authorName}
                              referrerPolicy="no-referrer"
                              className={`w-7 h-7 rounded-full object-cover shrink-0 ${
                                isOwnerReply ? 'ring-2 ring-amber-500' : ''
                              }`}
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-stone-200 dark:bg-stone-800 flex items-center justify-center shrink-0">
                              <UserIcon className="w-3.5 h-3.5 text-stone-500" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                                {c.authorName}
                              </span>
                              {isOwnerReply && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-400">
                                  <Crown className="w-3 h-3" />
                                  مالك المكتبة
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-0.5 mt-0.5">
                              {Array.from({ length: c.rating }).map((_, idx) => (
                                <Star
                                  key={idx}
                                  className="w-3 h-3 fill-amber-500 text-amber-500"
                                />
                              ))}
                            </div>
                          </div>
                        </div>

                        {(user?.uid === c.authorId || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => deleteBookComment(c.id)}
                            aria-label="حذف التعليق"
                            className="p-1.5 text-stone-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                        {c.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
