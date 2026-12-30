'use client';

import { useEffect, useRef, useState } from 'react';

const MUSIC_SRC = process.env.NEXT_PUBLIC_MUSIC_URL || '/music/drift-phonk.mp3';
const TARGET_VOLUME = 0.18;

export default function Music() {
  const ref = useRef<HTMLAudioElement>(null);
  const fadeRef = useRef<number | null>(null);
  const [on, setOn] = useState(false);

  const fadeIn = () => {
    const audio = ref.current;
    if (!audio) return;
    if (fadeRef.current) window.clearInterval(fadeRef.current);
    audio.volume = 0;
    fadeRef.current = window.setInterval(() => {
      if (!ref.current) return;
      const next = Math.min(TARGET_VOLUME, ref.current.volume + 0.02);
      ref.current.volume = next;
      if (next >= TARGET_VOLUME && fadeRef.current) {
        window.clearInterval(fadeRef.current);
        fadeRef.current = null;
      }
    }, 120);
  };

  const play = async () => {
    if (!ref.current) return;
    try {
      await ref.current.play();
      fadeIn();
      setOn(true);
      localStorage.setItem('music', 'on');
    } catch {
      setOn(false);
    }
  };

  useEffect(() => {
    const start = () => {
      if (localStorage.getItem('music') !== 'off') void play();
    };
    window.addEventListener('pointerdown', start, { once: true });
    return () => {
      window.removeEventListener('pointerdown', start);
      if (fadeRef.current) window.clearInterval(fadeRef.current);
    };
  }, []);

  return (
    <>
      <audio ref={ref} loop preload="none" src={MUSIC_SRC} />
      <button
        className="pill"
        aria-label={on ? 'Mute drift phonk music' : 'Play drift phonk music'}
        onClick={() => {
          if (!ref.current) return;
          if (on) {
            ref.current.pause();
            localStorage.setItem('music', 'off');
            setOn(false);
          } else {
            void play();
          }
        }}
      >
        {on ? 'music on · mute' : 'music off · play'}
      </button>
    </>
  );
}
