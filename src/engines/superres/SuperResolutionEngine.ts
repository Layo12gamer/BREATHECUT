export interface SuperResolutionCapabilities {
  readonly webgl2: boolean;
  readonly webgpu: boolean;
  readonly canvas2d: boolean;
  readonly aiModelAvailable: boolean;
  readonly recommendedMethod: string;
  readonly requirementsNote: string;
}

export interface UpscaleResult {
  readonly dataUrl: string;
  readonly width: number;
  readonly height: number;
  readonly method: 'progressive-bicubic-unsharp';
}

export function detectSuperResolutionCapabilities(): SuperResolutionCapabilities {
  if (typeof window === 'undefined') {
    return {
      webgl2: false,
      webgpu: false,
      canvas2d: false,
      aiModelAvailable: false,
      recommendedMethod: 'No disponible fuera del navegador',
      requirementsNote: 'Requiere entorno gráfico o backend externo (Real-ESRGAN / ONNX Runtime).',
    };
  }
  const probeCanvas = document.createElement('canvas');
  const webgl2 = Boolean(probeCanvas.getContext('webgl2'));
  const webgpu = 'gpu' in navigator;
  return {
    webgl2,
    webgpu,
    canvas2d: Boolean(probeCanvas.getContext('2d')),
    aiModelAvailable: false,
    recommendedMethod: 'Escalado progresivo de alta calidad + máscara de enfoque (Canvas2D)',
    requirementsNote:
      'La superresolución neuronal (Real-ESRGAN / SwinIR) requiere instalar un backend local ONNX/WebGPU o binario externo. El escalado progresivo con realce de bordes sí está operativo localmente.',
  };
}

/**
 * Performs genuine multi-step high-quality upscaling (2x step ladder) followed by
 * an unsharp mask convolution pass to preserve edge crispness.
 */
export async function upscaleImageWithSharpening(
  sourceUrl: string,
  scaleFactor: 2 | 3 | 4,
  sharpenAmount = 0.35
): Promise<UpscaleResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('No se pudo cargar la imagen fuente para ampliar.'));
    el.src = sourceUrl;
  });

  const targetW = Math.min(4096, Math.round(img.naturalWidth * scaleFactor));
  const targetH = Math.min(4096, Math.round(img.naturalHeight * scaleFactor));

  // Multi-step progressive scaling (max 2x per step for cleaner interpolation)
  let currentCanvas = document.createElement('canvas');
  currentCanvas.width = img.naturalWidth;
  currentCanvas.height = img.naturalHeight;
  const startCtx = currentCanvas.getContext('2d');
  if (!startCtx) throw new Error('Contexto Canvas2D no disponible.');
  startCtx.drawImage(img, 0, 0);

  while (currentCanvas.width < targetW || currentCanvas.height < targetH) {
    const nextW = Math.min(targetW, Math.round(currentCanvas.width * 2));
    const nextH = Math.min(targetH, Math.round(currentCanvas.height * 2));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.drawImage(currentCanvas, 0, 0, nextW, nextH);
    currentCanvas = stepCanvas;
  }

  // Real unsharp mask pass on output pixels
  if (sharpenAmount > 0.01) {
    const ctx = currentCanvas.getContext('2d');
    if (ctx) {
      const w = currentCanvas.width;
      const h = currentCanvas.height;
      const src = ctx.getImageData(0, 0, w, h);
      const out = ctx.createImageData(w, h);
      const s = src.data;
      const d = out.data;
      const k = Math.max(0, Math.min(1.5, sharpenAmount));

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
            d[i] = s[i];
            d[i + 1] = s[i + 1];
            d[i + 2] = s[i + 2];
            d[i + 3] = s[i + 3];
            continue;
          }
          for (let c = 0; c < 3; c++) {
            const center = s[i + c];
            const avg =
              (s[i - 4 + c] + s[i + 4 + c] + s[i - w * 4 + c] + s[i + w * 4 + c]) * 0.25;
            d[i + c] = Math.max(0, Math.min(255, Math.round(center + (center - avg) * k * 1.4)));
          }
          d[i + 3] = s[i + 3];
        }
      }
      ctx.putImageData(out, 0, 0);
    }
  }

  return {
    dataUrl: currentCanvas.toDataURL('image/png'),
    width: currentCanvas.width,
    height: currentCanvas.height,
    method: 'progressive-bicubic-unsharp',
  };
}
