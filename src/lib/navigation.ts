import type { IconName } from '../components/ui/Icon';

export interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  hint?: string;
}

/** One-handed bottom bar: five destinations, nothing more. */
export const BOTTOM_NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: 'home' },
  { to: '/quran', label: 'السور', icon: 'book' },
  { to: '/adhkar', label: 'الأذكار', icon: 'beads' },
  { to: '/qibla', label: 'القبلة', icon: 'compass' },
  { to: '/settings', label: 'الإعدادات', icon: 'settings' },
];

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
  { to: '/oasis', label: 'الواحة', icon: 'sun', hint: 'نبته لكل يوم ذهبي' },
  { to: '/salih', label: 'صالح', icon: 'book', hint: 'تأمّل بآية وحديث' },
  { to: '/mosques', label: 'المساجد', icon: 'pin', hint: 'أقرب المساجد المشهورة' },
  { to: '/dua', label: 'الأدعية', icon: 'beads', hint: 'بصفحتها وبابها' },
  { to: '/tawba', label: 'يومياتي', icon: 'beads', hint: 'حال النهارده وخواطر' },
  { to: '/analysis', label: 'التحليل', icon: 'check', hint: 'مستوى وسلاسل' },
  { to: '/habits', label: 'العادات', icon: 'check', hint: 'يوم ذهبي' },
  { to: '/stats', label: 'إحصائياتي', icon: 'check', hint: 'صلوات وختمة وأذكار' },
  { to: '/downloads', label: 'التحميل أوفلاين', icon: 'download', hint: 'صوت وتفسير' },
  { to: '/settings', label: 'الإعدادات', icon: 'settings', hint: 'الحساب والإشعارات' },
];

/**
 * The home screen's one list, grouped by what the reader came to do.
 *
 * Nothing here repeats a bottom-bar destination: the bar is always on screen,
 * so a second tile for الأذكار or القبلة is noise (audit N-32). الواحة is
 * reachable at /oasis and is deliberately in no group: it stays unadvertised
 * as its own destination (audit N-36).
 */
export const HOME_GROUPS: { title: string; to: string[] }[] = [
  { title: 'عبادة', to: ['/dua', '/tasbih', '/asmas'] },
  { title: 'متابعة', to: ['/habits', '/analysis', '/stats', '/tawba'] },
  { title: 'المصحف', to: ['/bookmarks', '/hifz', '/downloads'] },
  { title: 'أخرى', to: ['/calendar', '/times', '/salih', '/mosques'] },
];

/** Every destination the app can reach from the home screen. */
export const HOME_ALL: NavItem[] = [...HOME_PRIMARY, ...HOME_MORE];
