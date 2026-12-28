import type { IconName } from '../components/ui/Icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  hint?: string;
}

/** One-handed bottom bar: the home screen and four sections. */
export const BOTTOM_NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: 'home' },
  { to: '/hub/prayer', label: 'الصلاة', icon: 'moon' },
  { to: '/hub/quran', label: 'القرآن', icon: 'book' },
  { to: '/hub/adhkar', label: 'الأذكار', icon: 'beads' },
  { to: '/hub/more', label: 'المزيد', icon: 'settings' },
];

/** What each section holds; the first entry is shown as the large card. */
export const HUBS: Record<string, { title: string; to: string[] }[]> = {
  prayer: [{ title: 'الصلاة', to: ['/times', '/qibla', '/mosques', '/calendar'] }],
  quran: [{ title: 'القرآن', to: ['/mushaf/1', '/quran', '/khatma', '/hifz', '/bookmarks'] }],
  adhkar: [{ title: 'الأذكار', to: ['/adhkar', '/dua', '/tasbih', '/asmas', '/salih'] }],
  more: [
    { title: 'متابعتي', to: ['/habits', '/golden', '/oasis', '/analysis', '/stats', '/tawba'] },
    { title: 'التطبيق', to: ['/settings', '/downloads'] },
  ],
};

/** The few actions the home screen shows first. */
export const HOME_PRIMARY: NavItem[] = [
  { to: '/mushaf/1', label: 'المصحف', icon: 'book', hint: 'صفحة ١ من ٦٠٤' },
  { to: '/khatma', label: 'الختمة', icon: 'bookmark', hint: 'ورد يومي' },
  { to: '/adhkar', label: 'الأذكار', icon: 'beads', hint: 'صباح ومساء' },
  { to: '/qibla', label: 'القبلة', icon: 'compass', hint: 'اتجاه الكعبة' },
];

/** Everything else the app does, as one organised list instead of a wall of tiles. */
export const HOME_MORE: NavItem[] = [
  { to: '/quran', label: 'قائمة السور', icon: 'book', hint: '١١٤ سورة وتفسير' },
  { to: '/bookmarks', label: 'العلامات', icon: 'bookmark', hint: 'الآيات المحفوظة' },
  { to: '/times', label: 'مواقيت الشهر', icon: 'moon', hint: 'جدول كامل' },
  { to: '/calendar', label: 'التقويم', icon: 'sun', hint: 'مناسبات وصيام' },
  { to: '/tasbih', label: 'السبحة', icon: 'clock', hint: 'عداد وورد' },
  { to: '/hifz', label: 'وضع الحفظ', icon: 'book', hint: 'خطة حفظ ومراجعة' },
  { to: '/asmas', label: 'أسماء الله الحسنى', icon: 'beads', hint: 'ومشاركة كصورة' },
  { to: '/oasis', label: 'حديقتي', icon: 'sun' },
  { to: '/salih', label: 'صالح', icon: 'book', hint: 'تأمّل بآية وحديث' },
  { to: '/mosques', label: 'المساجد', icon: 'pin', hint: 'أقرب المساجد المشهورة' },
  { to: '/dua', label: 'الأدعية', icon: 'beads', hint: 'بصفحتها وبابها' },
  { to: '/tawba', label: 'يومياتي', icon: 'beads', hint: 'حال النهارده وخواطر' },
  { to: '/analysis', label: 'التحليل', icon: 'check', hint: 'مستوى وسلاسل' },
  { to: '/habits', label: 'العادات', icon: 'check', hint: 'يوم ذهبي' },
  { to: '/golden', label: 'اليوم الذهبي', icon: 'sun', hint: 'خريطة الشهر' },
  { to: '/stats', label: 'إحصائياتي', icon: 'check', hint: 'صلوات وختمة وأذكار' },
  { to: '/downloads', label: 'التحميل أوفلاين', icon: 'download', hint: 'صوت وتفسير' },
  { to: '/family', label: 'بيتنا', icon: 'users', hint: 'أهلك وسلسلتك' },
  { to: '/settings', label: 'الإعدادات', icon: 'settings', hint: 'الحساب والإشعارات' },
];

/** Every destination the app can reach from the home screen. */
export const HOME_ALL: NavItem[] = [...HOME_PRIMARY, ...HOME_MORE];
