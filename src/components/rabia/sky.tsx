"use client";
import { useEffect, useRef } from "react";

type P = { x: number; y: number; vx: number; vy: number; life: number; c: string; r: number; g: number };
const colors = ["#e7c98c", "#f3b6c2", "#fff1d6", "#b9c4f0"];
const pick = () => colors[Math.floor(Math.random() * colors.length)];

export default function Sky({ show }: { show: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const parts = useRef<P[]>([]);
  const rockets = useRef<{ x: number; y: number; ty: number; heart: boolean; wait: number }[]>([]);

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
    size();
    const add = (p: P) => parts.current.push(p);
    const explode = (x: number, y: number, heart: boolean) => {
      const c = heart ? "#f3a9b8" : pick();
      const n = heart ? 90 : 70;
      const s = Math.min(innerWidth, 700) / 700;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        let vx: number, vy: number;
        if (heart) {
          vx = 16 * Math.sin(a) ** 3 * 0.24 * s;
          vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.24 * s;
        } else {
          const v = (1 + Math.random() * 4) * s;
          vx = Math.cos(a) * v; vy = Math.sin(a) * v;
        }
        add({ x, y, vx, vy, life: 1, c, r: heart ? 2.2 : 1.7, g: heart ? 0.008 : 0.035 });
      }
    };
    const tap = (e: PointerEvent) => {
      for (let i = 0; i < 9; i++)
        add({ x: e.clientX, y: e.clientY, vx: Math.random() * 3 - 1.5, vy: Math.random() * 3 - 1.8, life: 0.7, c: pick(), r: 1.5, g: 0.03 });
    };
    let frame = 0, id = 0;
    const loop = () => {
      frame++;
      g.clearRect(0, 0, cv.width, cv.height);
      // ara sıra kayan yıldız
      if (frame % 420 === 90) {
        const x = Math.random() * cv.width, y = Math.random() * cv.height * 0.35;
        for (let i = 0; i < 22; i++) add({ x: x - i * 4, y: y - i * 2, vx: 7, vy: 3.5, life: 0.8 - i * 0.03, c: "#fff1d6", r: 1.3, g: 0 });
      }
      rockets.current = rockets.current.filter((k) => {
        if (k.wait-- > 0) return true;
        k.y -= 9;
        add({ x: k.x, y: k.y, vx: 0, vy: 0.4, life: 0.45, c: "#e7c98c", r: 1.4, g: 0 });
        if (k.y > k.ty) return true;
        explode(k.x, k.y, k.heart);
        return false;
      });
      parts.current = parts.current.filter((p) => {
        p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.975; if (p.g) p.vy *= 0.975; p.life -= 0.011;
        if (p.life <= 0) return false;
        g.globalAlpha = Math.min(1, p.life);
        g.fillStyle = p.c;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
        return true;
      });
      id = requestAnimationFrame(loop);
    };
    loop();
    addEventListener("resize", size);
    addEventListener("pointerdown", tap);
    return () => { cancelAnimationFrame(id); removeEventListener("resize", size); removeEventListener("pointerdown", tap); };
  }, []);

  useEffect(() => {
    if (!show) return;
    const w = innerWidth, h = innerHeight;
    for (let i = 0; i < 9; i++)
      rockets.current.push({ x: w * (0.15 + Math.random() * 0.7), y: h, ty: h * (0.12 + Math.random() * 0.3), heart: false, wait: i * 24 });
    rockets.current.push({ x: w / 2, y: h, ty: h * 0.26, heart: true, wait: 240 });
  }, [show]);

  return <canvas ref={ref} className="rabia-sky" aria-hidden="true" />;
}
