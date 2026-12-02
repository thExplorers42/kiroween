// Shared mock content for the design variants: the real saved analysis of the bundled dal photo.
window.FEED = {
  img: (k) => `../../public/samples/${k}.jpg`,
  meal: {
    photo: 'dal',
    label: 'Lunch',
    time: '1:10 PM',
    items: [
      { name: 'Yellow dal', short: 'Dal', portion: '1 bowl', kcal: 360, bbox: [0.36, 0.3, 0.3, 0.32] },
      { name: 'White rice', short: 'Rice', portion: '1 plate', kcal: 325, bbox: [0.6, 0.03, 0.36, 0.32] },
      { name: 'Rotis', short: 'Rotis', portion: '3 medium', kcal: 210, bbox: [0.02, 0.38, 0.4, 0.34] },
      { name: 'Cucumber raita', short: 'Raita', portion: 'Small bowl', kcal: 70, bbox: [0.7, 0.6, 0.2, 0.2] },
    ],
  },
  today: [
    { photo: 'breakfast', label: 'Breakfast', time: '8:10 AM', kcal: 534, bitten: true },
    { photo: 'dal', label: 'Lunch', time: '1:10 PM', kcal: 965 },
    { photo: 'snack', label: 'Snack', time: '4:30 PM', unlogged: true },
  ],
};
// A circular crop of one item, cut from the photo by its bounding box.
window.cropStyle = (bbox, size) => {
  const [x, y, w, h] = bbox;
  const side = Math.max(w, h) * 1.1;
  const scale = size / side;
  const cx = (x + w / 2) * scale, cy = (y + h / 2) * scale;
  return `background-size:${scale}px ${scale}px;background-position:${size / 2 - cx}px ${size / 2 - cy}px`;
};
