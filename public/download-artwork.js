const link = document.querySelector('.art-actions a[href*="/1686,"]');
if (link) {
  link.addEventListener('click', async (event) => {
    event.preventDefault();
    const label = link.textContent ?? 'Download';
    link.textContent = 'Preparing download…';
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error(String(response.status));
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `${location.pathname.split('/').filter(Boolean).pop() ?? 'artwork'}-1686.jpg`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      link.textContent = 'Download started ✓';
    } catch {
      link.textContent = label;
      window.open(link.href, '_blank', 'noopener');
    }
    setTimeout(() => { link.textContent = label; }, 3000);
  });
}
