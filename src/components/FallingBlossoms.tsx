import { useEffect, useRef, useState } from 'react';
import blossom1 from '../assets/falling-blossoms/blossom-1.png';
import blossom2 from '../assets/falling-blossoms/blossom-2.png';
import blossom3 from '../assets/falling-blossoms/blossom-3.png';
import blossom4 from '../assets/falling-blossoms/blossom-4.png';
import blossom5 from '../assets/falling-blossoms/blossom-5.png';
import snowflake from '../assets/falling-blossoms/snowflake.svg';
import snowflakeFine from '../assets/falling-blossoms/snowflake-fine.svg';
import snowflakeStar from '../assets/falling-blossoms/snowflake-star.svg';
import snowflakeCrystal from '../assets/falling-blossoms/snowflake-crystal.svg';
import snowflakeFern from '../assets/falling-blossoms/snowflake-fern.svg';

const blossomImages = [blossom1, blossom2, blossom3, blossom4, blossom5];
const snowflakeImages = [snowflake, snowflakeFine, snowflakeStar, snowflakeCrystal, snowflakeFern];

interface FallingBlossomsProps {
  layer: 'front' | 'back';
  winter?: boolean;
}

export function FallingBlossoms({ layer, winter = false }: FallingBlossomsProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [blossoms, setBlossoms] = useState<Array<{
    id: number;
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    delay: number;
    duration: number;
    scale: number;
    imageIndex: number;
    swayDuration: number;
    swayAmplitude: number;
    rotateXDuration: number;
    rotateYDuration: number;
    rockingAmplitude: number;
    rockingAmplitudeX: number;
    has3D: boolean;
    fadeOutStart: number;
  }>>([]);

  useEffect(() => {
    const count = winter ? 20 : (layer === 'front' ? 5 : 8);
    const newBlossoms = Array.from({ length: count }).map((_, i) => {
      // Determine start position
      // 30% chance to start off-screen left (-15% to 0%)
      // 70% chance to start in branch area (0% to 40%)
      const isOffScreen = Math.random() < 0.3;
      const startX = isOffScreen
        ? Math.random() * 15 - 15
        : Math.random() * 40;

      // Start lower so petals emerge from the branch area instead of above it
      const startY = 40.5 + Math.random() * 19.5;

      // Calculate end position based on angle (15 to 45 degrees)
      const angleDeg = 15 + Math.random() * 30;

      // Horizontal drift calculation mapped from angle
      // 15 deg -> ~25% drift
      // 45 deg -> ~100% drift
      const driftPercent = 25 + ((angleDeg - 15) / 30) * 75;

      const endX = startX + driftPercent;

      // Vertical drop is approx 80vh (from ~45vh to ~125vh)
      const endY = 120 + Math.random() * 10;

      const has3D = true;

      return {
        id: i,
        startX: startX,
        startY: startY,
        endX: endX,
        endY: endY,
        delay: Math.random() * (winter ? 16 : 24),
        duration: 34 + Math.random() * 14,
        scale: 0.72 + Math.random() * 0.18,
        imageIndex: Math.floor(Math.random() * blossomImages.length),
        swayDuration: 5 + Math.random() * 3,
        swayAmplitude: has3D ? 10 + Math.random() * 14 : 12 + Math.random() * 10,
        rotateXDuration: has3D ? 8 + Math.random() * 4 : 0,
        rotateYDuration: has3D ? 7 + Math.random() * 4 : 0,
        rockingAmplitude: has3D ? 10 + Math.random() * 10 : 0,
        rockingAmplitudeX: has3D ? 8 + Math.random() * 8 : 0,
        has3D,
        fadeOutStart: 0.84 + Math.random() * 0.1,
      };
    });
    setBlossoms(newBlossoms);
  }, [layer, winter]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !blossoms.length) return;
    const animations: Animation[] = [];
    const ease = 'cubic-bezier(0.42, 0, 0.58, 1)';
    const repeat = (duration: number, delay = 0, easing = 'linear') => ({ duration: duration * 1000, delay: delay * 1000, iterations: Infinity, easing });
    container.querySelectorAll<HTMLElement>('.falling-blossom-wrapper').forEach((wrapper, i) => {
      const b = blossoms[i];
      const inner = wrapper.firstElementChild as HTMLElement;
      // The wrapper spans its container, so percentage translation matches the original left coordinates.
      animations.push(wrapper.animate([
        { transform: `translate(${b.startX}%, ${b.startY}vh)` },
        { transform: `translate(${b.endX}%, ${b.endY}vh)` },
      ], repeat(b.duration, b.delay)));
      animations.push(wrapper.animate([
        { opacity: 0, offset: 0 }, { opacity: 1, offset: 0.1 },
        { opacity: 1, offset: b.fadeOutStart }, { opacity: 0, offset: 1 },
      ], { ...repeat(b.duration, b.delay), fill: 'backwards' }));
      // Individual transform animations are composed in the same order as Motion.
      const add = (frames: Keyframe[], duration: number, easing = ease) =>
        animations.push(inner.animate(frames, { ...repeat(duration, 0, easing), composite: 'add' }));
      add([{ transform: `translateX(${-b.swayAmplitude}px)` }, { transform: `translateX(${b.swayAmplitude}px)` }, { transform: `translateX(${-b.swayAmplitude}px)` }], b.swayDuration);
      add([{ transform: `rotateX(${-b.rockingAmplitudeX}deg)` }, { transform: `rotateX(${b.rockingAmplitudeX}deg)` }, { transform: `rotateX(${-b.rockingAmplitudeX}deg)` }], b.rotateXDuration);
      add([{ transform: `rotateY(${-b.rockingAmplitude}deg)` }, { transform: `rotateY(${b.rockingAmplitude}deg)` }, { transform: `rotateY(${-b.rockingAmplitude}deg)` }], b.rotateYDuration);
      add([{ transform: 'translateZ(-10px)' }, { transform: 'translateZ(10px)' }, { transform: 'translateZ(-10px)' }], b.swayDuration * 1.2);
      add([{ transform: 'rotateZ(0deg)' }, { transform: 'rotateZ(120deg)' }, { transform: 'rotateZ(240deg)' }, { transform: 'rotateZ(360deg)' }], b.duration * 2.2, 'linear');
    });
    let visible = true;
    const update = () => animations.forEach(animation => visible && !document.hidden ? animation.play() : animation.pause());
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
    observer.observe(container);
    document.addEventListener('visibilitychange', update);
    update();
    return () => { observer.disconnect(); document.removeEventListener('visibilitychange', update); animations.forEach(animation => animation.cancel()); };
  }, [blossoms]);

  return (
    <div ref={containerRef} className="falling-blossoms-container" style={{ perspective: '800px', overflow: 'visible' }}>
      {blossoms.map((blossom) => (
        <div key={blossom.id} className="falling-blossom-wrapper" style={{ width: '100%', height: 'auto', opacity: 0 }}>
          <div style={{ transformStyle: 'preserve-3d', width: winter && blossom.id % 10 < 8 ? '22px' : '30px' }}>
            <img
              src={winter && blossom.id % 10 < 8 ? snowflakeImages[(Math.floor(blossom.id / 10) * 8 + blossom.id % 10 + (layer === 'front' ? 2 : 0)) % snowflakeImages.length] : blossomImages[blossom.imageIndex]}
              alt="" className="falling-blossom-image" style={{ scale: blossom.scale, backfaceVisibility: 'visible' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
