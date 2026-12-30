import type { IPreviewEngine, PreviewBackendKind, PreviewRenderStatus } from '../../types/engines';
import type { MediaReference } from '../../types/media';
import type { BreatheCutProject } from '../../types/project';
import type { Tick } from '../../types/time';
import type { TextTimelineItem, TimelineItem } from '../../types/timeline';

const VERTEX_SHADER_SRC = `#version 300 es
precision mediump float;
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec2 aUv;

uniform vec2 uCanvasSize;
uniform vec2 uQuadSize;
uniform vec2 uOffset;
uniform vec2 uScale;
uniform float uRotation;

out vec2 vUv;

void main() {
  vec2 scaled = aPos * uQuadSize * uScale;
  float c = cos(uRotation);
  float s = sin(uRotation);
  vec2 rotated = vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  vec2 pixelPos = (uCanvasSize * 0.5) + uOffset + rotated;
  vec2 ndc = (pixelPos / uCanvasSize) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, 0.0, 1.0);
  vUv = aUv;
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision mediump float;
in vec2 vUv;
uniform sampler2D uTexture;
uniform float uOpacity;
out vec4 outColor;

void main() {
  vec4 tex = texture(uTexture, vUv);
  outColor = vec4(tex.rgb, tex.a * uOpacity);
}
`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function parseHexToRgba(hex: string): [number, number, number, number] {
  const cleaned = hex.replace('#', '');
  if (cleaned.length !== 6) return [0, 0, 0, 1];
  const r = parseInt(cleaned.slice(0, 2), 16) / 255;
  const g = parseInt(cleaned.slice(2, 4), 16) / 255;
  const b = parseInt(cleaned.slice(4, 6), 16) / 255;
  return [
    Number.isFinite(r) ? r : 0,
    Number.isFinite(g) ? g : 0,
    Number.isFinite(b) ? b : 0,
    1,
  ];
}

function computeContainFit(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number
): { width: number; height: number } {
  if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) {
    return { width: dstW, height: dstH };
  }
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;
  if (srcAspect > dstAspect) {
    return { width: dstW, height: dstW / srcAspect };
  }
  return { width: dstH * srcAspect, height: dstH };
}

/**
 * WebGL2 GPU composition preview engine with graceful Canvas2D fallback.
 * Renders real decoded video frames, images, text layers, and honest missing-media diagnostics.
 */
export class PreviewEngine implements IPreviewEngine {
  public backend: PreviewBackendKind = 'none';
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private texture: WebGLTexture | null = null;
  private scratchCanvas: HTMLCanvasElement | null = null;
  private uniforms: {
    canvasSize: WebGLUniformLocation | null;
    quadSize: WebGLUniformLocation | null;
    offset: WebGLUniformLocation | null;
    scale: WebGLUniformLocation | null;
    rotation: WebGLUniformLocation | null;
    opacity: WebGLUniformLocation | null;
    texture: WebGLUniformLocation | null;
  } | null = null;

  public readonly webCodecsAvailable: boolean =
    typeof window !== 'undefined' && 'VideoDecoder' in window && 'AudioDecoder' in window;

  attachCanvas(canvas: HTMLCanvasElement): void {
    this.detachCanvas();
    this.canvas = canvas;

    try {
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      if (gl && this.initWebGL2(gl)) {
        this.gl = gl;
        this.backend = 'webgl2';
        return;
      }
    } catch {
      // Fall through to Canvas2D
    }

    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      this.ctx2d = ctx2d;
      this.backend = 'canvas2d';
    } else {
      this.backend = 'none';
    }
  }

  private initWebGL2(gl: WebGL2RenderingContext): boolean {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return false;

    const program = gl.createProgram();
    if (!program) return false;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }

    // Centered unit quad (-0.5..0.5) with top-down UVs.
    const vertices = new Float32Array([
      -0.5, -0.5, 0.0, 0.0,
      0.5, -0.5, 1.0, 0.0,
      -0.5, 0.5, 0.0, 1.0,
      0.5, 0.5, 1.0, 1.0,
    ]);

    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    const texture = gl.createTexture();
    if (!vao || !vbo || !texture) return false;

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.program = program;
    this.vao = vao;
    this.vbo = vbo;
    this.texture = texture;
    this.uniforms = {
      canvasSize: gl.getUniformLocation(program, 'uCanvasSize'),
      quadSize: gl.getUniformLocation(program, 'uQuadSize'),
      offset: gl.getUniformLocation(program, 'uOffset'),
      scale: gl.getUniformLocation(program, 'uScale'),
      rotation: gl.getUniformLocation(program, 'uRotation'),
      opacity: gl.getUniformLocation(program, 'uOpacity'),
      texture: gl.getUniformLocation(program, 'uTexture'),
    };
    return true;
  }

  private renderTextToScratch(item: TextTimelineItem, width: number, height: number): HTMLCanvasElement {
    if (!this.scratchCanvas) {
      this.scratchCanvas = document.createElement('canvas');
    }
    this.scratchCanvas.width = Math.max(1, width);
    this.scratchCanvas.height = Math.max(1, height);
    const ctx = this.scratchCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = item.fillColor || '#FFFFFF';
      ctx.font = `600 ${Math.max(12, item.fontSizePx)}px "${item.fontFamily}", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.textContent || 'Title', width / 2, height / 2);
    }
    return this.scratchCanvas;
  }

  private renderMissingCardToScratch(label: string, width: number, height: number): HTMLCanvasElement {
    if (!this.scratchCanvas) {
      this.scratchCanvas = document.createElement('canvas');
    }
    this.scratchCanvas.width = Math.max(1, width);
    this.scratchCanvas.height = Math.max(1, height);
    const ctx = this.scratchCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#2B1517';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#8C3A42';
      ctx.lineWidth = Math.max(2, width * 0.004);
      ctx.strokeRect(2, 2, width - 4, height - 4);
      ctx.fillStyle = '#F5A3AA';
      ctx.font = `600 ${Math.max(18, Math.round(height * 0.055))}px "Manrope", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MEDIA OFFLINE', width / 2, height * 0.45);
      ctx.fillStyle = '#E5D1D3';
      ctx.font = `400 ${Math.max(13, Math.round(height * 0.032))}px "DM Sans", sans-serif`;
      ctx.fillText(label, width / 2, height * 0.54);
    }
    return this.scratchCanvas;
  }

  renderFrame(params: {
    project: BreatheCutProject;
    playheadTicks: Tick;
    activeItems: ReadonlyArray<TimelineItem>;
    mediaMap: ReadonlyMap<string, MediaReference>;
    mediaElements: ReadonlyMap<string, HTMLVideoElement | HTMLImageElement>;
    isPlaying: boolean;
  }): PreviewRenderStatus {
    const { project, playheadTicks, activeItems, mediaMap, mediaElements } = params;
    const width = project.settings.resolution.width;
    const height = project.settings.resolution.height;

    if (!this.canvas) {
      return {
        backend: 'none',
        webCodecsAvailable: this.webCodecsAvailable,
        activeFrameTicks: playheadTicks,
        activeClipCount: activeItems.length,
        missingClipCount: 0,
        message: 'Preview canvas is not attached.',
      };
    }

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    const visualItems = activeItems.filter((i) => i.type !== 'audio');
    let missingCount = 0;

    if (this.backend === 'webgl2' && this.gl && this.program && this.vao && this.texture && this.uniforms) {
      const gl = this.gl;
      gl.viewport(0, 0, width, height);
      const [r, g, b, a] = parseHexToRgba(project.settings.backgroundColor || '#000000');
      gl.clearColor(r, g, b, a);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(this.program);
      gl.bindVertexArray(this.vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.uniform1i(this.uniforms.texture, 0);
      gl.uniform2f(this.uniforms.canvasSize, width, height);

      for (const item of visualItems) {
        let source: TexImageSource | null = null;
        let fitW = width;
        let fitH = height;

        if (item.type === 'text') {
          source = this.renderTextToScratch(item, width, height);
        } else if (item.sourceMediaId) {
          const media = mediaMap.get(item.sourceMediaId);
          if (!media || media.availability === 'missing' || media.availability === 'unsupported') {
            missingCount += 1;
            source = this.renderMissingCardToScratch(media?.displayName ?? item.name, width, height);
          } else {
            const el = mediaElements.get(media.id);
            if (el instanceof HTMLVideoElement) {
              if (el.readyState >= 2 && el.videoWidth > 0 && el.videoHeight > 0) {
                source = el;
                const fitted = computeContainFit(el.videoWidth, el.videoHeight, width, height);
                fitW = fitted.width;
                fitH = fitted.height;
              }
            } else if (el instanceof HTMLImageElement) {
              if (el.complete && el.naturalWidth > 0 && el.naturalHeight > 0) {
                source = el;
                const fitted = computeContainFit(el.naturalWidth, el.naturalHeight, width, height);
                fitW = fitted.width;
                fitH = fitted.height;
              }
            }
          }
        }

        if (!source) continue;

        try {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
          gl.uniform2f(this.uniforms.quadSize, fitW, fitH);
          gl.uniform2f(this.uniforms.offset, item.transform.x, item.transform.y);
          gl.uniform2f(this.uniforms.scale, item.transform.scaleX, item.transform.scaleY);
          gl.uniform1f(this.uniforms.rotation, (item.transform.rotationDeg * Math.PI) / 180);
          gl.uniform1f(this.uniforms.opacity, Math.max(0, Math.min(1, item.opacity)));
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } catch {
          // Keep rendering remaining layers even if one frame upload fails.
        }
      }
    } else if (this.ctx2d) {
      const ctx = this.ctx2d;
      ctx.fillStyle = project.settings.backgroundColor || '#000000';
      ctx.fillRect(0, 0, width, height);

      for (const item of visualItems) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, item.opacity));
        ctx.translate(width / 2 + item.transform.x, height / 2 + item.transform.y);
        ctx.rotate((item.transform.rotationDeg * Math.PI) / 180);
        ctx.scale(item.transform.scaleX, item.transform.scaleY);

        if (item.type === 'text') {
          ctx.fillStyle = item.fillColor || '#FFFFFF';
          ctx.font = `600 ${Math.max(12, item.fontSizePx)}px "${item.fontFamily}", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(item.textContent || 'Title', 0, 0);
        } else if (item.sourceMediaId) {
          const media = mediaMap.get(item.sourceMediaId);
          if (!media || media.availability === 'missing' || media.availability === 'unsupported') {
            missingCount += 1;
            const card = this.renderMissingCardToScratch(media?.displayName ?? item.name, width, height);
            ctx.drawImage(card, -width / 2, -height / 2, width, height);
          } else {
            const el = mediaElements.get(media.id);
            if (el instanceof HTMLVideoElement && el.readyState >= 2) {
              const fitted = computeContainFit(el.videoWidth, el.videoHeight, width, height);
              ctx.drawImage(el, -fitted.width / 2, -fitted.height / 2, fitted.width, fitted.height);
            } else if (el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0) {
              const fitted = computeContainFit(el.naturalWidth, el.naturalHeight, width, height);
              ctx.drawImage(el, -fitted.width / 2, -fitted.height / 2, fitted.width, fitted.height);
            }
          }
        }

        ctx.restore();
      }
    }

    return {
      backend: this.backend,
      webCodecsAvailable: this.webCodecsAvailable,
      activeFrameTicks: playheadTicks,
      activeClipCount: visualItems.length,
      missingClipCount: missingCount,
      message:
        missingCount > 0
          ? `${missingCount} clip${missingCount === 1 ? '' : 's'} reference offline media.`
          : null,
    };
  }

  detachCanvas(): void {
    if (this.gl) {
      if (this.texture) this.gl.deleteTexture(this.texture);
      if (this.vbo) this.gl.deleteBuffer(this.vbo);
      if (this.vao) this.gl.deleteVertexArray(this.vao);
      if (this.program) this.gl.deleteProgram(this.program);
    }
    this.gl = null;
    this.ctx2d = null;
    this.program = null;
    this.vao = null;
    this.vbo = null;
    this.texture = null;
    this.uniforms = null;
    this.canvas = null;
    this.backend = 'none';
  }

  dispose(): void {
    this.detachCanvas();
    this.scratchCanvas = null;
  }
}
