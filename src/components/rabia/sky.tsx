"use client";

import { useEffect, useRef } from "react";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  radius: number;
  gravity: number;
};

type Rocket = {
  x: number;
  y: number;
  targetY: number;
  heart: boolean;
  wait: number;
};

const colors = ["#e7c98c", "#f0b9c3", "#fff1d6", "#c3c9e8"];
const pickColor = () => colors[Math.floor(Math.random() * colors.length)];

export default function Sky({ show }: { show: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!show || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    let width = 0;
    let height = 0;
    let frameId = 0;
    let frame = 0;
    const particles: Particle[] = [];
    const rockets: Rocket[] = [];

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const addParticle = (particle: Particle) => particles.push(particle);

    const explode = (x: number, y: number, heart: boolean) => {
      const color = heart ? "#efb3bf" : pickColor();
      const count = heart ? 76 : 54;
      const scale = Math.min(width, 760) / 760;

      for (let i = 0; i < count; i += 1) {
        const angle = (i / count) * Math.PI * 2;
        let vx: number;
        let vy: number;

        if (heart) {
          vx = 16 * Math.sin(angle) ** 3 * 0.13 * scale;
          vy = -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) * 0.13 * scale;
        } else {
          const speed = (0.8 + Math.random() * 2.1) * scale;
          vx = Math.cos(angle) * speed;
          vy = Math.sin(angle) * speed;
        }

        addParticle({
          x,
          y,
          vx,
          vy,
          life: 1,
          color,
          radius: heart ? 1.8 : 1.45,
          gravity: heart ? 0.012 : 0.016,
        });
      }
    };

    resize();

    // A few deliberate launches read more like distant fireworks than a particle preset.
    for (let index = 0; index < 5; index += 1) {
      rockets.push({
        x: width * (0.16 + Math.random() * 0.68),
        y: height + 8,
        targetY: height * (0.16 + Math.random() * 0.27),
        heart: false,
        wait: index * 76,
      });
    }
    rockets.push({
      x: width * 0.5,
      y: height + 8,
      targetY: height * 0.29,
      heart: true,
      wait: 520,
    });

    const draw = () => {
      frame += 1;
      context.clearRect(0, 0, width, height);

      for (let index = rockets.length - 1; index >= 0; index -= 1) {
        const rocket = rockets[index];
        if (rocket.wait > 0) {
          rocket.wait -= 1;
          continue;
        }

        rocket.y -= 4.4;
        addParticle({
          x: rocket.x,
          y: rocket.y + 8,
          vx: (Math.random() - 0.5) * 0.25,
          vy: 0.7 + Math.random() * 0.3,
          life: 0.34,
          color: "#e7c98c",
          radius: 1,
          gravity: 0.008,
        });

        if (rocket.y <= rocket.targetY) {
          explode(rocket.x, rocket.y, rocket.heart);
          rockets.splice(index, 1);
        }
      }

      for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += particle.gravity;
        particle.vx *= 0.987;
        particle.vy *= 0.987;
        particle.life -= 0.0065;

        if (particle.life <= 0) {
          particles.splice(index, 1);
          continue;
        }

        context.globalAlpha = Math.min(1, particle.life);
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;

      if (rockets.length || particles.length) frameId = window.requestAnimationFrame(draw);
    };

    frameId = window.requestAnimationFrame(draw);
    window.addEventListener("resize", resize);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
      context.clearRect(0, 0, width, height);
    };
  }, [show]);

  return <canvas ref={canvasRef} className="rabia-sky" aria-hidden="true" />;
}
