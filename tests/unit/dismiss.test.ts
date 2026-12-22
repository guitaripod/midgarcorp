import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeOnOutsideClick } from '../../src/utils/dismiss';

let open = false;
let touch = true;
const close = vi.fn(() => {
  open = false;
});

document.body.innerHTML = `
  <header><button id="search">search</button><div id="menu"><a id="item" href="#item">item</a></div></header>
  <main><header><a id="under" href="#under">under the finger</a></header></main>`;
const element = (id: string) => document.getElementById(id) as HTMLElement;
window.matchMedia = vi.fn(() => ({ matches: touch }) as MediaQueryList);
closeOnOutsideClick(element('menu'), () => open, close);

/** Clicks an element and says whether its own handler ran and its link would be followed. */
function click(id: string) {
  const handler = vi.fn();
  element(id).addEventListener('click', handler, { once: true });
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  element(id).dispatchEvent(event);
  element(id).removeEventListener('click', handler);
  return { ran: handler.mock.calls.length === 1, followed: !event.defaultPrevented };
}

describe('closeOnOutsideClick', () => {
  beforeEach(() => {
    open = true;
    touch = true;
    close.mockClear();
  });

  it('only closes the menu when a finger taps a link outside it', () => {
    expect(click('under')).toEqual({ ran: false, followed: false });
    expect(close).toHaveBeenCalledOnce();
    expect(click('under')).toEqual({ ran: true, followed: true });
  });

  it('lets a mouse click close the menu and follow the link', () => {
    touch = false;
    expect(click('under')).toEqual({ ran: true, followed: true });
    expect(close).toHaveBeenCalledOnce();
  });

  it("lets a tap on the header's own buttons through", () => {
    expect(click('search')).toEqual({ ran: true, followed: true });
    expect(close).toHaveBeenCalledOnce();
  });

  it('leaves the menu alone when the tap is inside it', () => {
    expect(click('item')).toEqual({ ran: true, followed: true });
    expect(close).not.toHaveBeenCalled();
  });
});
