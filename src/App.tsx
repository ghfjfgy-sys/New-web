import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  BookPlus,
  Brain,
  Crown,
  MessageSquare,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { AIConciergeDrawer } from './components/AIConciergeDrawer';
import { AdminBookModal } from './components/AdminBookModal';
import { BookCard } from './components/BookCard';
import { BookDetailModal } from './components/BookDetailModal';
import { Bookstore3DScene } from './components/Bookstore3DScene';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NotificationsBell } from './components/NotificationsBell';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PrivateChatDrawer } from './components/PrivateChatDrawer';
import { ProfileModal } from './components/ProfileModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StorefrontLounge } from './components/StorefrontLounge';
import { HERO_GALLERY_IMAGE } from './data/books';
import {
  auth,
  signInWithGoogle,
  signOutAccount,
  testConnection,
} from './lib/firebase';
import {
  deleteAdminBook,
  subscribeToBooks,
  subscribeToNotifications,
  syncAuthenticatedUser,
} from './services/firestoreService';
import {
  BindingFinish,
  BookCategory,
  BookItem,
  CartEntry,
  StoreNotification,
  UserAccount,
} from './types/bookstore';

const CATEGORIES: BookCategory[] = [
  'الكل',
  'فلسفة وعلوم',
  'عمارة وتصميم',
  'أدب وتاريخ',
  'ذكاء اصطناعي',
];

function AppShell() {
  const [books, setBooks] = useState<BookItem[]>([]);
  const [booksLoaded, setBooksLoaded] = useState(false);
  const [selectedBookId, setSelectedBookId] = useState<string>('');
  const [bindingFinish, setBindingFinish] = useState<BindingFinish>('original');
  const [detailBook, setDetailBook] = useState<BookItem | null>(null);

  const [activeCategory, setActiveCategory] = useState<BookCategory>('الكل');
  const [searchQuery, setSearchQuery] = useState('');

  const [user, setUser] = useState<UserAccount | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [notifications, setNotifications] = useState<StoreNotification[]>([]);

  const [cart, setCart] = useState<CartEntry[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileInitialTab, setProfileInitialTab] = useState<'profile' | 'orders'>('profile');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatContextBook, setChatContextBook] = useState<BookItem | null>(null);
  const [chatTargetCustomerId, setChatTargetCustomerId] = useState<string>('');
  const [isAIOpen, setIsAIOpen] = useState(false);

  const [isAdminBookOpen, setIsAdminBookOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<BookItem | null>(null);
  const [deleteTargetBook, setDeleteTargetBook] = useState<BookItem | null>(null);
  const [deletingBook, setDeletingBook] = useState(false);

  const [isDark, setIsDark] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    testConnection();
    const unsubBooks = subscribeToBooks((list) => {
      setBooks(list);
      setBooksLoaded(true);
    });
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const synced = await syncAuthenticatedUser(fbUser);
          setUser(synced);
        } catch (err) {
          console.error('Failed to sync authenticated user:', err);
        }
      } else {
        setUser(null);
        setNotifications([]);
      }
      setAuthReady(true);
    });
    return () => {
      unsubBooks();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsubNotifs = subscribeToNotifications(user, setNotifications);
    return () => unsubNotifs();
  }, [authReady, user?.uid, user?.role]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const selectedBook = useMemo(
    () => books.find((b) => b.id === selectedBookId) || books[0] || null,
    [books, selectedBookId],
  );

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books.filter((b) => {
      const catOk = activeCategory === 'الكل' || b.category === activeCategory;
      if (!catOk) return false;
      if (!q) return true;
      return (
        b.titleAr.toLowerCase().includes(q) ||
        b.titleEn.toLowerCase().includes(q) ||
        b.authorAr.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [books, activeCategory, searchQuery]);

  const handleSignIn = async () => {
    setAuthError('');
    try {
      const cred = await signInWithGoogle();
      if (cred.user) {
        const synced = await syncAuthenticatedUser(cred.user);
        setUser(synced);
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          'المتصفح منع نافذة تسجيل دخول Google. اسمح بالنوافذ المنبثقة أو افتح التطبيق في تبويب مستقل ثم أعد المحاولة.',
        );
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(
          err instanceof Error
            ? `تعذر إتمام تسجيل الدخول: ${err.message}`
            : 'تعذر تسجيل الدخول بحساب Google.',
        );
      }
      console.error('Google Sign-In failed:', err);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    setUser(null);
    setNotifications([]);
    setIsProfileOpen(false);
  };

  const handleAddToCart = (book: BookItem, finish: BindingFinish = 'original') => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.book.id === book.id && item.finish === finish,
      );
      if (idx >= 0) {
        return prev.map((item, i) =>
          i === idx ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { book, quantity: 1, finish }];
    });
    setIsCartOpen(true);
  };

  const handleUpdateQty = (bookId: string, finish: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.book.id === bookId && item.finish === finish
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (bookId: string, finish: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.book.id === bookId && item.finish === finish),
      ),
    );
  };

  const handleInspect3D = (book: BookItem) => {
    setSelectedBookId(book.id);
    setBindingFinish('original');
    document.getElementById('gallery-3d')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleOpenNewBook = () => {
    setEditingBook(null);
    setIsAdminBookOpen(true);
  };

  const handleOpenEditBook = (book: BookItem) => {
    setEditingBook(book);
    setIsAdminBookOpen(true);
  };

  const handleConfirmDeleteBook = async () => {
    if (!deleteTargetBook) return;
    setDeletingBook(true);
    try {
      await deleteAdminBook(deleteTargetBook.id);
      if (detailBook?.id === deleteTargetBook.id) setDetailBook(null);
      setDeleteTargetBook(null);
    } finally {
      setDeletingBook(false);
    }
  };

  const handleSelectNotification = (notif: StoreNotification) => {
    if (notif.type === 'chat') {
      if (notif.refId) setChatTargetCustomerId(notif.refId);
      setIsChatOpen(true);
    } else if (notif.type === 'order') {
      setProfileInitialTab('orders');
      setIsProfileOpen(true);
    } else if (notif.type === 'comment') {
      const target = books.find((b) => b.id === notif.refId);
      if (target) setDetailBook(target);
    }
  };

  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isAdmin = user?.role === 'admin';

  return (
    <div className="min-h-screen overflow-x-hidden flex flex-col bg-[#F7F5F0] dark:bg-[#11100F] text-stone-900 dark:text-stone-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F7F5F0]/95 dark:bg-[#11100F]/95 border-b border-stone-200 dark:border-stone-800">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-4 md:px-8 h-14 md:h-16 flex items-center justify-between gap-2 md:gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#gallery-3d"
            className="font-display text-base sm:text-lg md:text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
          >
            دار المدار
          </a>

          {/* Zone 2: Concise Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-stone-300">
            <a
              href="#gallery-3d"
              className="hover:text-stone-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              المعرض 3D
            </a>
            <a
              href="#catalog"
              className="hover:text-stone-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              الإصدارات
            </a>
            <a
              href="#community"
              className="hover:text-stone-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              التعليقات والمالك
            </a>
            <button
              type="button"
              onClick={() => setIsAIOpen(true)}
              className="hover:text-stone-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              المستشار الذكي
            </button>
            <button
              type="button"
              onClick={() => {
                setChatContextBook(selectedBook);
                setIsChatOpen(true);
              }}
              className="hover:text-stone-900 dark:hover:text-white hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              الرسائل الخاصة
            </button>
          </nav>

          {/* Zone 3: Compact Utility, Notifications Bell & Account Action */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label="تبديل المظهر"
              className="p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user && (
              <NotificationsBell
                notifications={notifications}
                onSelectNotification={handleSelectNotification}
              />
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="سلة المقتنيات"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium border border-stone-300 dark:border-stone-700 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono-tabular">{totalCartCount}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileInitialTab('profile');
                setIsProfileOpen(true);
              }}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAdmin
                  ? 'bg-amber-900 text-amber-50 border border-amber-500/70 shadow-sm hover:bg-amber-800'
                  : 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-amber-800 dark:hover:bg-amber-400'
              }`}
            >
              {authReady && user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  referrerPolicy="no-referrer"
                  className={`w-4 h-4 rounded-full object-cover ${
                    isAdmin ? 'ring-1 ring-amber-300' : ''
                  }`}
                />
              ) : (
                <UserIcon className="w-3.5 h-3.5" />
              )}
              {isAdmin && <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
              <span className="max-w-[74px] sm:max-w-[110px] truncate">
                {user ? user.displayName : 'تسجيل الدخول'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Owner-Admin Command Strip (Only visible to verified nasmeimad@gmail.com) */}
      {isAdmin && (
        <div className="bg-amber-950 text-amber-50 border-b border-amber-800/60">
          <div className="max-w-[1320px] mx-auto px-3.5 sm:px-4 md:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-medium">
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <span>أهلاً بك، المشرف العام ومالك دار المدار</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleOpenNewBook}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors cursor-pointer"
              >
                <BookPlus className="w-3.5 h-3.5" />
                إضافة ونشر كتاب
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileInitialTab('orders');
                  setIsProfileOpen(true);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-amber-900/70 hover:bg-amber-800 border border-amber-700/60 rounded-lg cursor-pointer"
              >
                إدارة الطلبات
              </button>
              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                className="px-3 py-1.5 text-xs font-medium bg-amber-900/70 hover:bg-amber-800 border border-amber-700/60 rounded-lg cursor-pointer"
              >
                رسائل العملاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Auth Warning if Popup Blocked */}
      {authError && (
        <div className="bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 text-red-900 dark:text-red-200">
          <div className="max-w-[1320px] mx-auto px-4 md:px-8 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="font-semibold underline shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {/* Section 1: Interactive 3D Literary Gallery */}
        <Bookstore3DScene
          books={books}
          selectedBook={selectedBook}
          onSelectBook={(b) => {
            setSelectedBookId(b.id);
            setBindingFinish('original');
          }}
          finish={bindingFinish}
          onChangeFinish={setBindingFinish}
          onOpenDetails={(b) => setDetailBook(b)}
          onAddToCart={handleAddToCart}
          isDark={isDark}
          isAdmin={isAdmin}
          isSignedIn={Boolean(user)}
          onSignIn={handleSignIn}
          onOpenChat={() => {
            setChatContextBook(selectedBook);
            setIsChatOpen(true);
          }}
          onOpenAdminStudio={handleOpenNewBook}
        />

        {/* Section 2: Editorial Atelier Hero Split & KPI Strip */}
        <section className="max-w-[1320px] mx-auto px-4 md:px-8 py-8 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 md:gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl p-5 md:p-10">
              <div>
                <p className="text-xs text-amber-800 dark:text-amber-400 font-medium mb-2 md:mb-3">
                  معرض الكتاب التفاعلي · طبعات مقتناة ومجلدة يدوياً
                </p>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-stone-900 dark:text-stone-100 leading-snug md:leading-tight mb-3 md:mb-4">
                  مكتبة معمارية ثلاثية الأبعاد تجمع حرفة التجليد وذكاء البحث الأدبي
                </h1>
                <p className="text-sm md:text-base text-stone-600 dark:text-stone-400 leading-relaxed mb-6 md:mb-8">
                  تصفح الإصدارات في الفضاء ثلاثي الأبعاد، افحص الخامات والذهب، ناقش القراء في المراجعات الحية، أو استعن بالمستشار الذكي للوصول إلى كتابك القادم.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setIsAIOpen(true)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 md:px-5 py-2.5 text-xs md:text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Brain className="w-4 h-4" />
                  المستشار الذكي
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChatContextBook(selectedBook);
                    setIsChatOpen(true);
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 md:px-5 py-2.5 text-xs md:text-sm font-medium border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  دردشة خاصة
                </button>
                <div className="col-span-2 sm:col-span-1 flex justify-center sm:justify-start">
                  <PWAInstallButton />
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 bg-[#EAE6DC] dark:bg-[#221F1C] h-52 sm:h-72 lg:h-auto lg:min-h-[320px]">
              {!heroImgError ? (
                <img
                  src={HERO_GALLERY_IMAGE}
                  alt="صالة العرض المعمارية لدار المدار"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-10 text-center">
                  <p className="font-display text-2xl text-stone-700 dark:text-stone-300">
                    Al-Madar Architectural Book Gallery
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 4-Column Quantitative Strip Placed Full-Width Below Split */}
          <div className="mt-4 sm:mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 sm:p-5">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                {String(books.length).padStart(2, '0')}
              </div>
              <div className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 mt-1">
                إصدارات منشورة وقابلة للمعاينة 3D
              </div>
            </div>
            <div className="bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 sm:p-5">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                100%
              </div>
              <div className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 mt-1">
                فحص جودة وتغليف مكتبي قبل الشحن
              </div>
            </div>
            <div className="bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 sm:p-5">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                1:1
              </div>
              <div className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 mt-1">
                تواصل خاص ومباشر مع مالك المكتبة
              </div>
            </div>
            <div className="bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 sm:p-5">
              <div className="font-mono-tabular text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
                24/7
              </div>
              <div className="text-[11px] sm:text-xs text-stone-500 dark:text-stone-400 mt-1">
                مستشار ذكي وإشعارات لحظية للطلبات
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Live Firestore Book Collection Grid */}
        <section
          id="catalog"
          className="max-w-[1320px] mx-auto px-4 md:px-8 pb-16 md:pb-20"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-200 dark:border-stone-800 mb-6 md:mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl md:text-3xl font-bold text-stone-900 dark:text-stone-100">
                  كتالوج الإصدارات المنتقاة
                </h2>
                <p className="text-xs md:text-sm text-stone-600 dark:text-stone-400 mt-1">
                  اختر أي كتاب لعرضه على منصة 3D أو لقراءة تعليقات القراء وشرائه
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleOpenNewBook}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg cursor-pointer"
                >
                  <BookPlus className="w-4 h-4" />
                  نشر كتاب جديد
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث بالعنوان أو المؤلف..."
                  className="w-full sm:w-60 pr-9 pl-3 py-2 text-base sm:text-xs bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-lg text-stone-900 dark:text-stone-100"
                />
              </div>

              {/* Category Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-stone-200/70 dark:bg-stone-800/80 rounded-lg overflow-x-auto">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCategory === cat
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {!booksLoaded ? (
            <div className="py-16 text-center bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl">
              <p className="text-sm text-stone-500 dark:text-stone-400">
                جارٍ تحميل الكتب المنشورة...
              </p>
            </div>
          ) : books.length === 0 ? (
            <div className="py-12 px-6 text-center bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl space-y-4">
              <p className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                {isAdmin
                  ? 'لوحة النشر جاهزة — انشر كتابك الأول الآن'
                  : 'المتجر يستقبل طلبات الكتب الخاصة الآن'}
              </p>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-lg mx-auto leading-relaxed">
                {isAdmin
                  ? 'بصفتك مالك دار المدار، يمكنك نشر كتابك الأول الآن مع غلافه وسعره وتفاصيله ليظهر فوراً على المنصة 3D وفي المتجر.'
                  : 'لم تُنشر كتب جديدة في الرفوف بعد، لكن يمكنك مراسلة مالك المكتبة مباشرة لطلب أي كتاب تبحث عنه أو ترك تعليقك بالأسفل.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={handleOpenNewBook}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg cursor-pointer"
                  >
                    <BookPlus className="w-4 h-4" />
                    نشر أول كتاب الآن
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setChatContextBook(null);
                        setIsChatOpen(true);
                      }}
                      className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold bg-amber-800 hover:bg-amber-900 text-white rounded-lg cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      اطلب كتاباً من المالك
                    </button>
                    {!user ? (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold border border-amber-700/50 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 rounded-lg cursor-pointer"
                      >
                        <Crown className="w-4 h-4" />
                        دخول المالك (Google) لنشر الكتب
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSignIn}
                        className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 rounded-lg cursor-pointer"
                      >
                        تبديل لحساب المالك
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : filteredBooks.length === 0 ? (
            <div className="py-16 text-center bg-white dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl">
              <p className="text-sm text-stone-500 dark:text-stone-400 mb-3">
                لا توجد كتب مطابقة لبحثك الحالي.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('الكل');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-medium bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 rounded-lg cursor-pointer"
              >
                عرض جميع الإصدارات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {filteredBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  isSelectedIn3D={selectedBook?.id === book.id}
                  isAdmin={isAdmin}
                  onInspect3D={handleInspect3D}
                  onOpenDetails={(b) => setDetailBook(b)}
                  onAddToCart={(b) => handleAddToCart(b, 'original')}
                  onEditBook={handleOpenEditBook}
                  onDeleteBook={(b) => setDeleteTargetBook(b)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Owner Trust & Live Storefront Public Comments */}
        <StorefrontLounge
          user={user}
          booksCount={books.length}
          onSignIn={handleSignIn}
          onOpenChat={() => {
            setChatContextBook(selectedBook);
            setIsChatOpen(true);
          }}
          onOpenAI={() => setIsAIOpen(true)}
          onOpenAdminStudio={isAdmin ? handleOpenNewBook : undefined}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-stone-200 dark:border-stone-800 bg-white/60 dark:bg-[#161513]">
        <div className="max-w-[1320px] mx-auto px-4 md:px-8 py-6 md:py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500 dark:text-stone-400 text-center sm:text-right">
          <div>
            <span className="font-semibold text-stone-800 dark:text-stone-200">
              دار المدار للكتاب والفنون
            </span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>جميع الحقوق محفوظة {new Date().getFullYear()}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            <button
              type="button"
              onClick={() => {
                setProfileInitialTab('profile');
                setIsProfileOpen(true);
              }}
              className="hover:text-stone-900 dark:hover:text-stone-200 cursor-pointer"
            >
              الملف الشخصي والصورة
            </button>
            <button
              type="button"
              onClick={() => {
                setChatContextBook(selectedBook);
                setIsChatOpen(true);
              }}
              className="hover:text-stone-900 dark:hover:text-stone-200 cursor-pointer"
            >
              تواصل خاص مع المالك
            </button>
            <button
              type="button"
              onClick={() => setIsAIOpen(true)}
              className="hover:text-stone-900 dark:hover:text-stone-200 cursor-pointer"
            >
              المستشار الذكي
            </button>
          </div>
        </div>
      </footer>

      {/* Delete Confirmation Modal (No window.confirm) */}
      {deleteTargetBook && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-[#F7F5F0] dark:bg-[#191715] border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
              تأكيد حذف الكتاب
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400">
              هل تريد حذف كتاب «{deleteTargetBook.titleAr}» نهائياً من المتجر والمنصة ثلاثية الأبعاد؟
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTargetBook(null)}
                disabled={deletingBook}
                className="min-h-[40px] px-4 py-2 text-xs font-medium border border-stone-300 dark:border-stone-700 rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBook}
                disabled={deletingBook}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg cursor-pointer"
              >
                {deletingBook ? 'جارٍ الحذف...' : 'نعم، احذف الكتاب'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <BookDetailModal
        book={detailBook}
        finish={bindingFinish}
        onChangeFinish={setBindingFinish}
        user={user}
        onSignIn={handleSignIn}
        onClose={() => setDetailBook(null)}
        onInspect3D={handleInspect3D}
        onAddToCart={handleAddToCart}
        onAskOwnerAboutBook={(b) => {
          setChatContextBook(b);
          setIsChatOpen(true);
        }}
        onEditBook={isAdmin ? handleOpenEditBook : undefined}
        onDeleteBook={isAdmin ? (b) => setDeleteTargetBook(b) : undefined}
      />

      <AdminBookModal
        isOpen={isAdminBookOpen}
        user={user}
        editingBook={editingBook}
        onClose={() => setIsAdminBookOpen(false)}
        onSaved={(bookId) => setSelectedBookId(bookId)}
      />

      <ProfileModal
        isOpen={isProfileOpen}
        initialTab={profileInitialTab}
        user={user}
        onClose={() => setIsProfileOpen(false)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onUserUpdated={(updated) => setUser(updated)}
        onOpenAdminStudio={isAdmin ? handleOpenNewBook : undefined}
      />

      <PrivateChatDrawer
        isOpen={isChatOpen}
        user={user}
        books={books}
        contextBook={chatContextBook}
        initialCustomerId={chatTargetCustomerId}
        onClose={() => setIsChatOpen(false)}
        onSignIn={handleSignIn}
      />

      <CartDrawer
        isOpen={isCartOpen}
        items={cart}
        user={user}
        onClose={() => setIsCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onSignIn={handleSignIn}
      />

      <AIConciergeDrawer
        isOpen={isAIOpen}
        books={books}
        selectedBook={selectedBook}
        onClose={() => setIsAIOpen(false)}
        onSelectBookIn3D={handleInspect3D}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
