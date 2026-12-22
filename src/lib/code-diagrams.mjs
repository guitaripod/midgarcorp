const drawing = /[\u2500-\u257f↑↓↖↗↘↙]/;

/// Keeps the lines of a drawing whole. A wrapped line breaks a diagram apart, so a code block that
/// draws with box characters or vertical arrows scrolls sideways where other code wraps.
export const diagrams = {
  name: 'diagrams',
  pre(node) {
    if (!drawing.test(this.source)) return;
    node.properties.class += ' diagram';
    node.properties.style = node.properties.style.replace(
      'white-space: pre-wrap; word-wrap: break-word;',
      'white-space: pre;'
    );
  },
};
