/* Helpers for pictures drawn on a canvas and sent to the group. */

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
export const loadPhoto = async (id: number) => (await loadImage(`/players/player-${id}.jpg`)) ?? loadImage(`/players/player-${id}.png`);

/** Opens the phone's share sheet, or downloads the picture where there is none. */
export const sharePicture = (canvas: HTMLCanvasElement, fileName: string) =>
  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      // Closing the share sheet rejects; nothing to do then.
      await navigator.share({ files: [file] }).catch(() => {});
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }, 'image/png');
