const grid = document.querySelector('.grid');

if (grid) {
  const search = document.querySelector('input[type="search"]');
  const count = document.querySelector('.count');
  const missing = document.querySelector('.missing');
  const buttons = [...document.querySelectorAll('.toggle button')];
  const tiles = [...grid.querySelectorAll('.tile')];
  const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let variant = 'color';

  const update = () => {
    const query = plain(search.value.trim());
    let shown = 0;
    for (const tile of tiles) {
      const visible = plain(tile.dataset.search).includes(query) && (variant === 'color' || 'mono' in tile.dataset);
      tile.hidden = !visible;
      shown += visible;
    }
    count.textContent = `${shown} ${shown === 1 ? 'logo' : 'logos'}`;
    missing.hidden = shown > 0;
  };

  search.addEventListener('input', update);
  for (const button of buttons)
    button.addEventListener('click', () => {
      variant = button.value;
      grid.dataset.variant = variant;
      buttons.forEach((other) => other.setAttribute('aria-pressed', String(other === button)));
      for (const tile of tiles)
        if ('mono' in tile.dataset || variant === 'color')
          tile.querySelector('img').src = `webp/m/${tile.dataset.slug}${variant === 'color' ? '' : `-${variant}`}.webp`;
      update();
    });
  update();
}

for (const button of document.querySelectorAll('.code button'))
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(button.previousElementSibling.textContent);
    button.textContent = 'Copied';
    setTimeout(() => (button.textContent = 'Copy'), 1500);
  });

const sizer = document.querySelector('.sizer');

if (sizer) {
  const slider = sizer.querySelector('input');
  const label = sizer.querySelector('output');
  const presets = [...sizer.querySelectorAll('button')];
  const images = [...document.querySelectorAll('.preview img')];
  const saves = [...document.querySelectorAll('.save')];
  const sizes = [...document.querySelectorAll('[data-role="size"]')];
  const urls = [...document.querySelectorAll('[data-role="url"]')];
  const siteUrl = document.querySelector('meta[property="og:url"]').content.replace(/brands\/.*/, '');
  const RETINA = 2;

  const SMALL_UP_TO = 48;

  const artworkFor = ({ dataset }, px) =>
    dataset.small && px <= SMALL_UP_TO
      ? { file: dataset.small, vector: 'smallSvg' in dataset }
      : { file: dataset.file, vector: 'svg' in dataset };

  const sourceFor = (image, px) => {
    const { file, vector } = artworkFor(image, px);
    if (vector) return `svg/${file}.svg`;
    const folder = px * RETINA <= 64 ? 's' : px * RETINA <= 192 ? 'm' : 'l';
    return `webp/${folder}/${file}.webp`;
  };

  const resize = (px) => {
    slider.value = px;
    label.textContent = `${px} px`;
    document.querySelector('.previews').style.setProperty('--size', `${px}px`);
    presets.forEach((preset) => preset.setAttribute('aria-pressed', String(Number(preset.value) === px)));
    for (const image of images) {
      image.width = px;
      image.height = px;
      const source = `../../${sourceFor(image, px)}`;
      if (image.getAttribute('src') !== source) image.src = source;
    }
    for (const save of saves) save.textContent = `Download PNG ${px} px`;
    for (const size of sizes) size.textContent = size.textContent.startsWith('"') ? `"${px}"` : px;
    for (const url of urls) url.textContent = `"${siteUrl}${sourceFor(images[0], px)}"`;
  };

  const save = async (image) => {
    const px = Number(slider.value);
    const { file } = artworkFor(image, px);
    const original = new Image();
    original.src = `../../png/l/${file}.png`;
    await original.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: px, height: px });
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(original, 0, 0, px, px);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${file}-${px}.png` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  slider.addEventListener('input', () => resize(Number(slider.value)));
  presets.forEach((preset) => preset.addEventListener('click', () => resize(Number(preset.value))));
  saves.forEach((button, i) => button.addEventListener('click', () => save(images[i])));
  [sizer, ...saves].forEach((element) => (element.hidden = false));
  resize(Number(slider.value));
}
