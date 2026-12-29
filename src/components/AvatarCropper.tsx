import { useEffect, useMemo, useState } from 'react';

type Props = {
  file: File;
  english: boolean;
  onCancel: () => void;
  onConfirm: (file: File) => void;
};

const viewportSize = 240;

export function AvatarCropper({ file, english, onCancel, onConfirm }: Props) {
  const [source, setSource] = useState('');
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [horizontal, setHorizontal] = useState(50);
  const [vertical, setVertical] = useState(50);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const geometry = useMemo(() => {
    if (!dimensions.width || !dimensions.height) return null;
    const baseScale = viewportSize / Math.min(dimensions.width, dimensions.height);
    const width = dimensions.width * baseScale * zoom;
    const height = dimensions.height * baseScale * zoom;
    return {
      width,
      height,
      left: (viewportSize - width) * horizontal / 100,
      top: (viewportSize - height) * vertical / 100,
    };
  }, [dimensions, horizontal, vertical, zoom]);

  async function confirmCrop() {
    if (!source || !dimensions.width || !dimensions.height || !geometry) return;
    setBusy(true); setError('');
    try {
      const image = new Image();
      image.src = source;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('image-load-failed'));
      });
      const baseScale = viewportSize / Math.min(dimensions.width, dimensions.height);
      const cropSize = viewportSize / (baseScale * zoom);
      const sourceX = (dimensions.width - cropSize) * horizontal / 100;
      const sourceY = (dimensions.height - cropSize) * vertical / 100;
      const canvas = document.createElement('canvas');
      canvas.width = 512; canvas.height = 512;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('canvas-unavailable');
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, sourceX, sourceY, cropSize, cropSize, 0, 0, 512, 512);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('canvas-export-failed')), 'image/png'));
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'avatar';
      onConfirm(new File([blob], `${baseName}-avatar.png`, { type: 'image/png', lastModified: Date.now() }));
    } catch {
      setError(english ? 'The image could not be cropped. Try another file.' : 'No se pudo recortar la imagen. Prueba con otro archivo.');
      setBusy(false);
    }
  }

  return (
    <div className="avatar-crop-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section className="avatar-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title">
        <div className="avatar-crop-heading"><div><p className="section-index">OCELWAVE / PROFILE</p><h2 id="avatar-crop-title">{english ? 'Adjust profile photo' : 'Ajustar foto de perfil'}</h2><p>{english ? 'Move and zoom the image before saving.' : 'Mueve y acerca la imagen antes de guardarla.'}</p></div><button className="avatar-crop-close" type="button" onClick={onCancel} aria-label={english ? 'Close' : 'Cerrar'}>×</button></div>
        <div className="avatar-crop-stage" style={{ width: viewportSize, height: viewportSize }}>
          {source && <img src={source} alt={english ? 'Image crop preview' : 'Vista previa del recorte'} onLoad={(event) => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} style={geometry ? { width: geometry.width, height: geometry.height, left: geometry.left, top: geometry.top } : undefined} />}
          <span className="avatar-crop-mask" aria-hidden="true" />
        </div>
        <div className="avatar-crop-controls">
          <label>{english ? 'Zoom' : 'Zoom'}<input type="range" min="1" max="3" step="0.05" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /><span>{zoom.toFixed(2)}×</span></label>
          <label>{english ? 'Horizontal position' : 'Posición horizontal'}<input type="range" min="0" max="100" value={horizontal} onChange={(event) => setHorizontal(Number(event.target.value))} /><span>{horizontal}%</span></label>
          <label>{english ? 'Vertical position' : 'Posición vertical'}<input type="range" min="0" max="100" value={vertical} onChange={(event) => setVertical(Number(event.target.value))} /><span>{vertical}%</span></label>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="avatar-crop-actions"><button className="button button-outline" type="button" onClick={onCancel} disabled={busy}>{english ? 'Cancel' : 'Cancelar'}</button><button className="button button-primary" type="button" onClick={() => void confirmCrop()} disabled={busy || !geometry}>{busy ? (english ? 'Processing…' : 'Procesando…') : (english ? 'Use this photo' : 'Usar esta foto')} ↗</button></div>
      </section>
    </div>
  );
}
