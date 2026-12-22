const touchScreen = '(hover: none)';

/// Closes an open menu on a click outside `root`, the element holding the menu and its button.
/// On a touch screen that tap does nothing else, as with a system menu, instead of also
/// following whatever lies under the finger. A mouse click, and any tap on the bar the menu
/// hangs from, goes on to what it landed on.
export function closeOnOutsideClick(
  root: Element | null,
  isOpen: () => boolean,
  close: () => void
): void {
  const bar = root?.closest('header');
  document.addEventListener(
    'click',
    (event) => {
      const { target } = event;
      if (!isOpen() || !(target instanceof Element) || root?.contains(target)) return;
      close();
      if (bar?.contains(target) || !window.matchMedia(touchScreen).matches) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true
  );
}
