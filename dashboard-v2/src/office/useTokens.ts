import { useEffect, useState } from 'react';

export interface SceneColors {
  accent: string; green: string; amber: string; red: string; blue: string;
  text: string; muted: string; floor: string; floor2: string; wall: string; dark: boolean;
}

const read = (name: string, fallback: string) => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
};

function snapshot(): SceneColors {
  const dark = document.documentElement.getAttribute('data-theme') !== 'light';
  return {
    accent: read('--accent', '#2f5bd8'),
    green: read('--green', '#30a46c'),
    amber: read('--amber', '#f5a524'),
    red: read('--red', '#e5484d'),
    blue: read('--blue', '#3b82f6'),
    text: read('--text', dark ? '#ffffff' : '#111111'),
    muted: read('--muted', '#888888'),
    floor: read('--surface-2', dark ? '#2a2d36' : '#e9ebf0'),
    floor2: read('--surface-3', dark ? '#343843' : '#dde0e7'),
    wall: read('--line-strong', dark ? '#59606f' : '#9aa1b0'),
    dark,
  };
}

/** Theme tokens as colour strings for three.js materials. Re-read whenever the theme flips. */
export function useSceneColors(): SceneColors {
  const [colors, setColors] = useState(snapshot);
  useEffect(() => {
    const obs = new MutationObserver(() => setColors(snapshot()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    return () => obs.disconnect();
  }, []);
  return colors;
}
