/**
 * Whether text is clearly not English. Redline reads English only, and a model
 * asked about another language would answer as if it could be relied on.
 *
 * In English prose at least a fifth of the words come from this list, and lists
 * of names and fees still have some. In other languages that use the same
 * alphabet hardly any do.
 */
const COMMON_WORDS = new Set(
  "the of and to a in is be by or for any this that with will shall not as on it are from at may you your which if has have an all must under".split(" "),
);
const LEAST_SHARE = 0.1;
/** Fewer words than this are too few to judge by. */
const FEWEST_WORDS = 60;

export function isClearlyNotEnglish(text: string): boolean {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (letters >= FEWEST_WORDS && latin < letters / 2) return true;
  const words = text.toLowerCase().match(/[\p{L}\p{M}'’]+/gu) ?? [];
  if (words.length < FEWEST_WORDS) return false;
  return words.filter((word) => COMMON_WORDS.has(word)).length < words.length * LEAST_SHARE;
}
