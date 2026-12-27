/// Where a press on "Get Tailscode" goes: straight to the App Store on an iPhone or an iPad, and to
/// the sheet with every way to get the app anywhere else. An iPad calls itself a Mac, with touch.
export function goesToStore(agent: string, touches: number): boolean {
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touches > 1);
}

/// Takes a link to a part this page once had on to the tour, which has that part now.
export function followOldLink() {
  const tour = document.querySelector<HTMLAnchorElement>('[data-topics]');
  const id = location.hash.slice(1);
  if (tour && !document.getElementById(id) && tour.dataset.topics?.split(' ').includes(id))
    location.replace(`${tour.href}#${id}`);
}

/// Lets the keyboard reach what scrolls sideways, while there is more of it than fits.
export function reachRows() {
  const measure = new ResizeObserver((rows) => {
    for (const { target } of rows) {
      const row = target as HTMLElement;
      if (row.scrollWidth > row.clientWidth + 1) row.tabIndex = 0;
      else row.removeAttribute('tabindex');
    }
  });
  for (const row of document.querySelectorAll('[data-row]')) measure.observe(row);
}

/// What the header wears: only the sky at the top of a page, in light words on the night and dark
/// ones on the dawn, and a bar in the colour of what it is over once the page has moved.
export function wornOver(day: boolean, moved: boolean): 'night' | 'day' | 'dawn' | undefined {
  if (day) return moved ? 'day' : 'dawn';
  return moved ? 'night' : undefined;
}

/// Opens the ways to get the app, and dresses the header for what it is over. Its button waits while
/// one of the page's own is in view. Where the page turns through a day, the day dresses the header itself, and a
/// header marked `data-worn` keeps what it came in.
export function startShell() {
  const sheet = document.querySelector<HTMLDialogElement>('[data-sheet]');
  const bar = document.querySelector<HTMLElement>('[data-bar]');
  const store = bar?.querySelector<HTMLAnchorElement>('[data-get]')?.dataset.get ?? '';
  const direct = goesToStore(navigator.userAgent, navigator.maxTouchPoints);

  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest?.<HTMLAnchorElement>('[data-get]');
    if (!link || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    if (direct) location.href = store;
    else sheet?.showModal();
  });

  sheet?.addEventListener('click', (event) => {
    if (event.target === sheet) sheet.close();
  });

  const seen = new Set<Element>();
  const quiet = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries)
      if (isIntersecting) seen.add(target);
      else seen.delete(target);
    bar?.toggleAttribute('data-quiet', seen.size > 0);
  });
  for (const own of document.querySelectorAll('main [data-get]')) quiet.observe(own);

  const day = document.querySelector<HTMLElement>('[data-day]');
  const paint = () => {
    if (!bar || 'worn' in bar.dataset || 'story' in document.documentElement.dataset) return;
    const over = wornOver(!!day && day.getBoundingClientRect().top < 40, scrollY > 24);
    if (over) bar.dataset.over = over;
    else delete bar.dataset.over;
  };
  addEventListener('scroll', paint, { passive: true });
  paint();
}
