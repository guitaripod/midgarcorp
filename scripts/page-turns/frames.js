/** Keeps what the drawing worker tells (`worker.js`) in `window.__stage`, in the page's own time. */
(() => {
  const kept = (window.__stage = []);
  new BroadcastChannel('stage-frames').onmessage = ({ data }) =>
    kept.push(...data.map(([at, took]) => [at - performance.timeOrigin, took]));
})();
