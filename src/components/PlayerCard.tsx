'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { ManagerCard, Tier } from '@/utils/cards';
import { WEEKS, getManager, league } from '@/utils/league';

/* Drawn on a canvas so the card on the page and the picture sent to the group are the same thing. */

const W = 720, H = 1040;

const METAL: Record<Tier, { stops: string[]; ink: string; edge: string }> = {
  gold: { stops: ['#FFF3BF', '#F2C94C', '#C98F1B'], ink: '#33230A', edge: '#8A5E0C' },
  silver: { stops: ['#FFFFFF', '#C9D3D8', '#8B9AA3'], ink: '#18242B', edge: '#5B6A73' },
  bronze: { stops: ['#F9D9BD', '#CE8B5A', '#8E5128'], ink: '#2E1507', edge: '#653413' },
};
const TIER: Record<Tier, [string, string]> = { gold: ['ذهبية', 'Gold'], silver: ['فضية', 'Silver'], bronze: ['برونزية', 'Bronze'] };

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
const loadPhoto = async (id: number) => (await loadImage(`/players/player-${id}.jpg`)) ?? loadImage(`/players/player-${id}.png`);

/** Shield outline, `inset` pixels inside the canvas edge. */
const outline = (ctx: CanvasRenderingContext2D, inset: number) => {
  const l = inset, r = W - inset, t = inset, b = H - inset, c = W / 2;
  ctx.beginPath();
  ctx.moveTo(c, t);
  ctx.quadraticCurveTo(c + 170, t + 62, r - 70, t + 26);
  ctx.quadraticCurveTo(r - 34, t + 78, r, t + 92);
  ctx.lineTo(r, b - 150);
  ctx.quadraticCurveTo(r, b - 96, r - 70, b - 76);
  ctx.quadraticCurveTo(c + 90, b - 46, c, b);
  ctx.quadraticCurveTo(c - 90, b - 46, l + 70, b - 76);
  ctx.quadraticCurveTo(l, b - 96, l, b - 150);
  ctx.lineTo(l, t + 92);
  ctx.quadraticCurveTo(l + 34, t + 78, l + 70, t + 26);
  ctx.quadraticCurveTo(c - 170, t + 62, c, t);
  ctx.closePath();
};

interface Props { card: ManagerCard; share?: boolean; className?: string }

export default function PlayerCard({ card, share, className = '' }: Props) {
  const { tx, language, translatePlayerName } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const player = getManager(card.id)!.player;
  const name = translatePlayerName(player.name);

  useEffect(() => {
    let stale = false;
    const draw = async () => {
      const rtl = language === 'ar';
      const css = getComputedStyle(document.documentElement);
      const font = (kind: 'display' | 'body' | 'score', size: number) =>
        `${kind === 'display' ? 400 : 700} ${size}px ${css.getPropertyValue(`--font-${kind}`)}`;
      const words = [name, tx(...card.nickname), tx(...TIER[card.tier]), ...card.skills.map((s) => tx(...s.name)), league.name].join(' ');
      const [photo] = await Promise.all([
        loadPhoto(card.id),
        document.fonts.load(font('display', 40), words),
        document.fonts.load(font('body', 40), words),
        document.fonts.load(font('score', 40), '0123456789'),
      ]);
      const ctx = canvas.current?.getContext('2d');
      if (stale || !ctx) return;

      const { stops, ink, edge } = METAL[card.tier];
      // Positions are written for Arabic, where the rating sits on the right.
      const x = (v: number) => (rtl ? v : W - v);
      const text = (value: string, px: number, py: number, f: string, align: CanvasTextAlign = 'center', max?: number) => {
        ctx.font = f;
        ctx.textAlign = align;
        if (max) for (let size = parseInt(f.split(' ')[1]); ctx.measureText(value).width > max && size > 20; size -= 2) ctx.font = f.replace(/\d+px/, `${size}px`);
        ctx.fillText(value, px, py);
      };

      ctx.clearRect(0, 0, W, H);
      ctx.direction = rtl ? 'rtl' : 'ltr';

      const metal = ctx.createLinearGradient(0, 0, W, H);
      stops.forEach((c, i) => metal.addColorStop(i / (stops.length - 1), c));
      outline(ctx, 6);
      ctx.fillStyle = metal;
      ctx.fill();

      // Light rays from behind the photo
      ctx.save();
      ctx.clip();
      ctx.translate(x(270), 275);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = 0; i < 14; i++) {
        ctx.rotate((Math.PI * 2) / 14);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(1100, -110);
        ctx.lineTo(1100, 110);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = edge;
      ctx.lineWidth = 6;
      outline(ctx, 6);
      ctx.stroke();
      ctx.lineWidth = 2;
      outline(ctx, 24);
      ctx.stroke();

      // Photo
      const cx = x(270), cy = 275, r = 175;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = edge;
      ctx.fill();
      ctx.clip();
      if (photo) {
        const side = Math.min(photo.naturalWidth, photo.naturalHeight);
        ctx.drawImage(photo, (photo.naturalWidth - side) / 2, (photo.naturalHeight - side) / 2, side, side, cx - r, cy - r, r * 2, r * 2);
      } else {
        ctx.fillStyle = stops[0];
        text(name.split(' ').slice(0, 2).map((w) => w.charAt(0)).join(' '), cx, cy + 50, font('display', 150));
      }
      ctx.restore();
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = ink;
      text(String(card.overall), x(565), 300, font('score', 190));
      text(tx(...TIER[card.tier]), x(565), 358, font('body', 36));

      text(name, W / 2, 540, font('display', 88), 'center', 580);
      text(tx(...card.nickname), W / 2, 596, font('body', 36));

      ctx.fillStyle = edge;
      ctx.fillRect(100, 628, W - 200, 2);
      ctx.fillRect(W / 2 - 1, 652, 2, 238);

      ctx.fillStyle = ink;
      card.skills.forEach((s, i) => {
        const right = i % 2 === 0;
        const py = 706 + Math.floor(i / 2) * 82;
        const start = right ? 630 : 320;
        text(String(s.rating), x(start), py, font('score', 70), 'start');
        text(tx(...s.name), x(start - 84), py - 6, font('body', 37), 'start', 175);
      });

      text(`${league.name} · ${tx(`الجولة ${WEEKS}`, `GW${WEEKS}`)}`, W / 2, 936, font('body', 27), 'center', 420);
      setReady(true);
    };
    draw();
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card, language]);

  const send = () =>
    canvas.current?.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], `card-${card.id}-gw${WEEKS}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        // Closing the share sheet rejects; nothing to do then.
        await navigator.share({ files: [file] }).catch(() => {});
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');

  return (
    <div className={className}>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        role="img"
        aria-label={`${name}, ${tx(...TIER[card.tier])}, ${card.overall}. ${card.skills.map((s) => `${tx(...s.name)} ${s.rating}`).join(', ')}`}
        className={`block w-full h-auto transition-opacity duration-500 ${ready ? '' : 'opacity-0'}`}
      />
      {share && <button onClick={send} disabled={!ready} className="btn-lime w-full mt-4">{tx('شارك البطاقة كصورة', 'Share as a picture')}</button>}
    </div>
  );
}
