export interface ShadowConfig {
  /** Light X position in [-1, 1] */
  lightX: number;
  /** Light Y position in [-1, 1] */
  lightY: number;
  /** Surface backdrop hue in [0, 360] */
  hue: number;
  /** Shadow intensity in [0.1, 1] */
  oomph: number;
  /** Edge sharpness in [0, 1] */
  crispness: number;
}

export interface ShadowPalette {
  surfaceHsl: string;
  shadowColorChannels: string;
  low: string;
  medium: string;
  high: string;
  cssVariables: string;
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function buildElevationStack(
  layers: number,
  maxDistance: number,
  cfg: ShadowConfig,
): string {
  // Shadow casts away from the light source
  const dirX = -cfg.lightX;
  const dirY = -cfg.lightY;
  const blurMultiplier = 1.9 - cfg.crispness * 0.95;
  const baseAlpha = Number(
    ((0.12 + cfg.oomph * 0.34) / Math.sqrt(layers)).toFixed(2),
  );

  const parts: string[] = [];

  for (let i = 1; i <= layers; i++) {
    const t = i / layers;
    // Exponential curve keeps tight contact layers + wide ambient layers
    const curve = Math.pow(t, 1.85 + cfg.crispness * 0.7);
    const dist = Math.max(0.5, curve * maxDistance);
    const x = round(dirX * dist);
    const y = round(dirY * dist);
    const blur = round(Math.hypot(x, y) * blurMultiplier + 0.6);
    const spread = round(-dist * 0.08 * cfg.crispness);

    parts.push(
      `${x}px ${y}px ${blur}px ${spread}px hsl(var(--shadow-color) / ${baseAlpha})`,
    );
  }

  return parts.join(',\n    ');
}

export function computeShadowPalette(cfg: ShadowConfig): ShadowPalette {
  const saturation = 44;
  const lightness = Math.round(54 - cfg.oomph * 16);
  const shadowColorChannels = `${Math.round(cfg.hue)}deg ${saturation}% ${lightness}%`;
  const surfaceHsl = `hsl(${Math.round(cfg.hue)}deg 62% 91%)`;

  const low = buildElevationStack(2, 4, cfg);
  const medium = buildElevationStack(4, 16, cfg);
  const high = buildElevationStack(7, 46, cfg);

  const cssVariables = `:root {
  --shadow-color: ${shadowColorChannels};
  --shadow-elevation-low:
    ${low};
  --shadow-elevation-medium:
    ${medium};
  --shadow-elevation-high:
    ${high};
}`;

  return {
    surfaceHsl,
    shadowColorChannels,
    low,
    medium,
    high,
    cssVariables,
  };
}
