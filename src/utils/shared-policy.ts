import bugBoard from '../content/legal/shared/bug-board.html?raw';
import bugBoardKids from '../content/legal/shared/bug-board-kids.html?raw';

/** The sections more than one policy has, each written once in src/content/legal/shared. */
const SECTIONS = {
  'bug-board': bugBoard,
  'bug-board-kids': bugBoardKids,
} as const;

export type SharedSectionName = keyof typeof SECTIONS;

/** What a shared section calls the app and its page in one policy. */
export interface SharedSectionWords {
  app: string;
  title: string;
}

const MARKER = /<!-- shared: ([a-z-]+), ([^<>]+?) -->/g;

/** One shared section as HTML, with the app's name and the title the page has in that app put in. */
export function sharedSection(name: string, words: SharedSectionWords): string {
  if (!isSharedSection(name)) {
    throw new Error(`"${name}" is not a section in src/content/legal/shared`);
  }
  return SECTIONS[name].replaceAll('{app}', words.app).replaceAll('{title}', words.title).trimEnd();
}

/**
 * The same section's paragraphs as plain text with typographic apostrophes, for a policy page that
 * lays out its sections itself.
 */
export function sharedParagraphs(name: SharedSectionName, words: SharedSectionWords): string[] {
  return [...sharedSection(name, words).matchAll(/<p>(.*?)<\/p>/gs)].map((match) =>
    match[1].replaceAll("'", '’')
  );
}

/** A policy with every `<!-- shared: name, Title -->` marker replaced by the section it names. */
export function withSharedSections(html: string, app: string): string {
  return html.replace(MARKER, (_, name: string, title: string) =>
    sharedSection(name, { app, title })
  );
}

/** True when a section of this name is written in src/content/legal/shared. */
function isSharedSection(name: string): name is SharedSectionName {
  return Object.hasOwn(SECTIONS, name);
}
