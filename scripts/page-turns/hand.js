/** How many pictures of a film come up while a finger turns what is in it, and the longest wait for one. */
addEventListener('load', () => {
  const slider = document.querySelector('[data-turn]');
  const film = slider.closest('[data-page]').querySelector('video');
  const [shown, drags] = [[], []];
  const next = () =>
    film.requestVideoFrameCallback((time, { mediaTime }) => {
      shown.push([time, mediaTime]);
      next();
    });
  next();
  slider.addEventListener('pointerdown', ({ timeStamp }) => drags.push([timeStamp]));
  for (const end of ['pointerup', 'pointercancel'])
    slider.addEventListener(end, ({ timeStamp, type }) => {
      drags.at(-1).push(timeStamp, type, Number(slider.getAttribute('aria-valuenow')));
      if (drags.length === 2) setTimeout(tell, 900);
    });
  const tell = () => {
    window.__done = JSON.stringify(
      drags.map(([from, to, end, degrees]) => {
        const at = shown.map(([time]) => time).filter((time) => time >= from && time <= to);
        const gaps = at.slice(1).map((time, i) => time - at[i]);
        const pace = Math.round((1000 * gaps.length) / (at.at(-1) - at[0]));
        return [end, degrees, pace, Math.round(Math.max(...gaps)), film.currentSrc.includes('av1')];
      })
    );
  };
});
