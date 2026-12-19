import React, { useEffect, useState } from 'react';
import { BookPlus, Check, ImagePlus, Trash2, X } from 'lucide-react';
import { MOTIF_OPTIONS, PALETTE_PRESETS } from '../data/books';
import { publishAdminBook, updateAdminBook } from '../services/firestoreService';
import { BookCategory, BookItem, BookMotif, UserAccount } from '../types/bookstore';

interface AdminBookModalProps {
  isOpen: boolean;
  user: UserAccount | null;
  editingBook: BookItem | null;
  onClose: () => void;
  onSaved: (bookId: string) => void;
}

function compressBookCoverToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة صورة الغلاف.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('صيغة الصورة غير مدعومة.'));
      img.onload = () => {
        const targetW = 480;
        const targetH = 640;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d')!;

        const srcAspect = img.width / img.height;
        const dstAspect = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcAspect > dstAspect) {
          sw = img.height * dstAspect;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstAspect;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        let quality = 0.8;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > 180000 && quality > 0.35) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > 210000) {
          reject(new Error('حجم صورة الغلاف كبير جداً بعد الضغط، اختر صورة أصغر.'));
          return;
        }
        resolve(out);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const CATEGORIES: Exclude<BookCategory, 'الكل'>[] = [
  'فلسفة وعلوم',
  'عمارة وتصميم',
  'أدب وتاريخ',
  'ذكاء اصطناعي',
];

export const AdminBookModal: React.FC<AdminBookModalProps> = ({
  isOpen,
  user,
  editingBook,
  onClose,
  onSaved,
}) => {
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [authorAr, setAuthorAr] = useState('');
  const [authorEn, setAuthorEn] = useState('');
  const [category, setCategory] = useState<Exclude<BookCategory, 'الكل'>>('فلسفة وعلوم');
  const [price, setPrice] = useState('48');
  const [pages, setPages] = useState('320');
  const [year, setYear] = useState('2026');
  const [isbn, setIsbn] = useState('978-9957-412-01-4');
  const [bindingLabel, setBindingLabel] = useState('مجلد قماشي مذهب');
  const [coverImage, setCoverImage] = useState<string>('');
  const [synopsisAr, setSynopsisAr] = useState('');
  const [excerptAr, setExcerptAr] = useState('');
  const [chaptersText, setChaptersText] = useState(
    'الفصل الأول: مدخل إلى الفكرة\nالفصل الثاني: البناء والتحليل\nالفصل الثالث: الخلاصة والآفاق',
  );
  const [paletteId, setPaletteId] = useState(PALETTE_PRESETS[0].id);
  const [motif, setMotif] = useState<BookMotif>('astrolabe');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingBook) {
      setTitleAr(editingBook.titleAr);
      setTitleEn(editingBook.titleEn);
      setAuthorAr(editingBook.authorAr);
      setAuthorEn(editingBook.authorEn);
      setCategory(editingBook.category);
      setPrice(String(editingBook.price));
      setPages(String(editingBook.pages));
      setYear(String(editingBook.year));
      setIsbn(editingBook.isbn);
      setBindingLabel(editingBook.bindingLabel);
      setCoverImage(editingBook.coverImage || '');
      setSynopsisAr(editingBook.synopsisAr);
      setExcerptAr(editingBook.excerptAr);
      setChaptersText(editingBook.chapters.join('\n'));
      const matched = PALETTE_PRESETS.find(
        (p) => p.palette.coverHex.toLowerCase() === editingBook.palette.coverHex.toLowerCase(),
      );
      setPaletteId(matched?.id || PALETTE_PRESETS[0].id);
      setMotif(editingBook.palette.motif);
    } else {
      setTitleAr('');
      setTitleEn('');
      setAuthorAr(user?.displayName || '');
      setAuthorEn('');
      setCategory('فلسفة وعلوم');
      setPrice('48');
      setPages('320');
      setYear('2026');
      setIsbn('978-9957-412-01-4');
      setBindingLabel('مجلد قماشي مذهب');
      setCoverImage('');
      setSynopsisAr('');
      setExcerptAr('');
      setChaptersText(
        'الفصل الأول: مدخل إلى الفكرة\nالفصل الثاني: البناء والتحليل\nالفصل الثالث: الخلاصة والآفاق',
      );
      setPaletteId(PALETTE_PRESETS[0].id);
      setMotif('astrolabe');
    }
  }, [isOpen, editingBook, user?.displayName]);

  if (!isOpen || !user || user.role !== 'admin') return null;

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressBookCoverToDataUrl(file);
      setCoverImage(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل معالجة صورة الغلاف.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');

    const preset = PALETTE_PRESETS.find((p) => p.id === paletteId) || PALETTE_PRESETS[0];
    const chapters = chaptersText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const payload: Omit<BookItem, 'id' | 'createdBy' | 'createdAtMs'> = {
      titleAr: titleAr.trim(),
      titleEn: titleEn.trim() || titleAr.trim(),
      authorAr: authorAr.trim(),
      authorEn: authorEn.trim(),
      category,
      price: Math.max(1, Number(price) || 1),
      pages: Math.max(1, Math.round(Number(pages) || 120)),
      year: Math.max(1900, Math.round(Number(year) || 2026)),
      isbn: isbn.trim(),
      bindingLabel: bindingLabel.trim() || 'مجلد فاخر',
      coverImage: coverImage || null,
      synopsisAr: synopsisAr.trim(),
      excerptAr: excerptAr.trim(),
      chapters: chapters.length > 0 ? chapters : ['الفصل الأول'],
      palette: {
        ...preset.palette,
        motif,
      },
    };

    try {
      if (editingBook) {
        await updateAdminBook(editingBook.id, payload);
        onSaved(editingBook.id);
      } else {
        const newId = await publishAdminBook(user, payload);
        onSaved(newId);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر نشر الكتاب.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#F7F5F0] dark:bg-[#161513] border border-amber-700/40 rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto atelier-scroll shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 bg-[#F7F5F0]/95 dark:bg-[#161513]/95 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <BookPlus className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
              {editingBook ? 'تعديل بيانات الكتاب' : 'استوديو المالك: نشر كتاب جديد 3D'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {/* Cover Upload + 3D Binding Palette */}
          <div className="p-4 bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-800 rounded-xl flex flex-col sm:flex-row items-center gap-4">
            <div className="w-24 aspect-[3/4] rounded-lg overflow-hidden border border-stone-300 dark:border-stone-700 bg-stone-100 dark:bg-stone-900 shrink-0 flex items-center justify-center">
              {coverImage ? (
                <img src={coverImage} alt="معاينة الغلاف" className="w-full h-full object-cover" />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center p-2 text-center text-[10px] font-display font-bold"
                  style={{
                    backgroundColor:
                      (PALETTE_PRESETS.find((p) => p.id === paletteId) || PALETTE_PRESETS[0])
                        .palette.coverHex,
                    color:
                      (PALETTE_PRESETS.find((p) => p.id === paletteId) || PALETTE_PRESETS[0])
                        .palette.accentHex,
                  }}
                >
                  {titleEn || '3D COVER'}
                </div>
              )}
            </div>

            <div className="flex-1 w-full space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  رفع صورة غلاف
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
                {coverImage && (
                  <button
                    type="button"
                    onClick={() => setCoverImage('')}
                    className="min-h-[40px] inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-600 border border-red-200 dark:border-red-900/60 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    استخدام غلاف 3D منقوش
                  </button>
                )}
              </div>

              <div>
                <span className="block text-[11px] text-stone-500 dark:text-stone-400 mb-1.5">
                  لون وخامة التجليد في المنصة 3D:
                </span>
                <div className="flex flex-wrap gap-2">
                  {PALETTE_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaletteId(p.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border cursor-pointer ${
                        paletteId === p.id
                          ? 'border-amber-700 bg-amber-800/10 text-amber-900 dark:text-amber-300 font-semibold'
                          : 'border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-stone-400"
                        style={{ backgroundColor: p.palette.coverHex }}
                      />
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                عنوان الكتاب (بالعربية) *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder="مثال: هندسة الضوء والظل"
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                العنوان على الغلاف 3D (إنجليزي/لاتيني) *
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Architecture of Light"
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                اسم المؤلف *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={authorAr}
                onChange={(e) => setAuthorAr(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                التصنيف *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<BookCategory, 'الكل'>)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                السعر ($) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={50000}
                step="0.5"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                الصفحات *
              </label>
              <input
                type="number"
                required
                min={1}
                max={10000}
                value={pages}
                onChange={(e) => setPages(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                سنة النشر
              </label>
              <input
                type="number"
                required
                min={1900}
                max={2100}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                النقش الذهبي 3D
              </label>
              <select
                value={motif}
                onChange={(e) => setMotif(e.target.value as BookMotif)}
                className="w-full px-2.5 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              >
                {MOTIF_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                وصف التجليد
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={bindingLabel}
                onChange={(e) => setBindingLabel(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
                ISBN
              </label>
              <input
                type="text"
                maxLength={40}
                value={isbn}
                onChange={(e) => setIsbn(e.target.value)}
                className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              نبذة تعريفية عن الكتاب *
            </label>
            <textarea
              required
              rows={3}
              maxLength={1200}
              value={synopsisAr}
              onChange={(e) => setSynopsisAr(e.target.value)}
              placeholder="اكتب وصفاً أدبياً يعرضه المتجر والمستشار الذكي للزوار..."
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              اقتباس مختار من الكتاب
            </label>
            <input
              type="text"
              maxLength={600}
              value={excerptAr}
              onChange={(e) => setExcerptAr(e.target.value)}
              placeholder="«جملة ملهمة من صفحات الكتاب...»"
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
              فصول الكتاب (كل فصل في سطر)
            </label>
            <textarea
              rows={3}
              value={chaptersText}
              onChange={(e) => setChaptersText(e.target.value)}
              className="w-full px-3 py-2 text-base sm:text-sm bg-white dark:bg-[#1D1B18] border border-stone-200 dark:border-stone-700 rounded-lg"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 dark:text-red-400">{errorMsg}</p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium border border-stone-300 dark:border-stone-700 rounded-lg cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'جارٍ الحفظ...' : editingBook ? 'حفظ التعديلات' : 'نشر الكتاب في المتجر 3D'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
