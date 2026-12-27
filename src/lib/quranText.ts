/**
 * The one place that knows how an ayah is drawn.
 *
 * The stored text is the canonical Tanzil edition, copied verbatim: ayah 1 of
 * every surah except 1 and 9 begins with the basmala, exactly as the edition
 * prints it. Noor draws that basmala as its own header line above the surah, so
 * every screen asks here for the words to show instead of trimming the text
 * itself. Nothing is removed from storage.
 */

/** The basmala as the canonical edition writes it, without marks (for matching). */
const BASMALA = 'بسم الله الرحمن الرحيم';

/**
 * The basmala exactly as the Qur'an file carries it: 1:1 is the basmala, and
 * every surah-opening ayah begins with the same string. Drawn from the data so
 * it cannot drift from the text, with the kashida and the mark order intact.
 */
export function basmalaText(quran?: { surahs: { ayahs: string[] }[] } | null): string {
  return quran?.surahs?.[0]?.ayahs?.[0] ?? '';
}

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

const bare = (text: string) =>
  text
    .replace(MARKS, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim();

/** True when this ayah carries the basmala in storage (ayah 1, surahs other than 1 and 9). */
export function hasStoredBasmala(surah: number, ayah: number): boolean {
  return ayah === 1 && surah !== 1 && surah !== 9;
}

/**
 * The words of an ayah as a screen should show them: the stored basmala is
 * dropped when the screen already draws it as a header.
 */
export function displayAyahText(surah: number, ayah: number, text: string): string {
  if (!hasStoredBasmala(surah, ayah)) return text;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 4) return text;
  if (bare(words.slice(0, 4).join(' ')) !== BASMALA) return text;
  return words.slice(4).join(' ');
}

/** The basmala words that sit in storage at the head of ayah 1, for tools and tests. */
export function storedBasmalaWords(text: string): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const candidate = words.slice(0, 4).join(' ');
  return bare(candidate) === BASMALA ? words.slice(0, 4) : [];
}
