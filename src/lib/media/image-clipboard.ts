function buildProxyUrl(imageUrl: string): string {
  return `/api/image-proxy?url=${encodeURIComponent(imageUrl)}`;
}

async function convertBlobToPngBlob(sourceBlob: Blob): Promise<Blob> {
  const objectUrl = URL.createObjectURL(sourceBlob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || 800;
    const height = img.naturalHeight || 450;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }

    ctx.drawImage(img, 0, 0, width, height);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG conversion failed'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function copyImageToClipboard(imageUrl: string): Promise<void> {
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Image clipboard API unavailable');
  }

  const res = await fetch(buildProxyUrl(imageUrl));
  if (!res.ok) {
    throw new Error('Unable to load image via proxy');
  }

  const blob = await res.blob();
  const pngBlob = blob.type === 'image/png' ? blob : await convertBlobToPngBlob(blob);

  await navigator.clipboard.write([
    new ClipboardItem({
      'image/png': pngBlob,
    }),
  ]);
}

export async function downloadImageFile(imageUrl: string, fallbackName: string): Promise<void> {
  const res = await fetch(buildProxyUrl(imageUrl));
  if (!res.ok) {
    throw new Error('Unable to download image via proxy');
  }

  const blob = await res.blob();
  const extFromType = blob.type.split('/')[1]?.split('+')[0] || 'png';
  const safeBase = fallbackName.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase() || 'repopost-media';
  const fileName = `${safeBase}.${extFromType}`;

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
