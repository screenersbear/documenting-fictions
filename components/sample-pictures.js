// The sample shoot's photos (the guided layer): plain stand-ins, drawn on the
// phone, so no real person's picture is ever in it. Each is a soft colour
// with a simple figure and SAMPLE PHOTO in the corner, 3:4 like a portrait.
// Board pictures are lighter, colour swatches with a line across.
// window.DFSamplePictures. (Loaded before app.js.)
(function () {
  'use strict';
  const FINALS = ['#D9A59B', '#C7B9A6', '#9FB4AE', '#E2C38F', '#B8C4D6', '#CFA9B8'];
  const BOARD = ['#E8D9C4', '#B9C9C2', '#E6C2B4', '#C9CED9'];
  const W = 600;
  const H = 800;

  function canvas() {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  }
  function tag(g) {
    g.fillStyle = 'rgba(49, 61, 69, .55)';
    g.font = '700 22px sans-serif';
    g.fillText('SAMPLE PHOTO', 28, H - 32);
  }
  // A portrait: the figure a little off centre, a step further each time.
  function portrait(color, n) {
    const c = canvas();
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    const x = W / 2 + ((n % 3) - 1) * 60;
    g.fillStyle = 'rgba(49, 61, 69, .28)';
    g.beginPath(); g.arc(x, 330, 105, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(x, H + 40, 230, 320, 0, Math.PI, 0); g.fill();
    tag(g);
    return c.toDataURL('image/jpeg', 0.8);
  }
  function swatch(color) {
    const c = canvas();
    const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255, 255, 255, .45)'; g.fillRect(0, H * 0.62, W, 90);
    tag(g);
    return c.toDataURL('image/jpeg', 0.8);
  }

  // { board: [data address], finals: [data address] }
  function draw() {
    return { board: BOARD.map(swatch), finals: FINALS.map(portrait) };
  }

  window.DFSamplePictures = { draw };
})();
