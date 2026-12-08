/**
 * MediaLit returns the uploaded media (including originalFileName and
 * caption) in a `media` HTTP response header when a resumable upload
 * finishes. Header values must be ByteStrings (every char code <= 255), so a
 * name like "prikaz-slučaja.jpg" makes the final chunk fail with a 500:
 * "Cannot convert argument to a ByteString because the character at index N
 * has a value greater than 255".
 *
 * Until MediaLit encodes that header, keep these values plain ASCII:
 * transliterate Serbian Latin and Cyrillic, strip other diacritics, and
 * replace anything left that is not printable ASCII.
 */

const TRANSLITERATION: Record<string, string> = {
    // Serbian/Croatian Latin letters that do not decompose into base + accent
    đ: "dj",
    Đ: "Dj",
    // Serbian Cyrillic
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    ђ: "dj",
    е: "e",
    ж: "z",
    з: "z",
    и: "i",
    ј: "j",
    к: "k",
    л: "l",
    љ: "lj",
    м: "m",
    н: "n",
    њ: "nj",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    ћ: "c",
    у: "u",
    ф: "f",
    х: "h",
    ц: "c",
    ч: "c",
    џ: "dz",
    ш: "s",
    А: "A",
    Б: "B",
    В: "V",
    Г: "G",
    Д: "D",
    Ђ: "Dj",
    Е: "E",
    Ж: "Z",
    З: "Z",
    И: "I",
    Ј: "J",
    К: "K",
    Л: "L",
    Љ: "Lj",
    М: "M",
    Н: "N",
    Њ: "Nj",
    О: "O",
    П: "P",
    Р: "R",
    С: "S",
    Т: "T",
    Ћ: "C",
    У: "U",
    Ф: "F",
    Х: "H",
    Ц: "C",
    Ч: "C",
    Џ: "Dz",
    Ш: "S",
};

export function toHeaderSafeText(value: string): string {
    const withoutDiacritics = Array.from(value)
        .map((char) => TRANSLITERATION[char] ?? char)
        .join("")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    // Per code point (not per UTF-16 unit), so an emoji becomes one "_".
    return Array.from(withoutDiacritics)
        .map((char) => (/^[\x20-\x7e]$/.test(char) ? char : "_"))
        .join("");
}
