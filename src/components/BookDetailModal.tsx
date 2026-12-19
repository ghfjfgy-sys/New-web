import React, { useEffect, useState } from 'react';
import { Box, Crown, MessageSquare, Pencil, ShoppingBag, Star, Trash2, User as UserIcon, X } from 'lucide-react';
import { BINDING_FINISHES } from '../data/books';
import {
  addBookComment,
  deleteBookComment,
  subscribeToBookComments,
} from '../services/firestoreService';
import { BindingFinish, BookComment, BookItem, UserAccount } from '../types/bookstore';

interface BookDetailModalProps {
  book: BookItem | null;
  finish: BindingFinish;
  onChangeFinish: (finish: BindingFinish) => void;
  user: UserAccount | null;
  onSignIn: () => void;
  onClose: () => void;
  onInspect3D: (book: BookItem) => void;
  onAddToCart: (book: BookItem, finish: BindingFinish) => void;
  onAskOwnerAboutBook: (book: BookItem) => void;
  onEditBook?: (book: BookItem) => void;
  onDeleteBook?: (book: BookItem) => void;
}

export const BookDetailModal: React.FC<BookDetailModalProps> = ({
  book,
  finish,
  onChangeFinish,
  user,
  onSignIn,
  onClose,
  onInspect3D,
  onAddToCart,
  onAskOwnerAboutBook,
  onEditBook,
  onDeleteBook,
}) => {
  const [comments, setComments] = useState<BookComment[]>([]);
  const [rating, setRating] = useState(5);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!book) return;
    const unsub = subscribeToBookComments(book.id, setComments);
    return () => unsub();
  }, [book?.id]);

  if (!book) return null;

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      await addBookComment(user, book.id, rating, trimmed, book.titleAr);
      setCommentText('');
      setRating(5);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'تعذر نشر التعليق، حاول مجدداً.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2.5 sm:p-4 md:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#F7F5F0] dark:bg-[#161513] border border-stone-200 dark:border-stone-800 rounded-2xl max-w-4xl w-full max-h-[92dvh] overflow-y-auto atelier-scroll shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 bg-[#F7F5F0]/95 dark:bg-[#161513]/95 border-b border-stone-200 dark:border-stone-800">
          <div className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-2">
            <span>{book.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">ISBN {book.isbn}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 rounded-lg cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 md:p-8 grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-8">
          {/* Left/Cover Column */}
          <div className="md:col-span-5 flex flex-col gap-3 sm:gap-4">
            <div className="max-w-[220px] sm:max-w-none mx-auto w-full aspect-[3/4] rounded-xl overflow-hidden bg-[#EAE6DC] dark:bg-[#221F1C] border border-stone-200 dark:border-stone-800">
              {book.coverImage ? (
                <img
                  src={book.coverImage}
                  alt={book.titleAr}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                  style={{
                    backgroundColor: book.palette.coverHex,
                    color: book.palette.accentHex,
                  }}
                >
                  <h4 className="font-display text-2xl font-bold mb-2">
                    {book.titleEn}
                  </h4>
                  <p className="text-base">{book.titleAr}</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onInspect3D(book);
                onClose();
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
            >
              <Box className="w-4 h-4" />
              معاينة وتفكيك الكتاب 3D
            </button>

            {user?.role === 'admin' && (onEditBook || onDeleteBook) && (
              <div className="flex items-center gap-2">
                {onEditBook && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditBook(book);
                    }}
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-amber-800/10 text-amber-900 dark:text-amber-300 border border-amber-700/30 rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    تعديل الكتاب
                  </button>
                )}
                {onDeleteBook && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDeleteBook(book);
                    }}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    حذف
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right/Contiguous Purchase Module & Chapters */}
          <div className="md:col-span-7 flex flex-col gap-6">
            <div>
              <h2 className="text-2xl md:text-3xl font-bold text-stone-900 dark:text-stone-100 leading-snug">
                {book.titleAr}
              </h2>
              <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
                {book.authorAr} · <span className="font-display">{book.titleEn}</span>
              </p>
            </div>

            <div className="flex items-baseline justify-between border-y border-stone-200 dark:border-stone-800 py-4">
              <div>
                <span className="font-mono-tabular text-2xl font-bold text-stone-900 dark:text-stone-100">
                  ${book.price}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400 mr-2">
                  شامل التغليف الفاخر
                </span>
              </div>
              <span className="text-xs text-emerald-800 dark:text-emerald-400 font-medium">
                متوفر للشحن الفوري · {book.pages} صفحة
              </span>
            </div>

            <p className="text-sm md:text-base text-stone-700 dark:text-stone-300 leading-relaxed">
              {book.synopsisAr}
            </p>

            <blockquote className="px-4 py-3 bg-stone-100 dark:bg-[#1E1C19] border border-stone-200 dark:border-stone-800 rounded-lg text-sm italic text-stone-700 dark:text-stone-300">
              {book.excerptAr}
            </blockquote>

            {/* Binding Finish Variant Selector */}
            <div>
              <span className="block text-xs font-medium text-stone-500 dark:text-stone-400 mb-2">
                خامة التجليد المختارة
              </span>
              <div className="flex flex-wrap gap-2">
                {BINDING_FINISHES.map((fin) => (
                  <button
                    key={fin.id}
                    type="button"
                    onClick={() => onChangeFinish(fin.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      finish === fin.id
                        ? 'border-amber-700 bg-amber-800/10 text-amber-900 dark:text-amber-300'
                        : 'border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-stone-400"
                      style={{ backgroundColor: fin.swatchHex }}
                    />
                    {fin.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Purchase & Private Chat Actions */}
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onAddToCart(book, finish)}
                className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                إضافة إلى سلة المقتنيات
              </button>
              <button
                type="button"
                onClick={() => {
                  onAskOwnerAboutBook(book);
                  onClose();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                اسأل المالك خاصاً
              </button>
            </div>

            {/* Table of Contents */}
            <div className="pt-4 border-t border-stone-200 dark:border-stone-800">
              <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 mb-3">
                فهرس الفصول المختارة
              </h4>
              <ul className="space-y-2 text-sm text-stone-600 dark:text-stone-400">
                {book.chapters.map((ch) => (
                  <li key={ch} className="flex items-center gap-2">
                    <span className="text-amber-700 dark:text-amber-500">·</span>
                    <span>{ch}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Reader Reviews & Comments (Live Firestore) */}
        <div className="px-4 sm:px-6 md:px-8 pb-6 sm:pb-8 pt-5 sm:pt-6 border-t border-stone-200 dark:border-stone-800">
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
              انطباعات وتعليقات القراء ({comments.length})
            </h3>
          </div>

          {user ? (
            <form onSubmit={handlePostComment} className="mb-6 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-stone-200 dark:border-stone-700"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-stone-200 dark:bg-stone-700 flex items-center justify-center">
                      <UserIcon className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                    </div>
                  )}
                  <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                    {user.displayName}
                  </span>
                </div>

                <div className="flex items-center gap-1" aria-label="التقييم">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          star <= rating
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-stone-300 dark:text-stone-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="شارك القراء مراجعتك أو انطباعك عن هذا الكتاب..."
                className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-stone-50 dark:bg-[#141311] border border-stone-200 dark:border-stone-700 rounded-lg text-stone-900 dark:text-stone-100 focus:outline-none focus:border-amber-700"
              />
              {errorMsg && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-2">{errorMsg}</p>
              )}
              <div className="mt-3 flex items-center justify-between">
                <span className="text-xs text-stone-400 font-mono-tabular">
                  {commentText.length}/1000
                </span>
                <button
                  type="submit"
                  disabled={submitting || !commentText.trim()}
                  className="px-4 py-2 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'جارٍ النشر...' : 'نشر التعليق'}
                </button>
              </div>
            </form>
          ) : (
            <div className="mb-6 p-4 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl flex items-center justify-between gap-4">
              <p className="text-sm text-stone-600 dark:text-stone-400">
                سجّل الدخول بحساب Google لإضافة تعليقك وتقييم الكتاب.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                تسجيل الدخول
              </button>
            </div>
          )}

          {comments.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-4">
              لا توجد تعليقات بعد. كن أول من يشارك قراءته لهذا الإصدار.
            </p>
          ) : (
            <div className="space-y-4">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className={`bg-white dark:bg-[#1D1B18] border rounded-xl p-4 ${
                    c.authorRole === 'admin'
                      ? 'border-amber-600/50 dark:border-amber-500/40'
                      : 'border-stone-200 dark:border-stone-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      {c.authorPhoto ? (
                        <img
                          src={c.authorPhoto}
                          alt={c.authorName}
                          referrerPolicy="no-referrer"
                          className={`w-8 h-8 rounded-full object-cover border ${
                            c.authorRole === 'admin'
                              ? 'border-amber-600 ring-2 ring-amber-500/30'
                              : 'border-stone-200 dark:border-stone-700'
                          }`}
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-stone-200 dark:bg-stone-700 flex items-center justify-center">
                          <UserIcon className="w-4 h-4 text-stone-600 dark:text-stone-300" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                          <span>{c.authorName}</span>
                          {c.authorRole === 'admin' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-400">
                              <Crown className="w-3 h-3" />
                              مالك المتجر
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-stone-400">
                          <span className="text-amber-500">{'★'.repeat(c.rating)}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {new Date(c.createdAtMs).toLocaleDateString('ar-EG')}
                          </span>
                        </div>
                      </div>
                    </div>

                    {user && (user.uid === c.authorId || user.role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => deleteBookComment(c.id)}
                        title="حذف التعليق"
                        className="p-1.5 text-stone-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
