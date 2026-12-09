import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';
import { FallingBlossoms } from './FallingBlossoms';
import { SumiEImage } from './SumiEImage';
import branch from '../assets/branch-transparent.webp';
import paperTexture from '../assets/b67594e9b3c439245fdadadaacf25076d0420eda Large.jpeg';

/** Landingpage artwork, paper and petals, kept together for reuse on other pages. */
export function BranchScene({ children }: { children: ReactNode }) {
  const sceneRef = useRef<HTMLElement | null>(null);
  const [petalOffsetY, setPetalOffsetY] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const updatePetalOffset = () => {
      const rect = sceneRef.current?.getBoundingClientRect();
      if (!rect) return;
      setViewportHeight(window.innerHeight);
      setPetalOffsetY(Math.min(rect.bottom - window.innerHeight, 0));
    };
    updatePetalOffset();
    window.addEventListener('scroll', updatePetalOffset, { passive: true });
    window.addEventListener('resize', updatePetalOffset);
    return () => {
      window.removeEventListener('scroll', updatePetalOffset);
      window.removeEventListener('resize', updatePetalOffset);
    };
  }, []);

  const petalStyle = { '--petal-offset-y': `${petalOffsetY + viewportHeight * 0.07}px` } as CSSProperties;

  return (
    <div className="landing-page-flow branch-scene">
      {!reduceMotion && (['back', 'front'] as const).map(layer => (
        <div className={`petal-overlay petal-overlay--${layer}`} aria-hidden="true" style={petalStyle} key={layer}>
          <div className="petal-overlay-track"><FallingBlossoms layer={layer} /></div>
        </div>
      ))}
      <section className="intro-shell" ref={sceneRef}>
        <div className="intro-sticky-stage branch-scene-stage" aria-hidden="true">
          <div className="intro-paper-texture" style={{ backgroundImage: `url(${paperTexture})` }} />
          <SumiEImage src={branch} alt="" className="sumi-e-image--section" />
        </div>
        {children}
      </section>
    </div>
  );
}
