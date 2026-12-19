import { BindingFinish, Book3DPalette, BookItem, BookMotif } from '../types/bookstore';

export const HERO_GALLERY_IMAGE =
  '/src/assets/images/hero_bookstore_gallery_1797698949203.jpg';

// Architectural 3D centerpiece sculpture shown on the pedestal when the store catalog has 0 published books yet.
export const ATELIER_CENTERPIECE_BOOK: BookItem = {
  id: 'atelier-centerpiece',
  titleAr: 'مجلد دار المدار التأسيسي',
  titleEn: 'AL-MADAR ATELIER',
  authorAr: 'دار المدار للكتاب والفنون',
  authorEn: 'AL-MADAR PRESS',
  category: 'فلسفة وعلوم',
  price: 0,
  pages: 320,
  year: 2026,
  isbn: 'ATELIER-3D',
  bindingLabel: 'تجليد أوبسيديان مذهب',
  coverImage: null,
  synopsisAr: 'نموذج العرض المعماري لدار المدار. سجّل الدخول بحساب المالك لنشر كتبك الحقيقية على هذه المنصة.',
  excerptAr: 'أهلاً بك في دار المدار — حيث تلتقي حرفة التجليد الكلاسيكي بالمعاينة ثلاثية الأبعاد والتواصل المباشر مع مالك المكتبة.',
  chapters: ['بوابة القاعة المعمارية', 'حرفة التجليد والورق', 'التواصل المباشر مع المالك'],
  palette: {
    coverHex: '#181C23',
    spineHex: '#111419',
    accentHex: '#D8AF5A',
    endpaperHex: '#252B35',
    ribbonHex: '#B68A39',
    motif: 'astrolabe',
  },
};

export const BINDING_FINISHES: {
  id: BindingFinish;
  label: string;
  coverHex: string;
  accentHex: string;
  swatchHex: string;
}[] = [
  { id: 'original', label: 'الطبعة الأصلية', coverHex: '', accentHex: '', swatchHex: '#8C6239' },
  { id: 'obsidian', label: 'قماش أوبسيديان', coverHex: '#191B1F', accentHex: '#D9A441', swatchHex: '#191B1F' },
  { id: 'parchment', label: 'كتان عاجي', coverHex: '#EAE3D2', accentHex: '#5D4E3C', swatchHex: '#EAE3D2' },
  { id: 'oxblood', label: 'جلد عنابي', coverHex: '#5C1A24', accentHex: '#E0B96C', swatchHex: '#5C1A24' },
  { id: 'sapphire', label: 'مخمل كحلي', coverHex: '#142642', accentHex: '#D18B5B', swatchHex: '#142642' },
];

export const PALETTE_PRESETS: {
  id: string;
  label: string;
  palette: Book3DPalette;
}[] = [
  {
    id: 'obsidian-gold',
    label: 'أوبسيديان مذهب',
    palette: {
      coverHex: '#161A20',
      spineHex: '#101318',
      accentHex: '#D8AF5A',
      endpaperHex: '#252B33',
      ribbonHex: '#B68A39',
      motif: 'astrolabe',
    },
  },
  {
    id: 'oxblood-heritage',
    label: 'جلد عنابي تراثي',
    palette: {
      coverHex: '#4E1821',
      spineHex: '#3A1017',
      accentHex: '#DEC074',
      endpaperHex: '#EFE5D1',
      ribbonHex: '#C99E46',
      motif: 'rosette',
    },
  },
  {
    id: 'sapphire-copper',
    label: 'كحلي نحاسي',
    palette: {
      coverHex: '#152544',
      spineHex: '#101D36',
      accentHex: '#D48A5E',
      endpaperHex: '#1E3259',
      ribbonHex: '#C2784D',
      motif: 'waves',
    },
  },
  {
    id: 'emerald-amber',
    label: 'زمردي وعنبر',
    palette: {
      coverHex: '#1F3A33',
      spineHex: '#162924',
      accentHex: '#E0B973',
      endpaperHex: '#294940',
      ribbonHex: '#C69C53',
      motif: 'prism',
    },
  },
  {
    id: 'linen-olive',
    label: 'كتان وزيتون',
    palette: {
      coverHex: '#E8E3D8',
      spineHex: '#7A8E7A',
      accentHex: '#435344',
      endpaperHex: '#D6D0C2',
      ribbonHex: '#637664',
      motif: 'arch',
    },
  },
];

export const MOTIF_OPTIONS: { id: BookMotif; label: string }[] = [
  { id: 'astrolabe', label: 'أسطرلاب فلكي' },
  { id: 'rosette', label: 'نجمة أندلسية' },
  { id: 'arch', label: 'قوس معماري' },
  { id: 'waves', label: 'موجات علمية' },
  { id: 'grid', label: 'شبكة هندسية' },
  { id: 'compass', label: 'بوصلة' },
  { id: 'prism', label: 'منشور معرفي' },
  { id: 'calligraphy', label: 'خط وزخرفة' },
];

export const STUDIO_AVATARS = [
  {
    id: 'scholar-amber',
    label: 'قارئ كلاسيكي',
    url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#1E1C1A"/><circle cx="60" cy="46" r="20" fill="#D8AF5A"/><path d="M24 108c4-22 20-32 36-32s32 10 36 32" fill="#B45309"/><circle cx="60" cy="60" r="54" fill="none" stroke="#D8AF5A" stroke-width="2" opacity="0.45"/></svg>'),
  },
  {
    id: 'architect-sage',
    label: 'معماري',
    url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#2A342C"/><rect x="26" y="26" width="68" height="68" fill="none" stroke="#D6D0C2" stroke-width="2"/><circle cx="60" cy="48" r="17" fill="#E8E3D8"/><path d="M32 94c5-16 16-24 28-24s23 8 28 24" fill="#7A8E7A"/></svg>'),
  },
  {
    id: 'astronomer-navy',
    label: 'فلكي',
    url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#14223B"/><circle cx="60" cy="60" r="44" fill="none" stroke="#D48A5E" stroke-width="1.5" stroke-dasharray="4 4"/><circle cx="60" cy="48" r="18" fill="#EAE3D2"/><path d="M28 104c6-18 18-26 32-26s26 8 32 26" fill="#D48A5E"/></svg>'),
  },
  {
    id: 'poet-burgundy',
    label: 'أديب',
    url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#461720"/><circle cx="60" cy="47" r="19" fill="#EFE5D1"/><path d="M26 106c5-20 19-28 34-28s29 8 34 28" fill="#DEC074"/></svg>'),
  },
];
