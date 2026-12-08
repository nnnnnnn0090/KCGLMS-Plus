/**
 * 色見本の小さな四角。色はインラインの style ではなく実行時の CSS で当てる
 * （ページの CSP がインラインの style を禁じていても出るように）。
 */

import { useEffect, useRef } from 'react';
import {
  clearRuntimeElementCss,
  setRuntimeElementCss,
} from '../../services/appearance/element-style';

interface ColorSwatchProps {
  color: string;
  className?: string;
}

/** 指定した色の見本 */
export function ColorSwatch({ color, className }: ColorSwatchProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setRuntimeElementCss(el, 'swatch-color', `background:${color}`);
    return () => clearRuntimeElementCss(el, 'swatch-color');
  }, [color]);

  return <span ref={ref} className={className} />;
}
