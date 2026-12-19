import React, { useState } from 'react';
import { Box, Pencil, ShoppingBag, Trash2 } from 'lucide-react';
import { BookItem } from '../types/bookstore';

interface BookCardProps {
  book: BookItem;
  isSelectedIn3D: boolean;
  isAdmin?: boolean;
  onInspect3D: (book: BookItem) => void;
  onOpenDetails: (book: BookItem) => void;
  onAddToCart: (book: BookItem) => void;
  onEditBook?: (book: BookItem) => void;
  onDeleteBook?: (book: BookItem) => void;
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  isSelectedIn3D,
  isAdmin = false,
  onInspect3D,
  onOpenDetails,
  onAddToCart,
  onEditBook,
  onDeleteBook,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <article
      className={`group relative flex flex-col bg-white dark:bg-[#191715] border rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
        isSelectedIn3D
          ? 'border-amber-700 dark:border-amber-500 shadow-sm'
          : 'border-stone-200 dark:border-stone-800'
      }`}
    >
      {/* Admin Quick Edit/Delete Overlay */}
      {isAdmin && (onEditBook || onDeleteBook) && (
        <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
          {onEditBook && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditBook(book);
              }}
              title="تعديل الكتاب"
              className="p-1.5 rounded-lg bg-white/95 dark:bg-[#1C1A17]/95 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:border-amber-700 shadow-sm cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
          {onDeleteBook && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteBook(book);
              }}
              title="حذف الكتاب"
              className="p-1.5 rounded-lg bg-white/95 dark:bg-[#1C1A17]/95 text-red-600 border border-stone-200 dark:border-stone-700 hover:border-red-500 shadow-sm cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Cover Visual (65-75% card visual presence, zero-broken-image fallback) */}
      <button
        type="button"
        onClick={() => onOpenDetails(book)}
        className="relative w-full aspect-[3/4] bg-[#EAE6DC] dark:bg-[#221F1C] overflow-hidden text-right cursor-pointer"
      >
        {book.coverImage && !imgError ? (
          <img
            src={book.coverImage}
            alt={book.titleAr}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="w-full h-full flex flex-col items-center justify-between p-6 text-center"
            style={{
              backgroundColor: book.palette.coverHex,
              color: book.palette.accentHex,
            }}
          >
            <span className="text-[11px] font-mono-tabular tracking-widest opacity-80">
              {book.year} · AL-MADAR
            </span>
            <div className="my-auto px-2">
              <div
                className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-3 sm:mb-5 rounded-full border flex items-center justify-center"
                style={{ borderColor: book.palette.accentHex }}
              >
                <span className="font-display text-xl sm:text-2xl font-semibold">
                  {book.titleEn.slice(0, 1)}
                </span>
              </div>
              <h4 className="font-display text-sm sm:text-lg font-bold leading-snug mb-1 line-clamp-2">
                {book.titleEn}
              </h4>
              <p className="text-xs sm:text-sm opacity-90 line-clamp-2">{book.titleAr}</p>
            </div>
            <span className="text-[11px] sm:text-xs opacity-75 truncate max-w-full">
              {book.authorAr}
            </span>
          </div>
        )}
      </button>

      {/* Card Body */}
      <div className="p-3 sm:p-5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-4">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 mb-1 truncate">
            <span className="truncate">{book.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0">{book.pages} ص</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenDetails(book)}
            className="text-right w-full cursor-pointer"
          >
            <h3 className="text-xs sm:text-base font-bold text-stone-900 dark:text-stone-100 leading-snug line-clamp-2 group-hover:text-amber-800 dark:group-hover:text-amber-400 transition-colors">
              {book.titleAr}
            </h3>
          </button>
          <p className="text-[11px] sm:text-xs text-stone-600 dark:text-stone-400 mt-1 truncate">
            {book.authorAr}
          </p>
        </div>

        <div className="pt-2.5 sm:pt-3 border-t border-stone-100 dark:border-stone-800/80 flex items-center justify-between gap-1.5">
          <span className="font-mono-tabular text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100">
            ${book.price}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onInspect3D(book)}
              title="معاينة 3D في المعرض"
              className="inline-flex items-center justify-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 text-[11px] sm:text-xs font-medium border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              3D
            </button>
            <button
              type="button"
              onClick={() => onAddToCart(book)}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 sm:px-3 sm:py-2 text-[11px] sm:text-xs font-medium bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-amber-800 dark:hover:bg-amber-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              أضف
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

