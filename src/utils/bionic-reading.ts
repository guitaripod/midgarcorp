export interface BionicPart {
  bold: string;
  rest: string;
}

/// Text as its words and the gaps between them, each word split where bionic reading stops the
/// bold: after its first 40%, and at least one character.
export const bionicParts = (text: string): BionicPart[] =>
  text
    .split(/(\s+)/)
    .filter(Boolean)
    .map((part) => {
      const bold = part.trim() ? Math.max(1, Math.ceil(part.length * 0.4)) : 0;
      return { bold: part.slice(0, bold), rest: part.slice(bold) };
    });
