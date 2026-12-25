'use client';

import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { getManager, league } from '@/utils/league';
import { Issue } from '@/utils/paper';
import { loadPhoto, sharePicture } from '@/utils/picture';

/* The front page as one picture for the group. Drawn off screen, because phones need larger type to read it. */

const W = 1080, PAD = 56;
const PAPER = '#F8DFD2', INK = '#1E1210', RED = '#A61E17', SOFT = '#6A4A41';

export default function PaperPicture({ issue }: { issue: Issue }) {
  const { tx, language } = useLanguage();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stale = false;
    setReady(false);
    const draw = async () => {
      const rtl = language === 'ar';
      const css = getComputedStyle(document.documentElement);
      const font = (kind: 'display' | 'body' | 'bold' | 'score', size: number) =>
        `${kind === 'display' ? 400 : kind === 'body' ? 400 : 700} ${size}px ${css.getPropertyValue(`--font-${kind === 'bold' ? 'body' : kind}`)}`;
      const all = JSON.stringify(issue) + league.name;
      const [photo] = await Promise.all([
        loadPhoto(issue.lead.id),
        ...(['display', 'body', 'bold', 'score'] as const).map((k) => document.fonts.load(font(k, 40), all)),
      ]);
      const el = canvas.current, ctx = el?.getContext('2d');
      if (stale || !el || !ctx) return;

      // Positions are written for Arabic and mirrored for English.
      const x = (v: number) => (rtl ? v : W - v);
      const START: CanvasTextAlign = 'start';
      const line = (value: string, px: number, py: number, f: string, color: string, align: CanvasTextAlign = START) => {
        ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align;
        ctx.fillText(value, x(px), py);
      };
      /** Wrapped text from the starting edge `px`; returns the y after the last line. */
      const para = (value: string, px: number, py: number, width: number, f: string, step: number, color: string) => {
        ctx.font = f;
        let row = '', y = py;
        for (const word of value.split(' ')) {
          const next = row ? `${row} ${word}` : word;
          if (row && ctx.measureText(next).width > width) { line(row, px, y, f, color); y += step; row = word; ctx.font = f; } else row = next;
        }
        line(row, px, y, f, color);
        return y + step;
      };
      const rule = (y: number, thick: number, from = PAD, to = W - PAD) => { ctx.fillStyle = INK; ctx.fillRect(Math.min(x(from), x(to)), y, to - from, thick); };

      const paint = (H: number) => {
        ctx.direction = rtl ? 'rtl' : 'ltr';
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, W, H);
        const R = W - PAD; // starting edge

        // Masthead
        line(tx('جريدة الدوري', 'The League Times'), W / 2, 138, font('display', rtl ? 146 : 124), INK, 'center');
        rule(216, 6);
        line(tx(`العدد ${issue.week}`, `Issue ${issue.week}`), R, 260, font('bold', 30), INK);
        line(league.name, W / 2, 260, font('bold', 30), INK, 'center');
        line(tx('الثمن: 4 نقاط خصم', 'Price: a 4-point hit'), PAD, 260, font('bold', 30), INK, 'end');
        rule(282, 2);

        // Lead story
        const { lead } = issue;
        line(tx(...lead.label), R, 344, font('bold', 34), RED);
        let y = para(tx(...lead.headline), R, 448, W - PAD * 2, font('display', 98), 98, INK) - 48;
        const side = 440;
        if (photo) {
          const s = Math.min(photo.naturalWidth, photo.naturalHeight);
          const px = rtl ? PAD : W - PAD - side;
          ctx.drawImage(photo, (photo.naturalWidth - s) / 2, (photo.naturalHeight - s) / 2, s, s, px, y, side, side);
          // Black and white this way works on iPhones too, unlike ctx.filter.
          ctx.globalCompositeOperation = 'saturation';
          ctx.fillStyle = '#000';
          ctx.fillRect(px, y, side, side);
          ctx.globalCompositeOperation = 'source-over';
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 3;
        ctx.strokeRect(rtl ? PAD : W - PAD - side, y, side, side);
        const textWidth = W - PAD * 2 - side - 36;
        let t = para(tx(...lead.body), R, y + 34, textWidth, font('body', 36), 54, INK);
        t += 12;
        rule(t - 20, 2, PAD + side + 36, R);
        line(tx('حالة الطقس', 'Weather'), R, t + 26, font('bold', 32), RED);
        t = para(tx(...issue.weather), R, t + 74, textWidth, font('body', 31), 46, INK);
        y = Math.max(y + side + 34, t);

        // Other stories, two by two
        rule(y, 4);
        const col = (W - PAD * 2 - 44) / 2;
        for (let i = 0; i < issue.stories.length; i += 2) {
          const top = y;
          const ends = issue.stories.slice(i, i + 2).map((s, c) => {
            const px = R - c * (col + 44);
            const h = para(tx(...s.headline), px, top + 104, col, font('display', 50), 52, INK);
            line(tx(...s.label), px, top + 46, font('bold', 26), RED);
            return para(tx(...s.body), px, h + 4, col, font('body', 28), 42, SOFT);
          });
          y = Math.max(...ends) - 8;
          ctx.fillStyle = INK;
          ctx.fillRect(W / 2 - 1, top + 24, 2, y - top - 36);
          rule(y, 2);
        }

        // Table, and small ads beside it
        const top = y;
        line(tx('الترتيب', 'Table'), R, top + 56, font('display', 44), INK);
        let ty = top + 108;
        for (const row of issue.table) {
          const p = getManager(row.id)!.player;
          line(String(row.rank), R, ty, font('score', 36), RED);
          line(tx(p.nameAr || p.name, p.name), R - 42, ty, font('bold', 29), INK);
          line(String(row.total), R - col, ty, font('score', 38), INK, 'end');
          ty += 48;
        }
        let ay = top + 56;
        if (issue.ads.length) {
          line(tx('إعلانات مبوبة', 'Small ads'), W / 2 - 22, ay, font('display', 44), INK);
          ay += 48;
          for (const ad of issue.ads) ay = para(tx(...ad), W / 2 - 22, ay, col, font('body', 26), 38, INK) + 14;
        }
        const end = Math.max(ty, ay) - 6;
        ctx.fillStyle = INK;
        ctx.fillRect(W / 2 - 1, top + 24, 2, end - top - 36);
        rule(end, 6);
        line(window.location.host, W / 2, end + 50, font('bold', 28), SOFT, 'center');
        return end + 80;
      };

      // Text length decides the height: measure on a tall sheet, then draw the real one.
      el.width = W; el.height = 2600;
      const height = Math.ceil(paint(2600));
      el.height = height;
      paint(height);
      setReady(true);
    };
    draw();
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issue, language]);

  return (
    <>
      <canvas ref={canvas} className="hidden" aria-hidden />
      <button onClick={() => canvas.current && sharePicture(canvas.current, `league-paper-gw${issue.week}.png`)} disabled={!ready} className="btn-lime">
        {tx('شارك الجريدة كصورة', 'Share as a picture')}
      </button>
    </>
  );
}
