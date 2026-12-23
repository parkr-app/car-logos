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
