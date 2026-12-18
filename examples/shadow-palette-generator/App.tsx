import { type CSSProperties, useMemo, useState } from 'react';
import { LightPad } from './LightPad';
import { type ShadowConfig, computeShadowPalette } from './shadowMath';

export function App() {
  const [config, setConfig] = useState<ShadowConfig>({
    lightX: -0.45,
    lightY: -0.75,
    hue: 222,
    oomph: 0.55,
    crispness: 0.5,
  });
  const [copied, setCopied] = useState(false);

  const palette = useMemo(() => computeShadowPalette(config), [config]);

  const stageStyle = {
    background: palette.surfaceHsl,
    '--shadow-color': palette.shadowColorChannels,
  } as CSSProperties;

  const copyCss = async () => {
    await navigator.clipboard.writeText(palette.cssVariables);
    setCopied(true);
    setTimeout(() => setCopied(false), 1100);
  };

  return (
    <div className="studio">
      <section className="canvas" style={stageStyle}>
        <div className="cards-row">
          <div className="elev-card" style={{ boxShadow: palette.low }}>
            <span>Low</span>
          </div>
          <div className="elev-card" style={{ boxShadow: palette.medium }}>
            <span>Medium</span>
          </div>
          <div className="elev-card" style={{ boxShadow: palette.high }}>
            <span>High</span>
          </div>
        </div>
      </section>

      <section className="dock">
        <LightPad
          x={config.lightX}
          y={config.lightY}
          onChange={(lightX, lightY) =>
            setConfig((c) => ({ ...c, lightX, lightY }))
          }
        />

        <div className="sliders">
          <label className="slider-row">
            <span>Hue</span>
            <input
              type="range"
              min="0"
              max="360"
              value={config.hue}
              onChange={(e) =>
                setConfig((c) => ({ ...c, hue: Number(e.target.value) }))
              }
            />
            <code>{config.hue}°</code>
          </label>

          <label className="slider-row">
            <span>Oomph</span>
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.02"
              value={config.oomph}
              onChange={(e) =>
                setConfig((c) => ({ ...c, oomph: Number(e.target.value) }))
              }
            />
            <code>{Math.round(config.oomph * 100)}%</code>
          </label>

          <label className="slider-row">
            <span>Crisp</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={config.crispness}
              onChange={(e) =>
                setConfig((c) => ({ ...c, crispness: Number(e.target.value) }))
              }
            />
            <code>{Math.round(config.crispness * 100)}%</code>
          </label>
        </div>
      </section>

      <div className="css-out-wrap">
        <pre className="css-out">{palette.cssVariables}</pre>
        <button type="button" className="copy-btn" onClick={copyCss}>
          {copied ? 'Copied' : 'Copy CSS'}
        </button>
      </div>
    </div>
  );
}
