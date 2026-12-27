/** How often the picture is drawn at each tenth of the way from one page to the next, held there half a second. */
addEventListener('load', async () => {
  const wait = (ms) => new Promise((go) => setTimeout(go, ms));
  const frame = () => new Promise((go) => requestAnimationFrame(go));
  await wait(7000);
  const free = document.createElement('style');
  free.textContent = 'html { scroll-snap-type: none !important }';
  document.head.append(free);
  const pages = document.querySelectorAll('[data-page]');
  const high = pages[0].offsetHeight;
  for (let page = 0; page < pages.length; page++) {
    scrollTo(0, page * high);
    await wait(900);
  }
  const held = [];
  for (let tenth = 0; tenth <= (pages.length - 1) * 10; tenth++) {
    const from = performance.now();
    for (let i = 0; performance.now() - from < 480; i++) {
      scrollTo(0, (tenth / 10) * high + (i % 2) * 0.8);
      await frame();
    }
    held.push([tenth / 10, from, performance.now()]);
  }
  await wait(1200);
  window.__done = JSON.stringify(
    held.map(([place, from, to]) => {
      const at = window.__stage.map(([time]) => time).filter((t) => t > from + 100 && t < to);
      return [place, Math.round((1000 * (at.length - 1)) / (at[at.length - 1] - at[0]))];
    })
  );
});
