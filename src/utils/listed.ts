/// Items as they are said in a sentence: "iPhone, iPad and Mac".
export const listed = (items: string[]): string =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items.join('');
