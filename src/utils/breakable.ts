const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/// A command as HTML that may wrap after each slash of a path or address, so a long one breaks
/// between its parts and not inside a name. Copying it still gives the command as it is.
export const breakable = (command: string): string =>
  command.replace(/[&<>"]/g, (character) => ESCAPES[character]).replace(/\/+/g, '$&<wbr>');
