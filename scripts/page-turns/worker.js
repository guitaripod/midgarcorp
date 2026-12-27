/** Put in front of a page's drawing worker: tells the page when each of its frames began and how long it took. */
{
  const told = new BroadcastChannel('stage-frames');
  const own = self.requestAnimationFrame?.bind(self);
  let frames = [];
  if (own)
    self.requestAnimationFrame = (work) =>
      own((time) => {
        const from = performance.now();
        work(time);
        frames.push([performance.timeOrigin + from, performance.now() - from]);
        if (frames.length < 30) return;
        told.postMessage(frames);
        frames = [];
      });
}
