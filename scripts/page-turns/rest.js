/** How often the picture is drawn while each page stands, and the longest it stood still. */
addEventListener('load', async () => {
  const wait = (ms) => new Promise((go) => setTimeout(go, ms));
  await wait(7000);
  const pages = document.querySelectorAll('[data-page]');
  const high = pages[0].offsetHeight;
  const stood = [];
  for (let page = 0; page < pages.length; page++) {
    scrollTo(0, page * high);
    await wait(1500);
    const from = performance.now();
    await wait(4000);
    stood.push([page, from, performance.now()]);
  }
  await wait(1500);
  window.__done = JSON.stringify(
    stood.map(([page, from, to]) => {
      const at = window.__stage.map(([time]) => time).filter((time) => time > from && time < to);
      const gaps = at.slice(1).map((time, i) => time - at[i]);
      const pace = (1000 * gaps.length) / (at[at.length - 1] - at[0]);
      return [page, Math.round(pace), Math.round(Math.max(...gaps))];
    })
  );
});
