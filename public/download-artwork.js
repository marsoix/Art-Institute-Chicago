const mainImage = document.querySelector('main img[src*="/iiif/2/"]');
const match = mainImage?.src.match(/\/iiif\/2\/([^/]+)\//);
const imageId = match?.[1];
const base = imageId ? `https://www.artic.edu/iiif/2/${imageId}/full/` : null;
const highResUrl = base ? `${base}1686,/0/default.jpg` : null;
const previewUrl = base ? `${base}843,/0/default.jpg` : null;
const alt = document.querySelector('h1')?.textContent?.trim() || 'Artwork preview';
const filename = `${location.pathname.split('/').filter(Boolean).pop() || 'artwork'}-1686.jpg`;

function ensureModal() {
  let dialog = document.getElementById('art-image-modal');
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'art-image-modal';
  dialog.className = 'art-modal';
  dialog.innerHTML = '<div class="art-modal-inner"><button type="button" class="art-modal-close" aria-label="Close preview">×</button><img class="art-modal-img" alt=""><p class="art-modal-hint">Right-click → Save image as…</p></div>';
  document.body.appendChild(dialog);
  dialog.querySelector('.art-modal-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  return dialog;
}

function showPreview(src) {
  if (!src) return;
  const dialog = ensureModal();
  const image = dialog.querySelector('.art-modal-img');
  image.src = src;
  image.alt = alt;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

async function downloadImage(url) {
  const response = await fetch(url, { credentials: 'omit' });
  if (!response.ok) throw new Error(String(response.status));
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('Unexpected response');
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

const downloadButton = document.querySelector('[data-art-download]');
if (downloadButton && highResUrl) {
  downloadButton.addEventListener('click', async () => {
    const label = downloadButton.textContent;
    downloadButton.disabled = true;
    downloadButton.textContent = 'Preparing…';
    try {
      await downloadImage(highResUrl);
      downloadButton.textContent = 'Download started ✓';
    } catch {
      downloadButton.textContent = label;
      showPreview(highResUrl);
    }
    downloadButton.disabled = false;
    setTimeout(() => { downloadButton.textContent = label; }, 3000);
  });
}

const viewButton = document.querySelector('[data-art-view]');
if (viewButton) {
  viewButton.addEventListener('click', () => showPreview(previewUrl));
}
