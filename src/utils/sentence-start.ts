/// A repo's description opened like a sentence: a first word written all in small letters gets its
/// capital, and a name with one of its own, such as iOS or macOS, stays as it is.
export const sentenceStart = (text: string): string =>
  /^[a-z]+(?=[\s,:;]|$)/.test(text) ? text.charAt(0).toUpperCase() + text.slice(1) : text;
