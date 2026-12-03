import React, { useCallback, useRef } from 'react';
import { clamp } from '../engine/tracks';

interface TickSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  defaultValue?: number;
  unit?: string;
  hero?: boolean;
  bipolar?: boolean;
  inverted?: boolean;
  onChangeStart?: () => void;
  onChange: (next: number) => void;
  onChangeEnd?: () => void;
}

export const TickSlider: React.FC<TickSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  defaultValue,
  unit = '',
  hero = false,
  bipolar = false,
  inverted = false,
  onChangeStart,
  onChange,
  onChangeEnd,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);

  const pct = ((clamp(value, min, max) - min) / Math.max(1e-6, max - min)) * 100;

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const raw = min + ratio * (max - min);
      const snapped = Math.round(raw / step) * step;
      onChange(clamp(Number(snapped.toFixed(4)), min, max));
    },
    [max, min, onChange, step]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    onChangeStart?.();
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    onChangeEnd?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let delta = 0;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = step;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -step;
    if (delta === 0) return;
    e.preventDefault();
    onChangeStart?.();
    onChange(clamp(value + (e.shiftKey ? delta * 5 : delta), min, max));
    onChangeEnd?.();
  };

  const handleDoubleClick = () => {
    if (defaultValue === undefined) return;
    onChangeStart?.();
    onChange(clamp(defaultValue, min, max));
    onChangeEnd?.();
  };

  const ticks = 28;
  const tickStroke = 'currentColor';

  return (
    <div className="tick-slider">
      <div className="tick-slider-top">
        <span className="tick-slider-label">{label}</span>
        <span className={`tick-slider-val ${hero ? 'hero' : ''}`}>
          {Math.round(value)}
          {unit ? ` ${unit}` : ''}
        </span>
      </div>
      <div
        ref={trackRef}
        className="tick-slider-track"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
        onDoubleClick={handleDoubleClick}
      >
        <svg
          width="100%"
          height="13"
          viewBox="0 0 140 13"
          preserveAspectRatio="none"
          style={{ display: 'block', opacity: inverted ? 0.65 : 0.7 }}
        >
          {Array.from({ length: ticks + 1 }, (_, i) => {
            const x = (i / ticks) * 138 + 1;
            const isCenter = bipolar && i === ticks / 2;
            const isMajor = i % 7 === 0;
            const y1 = isCenter ? 0 : isMajor ? 2 : 3.5;
            const y2 = isCenter ? 13 : isMajor ? 11 : 9.5;
            return (
              <line
                key={i}
                x1={x}
                y1={y1}
                x2={x}
                y2={y2}
                stroke={tickStroke}
                strokeWidth={isCenter ? 1.4 : 0.9}
              />
            );
          })}
        </svg>
        <div
          className="tick-slider-thumb"
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
};
