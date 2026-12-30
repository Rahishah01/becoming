import { jsPDF } from 'jspdf';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { VillageScenery } from '../components/VillageScenery';
import { ACCENT_META } from '../data/seed';
import type { VisionNode, VisionWorld } from '../types';
import { isRecapOfficiallyUnlocked, isYearLocked } from './calendar';
import { renderCroppedJpegForPdf } from './image';
import { computeAutoEdges, MAP_H, MAP_W, TERRAIN_META, VILLAGE_START, VILLAGE_END } from './mapGeometry';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;

type Rgb = readonly [number, number, number];

const C = {
  night: [16, 21, 36] as Rgb,
  nightDeep: [10, 14, 25] as Rgb,
  surface: [23, 30, 51] as Rgb,
  border: [44, 55, 84] as Rgb,
  ivory: [248, 247, 243] as Rgb,
  muted: [152, 162, 188] as Rgb,
  subtle: [102, 113, 142] as Rgb,
  lime: [200, 242, 119] as Rgb,
  aqua: [110, 225, 205] as Rgb,
  indigo: [130, 119, 255] as Rgb,
  coral: [255, 134, 104] as Rgb,
  amber: [244, 184, 96] as Rgb,
};

function setFill(doc: jsPDF, rgb: Rgb) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}
function setDraw(doc: jsPDF, rgb: Rgb) {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}
function setText(doc: jsPDF, rgb: Rgb) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
}

function cleanText(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, ' / ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function drawChrome(doc: jsPDF, world: VisionWorld, rightText: string) {
  setFill(doc, C.night);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setText(doc, C.aqua);
  doc.text('becoming.', MARGIN, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  setText(doc, C.muted);
  doc.text(cleanText(rightText.toUpperCase()), PAGE_W - MARGIN, 13, { align: 'right' });

  setDraw(doc, C.border);
  doc.setLineWidth(0.25);
  doc.line(MARGIN, 16.5, PAGE_W - MARGIN, 16.5);

  doc.line(MARGIN, PAGE_H - 14, PAGE_W - MARGIN, PAGE_H - 14);
  doc.setFontSize(7);
  setText(doc, C.subtle);
  doc.text(
    cleanText(`${world.ownerName.toUpperCase()}'S ${world.year} WORLD  /  ${TERRAIN_META[world.terrain].name.toUpperCase()}`),
    MARGIN,
    PAGE_H - 9.5
  );
  doc.text(cleanText(rightText.toUpperCase()), PAGE_W - MARGIN, PAGE_H - 9.5, {
    align: 'right',
  });
}

function drawCover(doc: jsPDF, world: VisionWorld) {
  drawChrome(doc, world, `Annual Map / ${world.year}`);

  // Eyebrow
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setText(doc, C.aqua);
  doc.text(cleanText(`${world.ownerName.toUpperCase()}'S WORLD`), MARGIN, 36);

  // Big Year
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(46);
  setText(doc, C.ivory);
  doc.text(String(world.year), MARGIN, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  setText(doc, C.muted);
  doc.text(cleanText(world.tagline || 'Your future is a world to explore.'), MARGIN, 64);

  const achieved = world.nodes.filter((n) => n.achieved).length;
  const totalMilestones = world.nodes.reduce((sum, n) => sum + n.milestones.length, 0);
  const completedMilestones = world.nodes.reduce(
    (sum, n) => sum + n.milestones.filter((m) => m.completed).length,
    0
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  setText(doc, C.lime);
  doc.text(
    cleanText(
      `${achieved} / ${world.nodes.length} destinations achieved   /   ${completedMilestones} / ${totalMilestones} milestones`
    ),
    PAGE_W - MARGIN,
    54,
    { align: 'right' }
  );

  // Rendered constellation map snapshot panel
  const mapX = MARGIN;
  const mapY = 78;
  const mapW = CONTENT_W;
  const mapH = (mapW * MAP_H) / MAP_W;

  setFill(doc, C.nightDeep);
  setDraw(doc, C.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(mapX, mapY, mapW, mapH, 4, 4, 'FD');

  const sx = mapW / MAP_W;
  const sy = mapH / MAP_H;

  // Edges
  const edges = world.edges?.length
    ? world.edges
    : computeAutoEdges(world.nodes, world.terrain);
  setDraw(doc, [74, 88, 122]);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([1.6, 1.8], 0);
  edges.forEach(([aId, bId]) => {
    const a = world.nodes.find((n) => n.id === aId);
    const b = world.nodes.find((n) => n.id === bId);
    if (!a || !b) return;
    doc.line(mapX + a.x * sx, mapY + a.y * sy, mapX + b.x * sx, mapY + b.y * sy);
  });
  doc.setLineDashPattern([], 0);

  // Nodes
  world.nodes.forEach((node) => {
    const nx = mapX + node.x * sx;
    const ny = mapY + node.y * sy;
    const rgb = hexToRgb(ACCENT_META[node.accent].hex);

    if (node.achieved) {
      setFill(doc, C.lime);
      doc.circle(nx, ny, 3.8, 'F');
    } else {
      setFill(doc, C.nightDeep);
      setDraw(doc, rgb);
      doc.setLineWidth(0.6);
      doc.circle(nx, ny, 3.6, 'FD');
      setFill(doc, rgb);
      doc.circle(nx, ny, 1.2, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setText(doc, C.ivory);
    doc.text(cleanText(node.mapLabel), nx, ny + 7.2, { align: 'center' });
  });

  // Legend below map
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  setText(doc, C.muted);
  doc.text('Lit marker = achieved    /    Ring marker = open', MARGIN, mapY + mapH + 8);
  doc.text(
    cleanText(TERRAIN_META[world.terrain].name),
    PAGE_W - MARGIN,
    mapY + mapH + 8,
    { align: 'right' }
  );

  // Summary directory preview below
  const startY = mapY + mapH + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setText(doc, C.ivory);
  doc.text('DESTINATIONS IN THIS WORLD', MARGIN, startY);

  let rowY = startY + 8;
  const colW = (CONTENT_W - 10) / 2;
  world.nodes.slice(0, 12).forEach((node, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = MARGIN + col * (colW + 10);
    const y = rowY + row * 9;
    if (y > PAGE_H - 22) return;

    const rgb = node.achieved ? C.lime : hexToRgb(ACCENT_META[node.accent].hex);
    setFill(doc, rgb);
    doc.circle(x + 1.5, y - 1.2, 1.3, 'F');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setText(doc, node.achieved ? C.lime : C.ivory);
    doc.text(cleanText(node.title), x + 5, y);

    const doneMs = node.milestones.filter((m) => m.completed).length;
    doc.setFontSize(7.2);
    setText(doc, C.subtle);
    doc.text(
      `${doneMs}/${node.milestones.length}`,
      x + colW,
      y,
      { align: 'right' }
    );
  });
}

async function drawNodePage(
  doc: jsPDF,
  world: VisionWorld,
  node: VisionNode,
  index: number
) {
  doc.addPage();
  drawChrome(
    doc,
    world,
    `Destination ${String(index + 1).padStart(2, '0')} / ${String(world.nodes.length).padStart(2, '0')}`
  );

  const accent = hexToRgb(ACCENT_META[node.accent].hex);
  setFill(doc, accent);
  doc.rect(MARGIN, 28, 16, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setText(doc, node.achieved ? C.lime : accent);
  doc.text(
    node.achieved ? 'ACHIEVED DESTINATION' : 'OPEN DESTINATION',
    MARGIN + 20,
    29.6
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  setText(doc, C.ivory);
  const titleLines = doc.splitTextToSize(cleanText(node.title), CONTENT_W) as string[];
  doc.text(titleLines, MARGIN, 40);

  let y = 40 + titleLines.length * 9 + 2;
  if (node.description.trim()) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    setText(doc, C.muted);
    const descLines = doc.splitTextToSize(cleanText(node.description), CONTENT_W) as string[];
    doc.text(descLines, MARGIN, y);
    y += descLines.length * 5.2 + 8;
  } else {
    y += 4;
  }

  // Milestones card
  const doneMs = node.milestones.filter((m) => m.completed).length;
  const msBoxH = Math.max(20, 14 + node.milestones.length * 7.5);
  setFill(doc, C.surface);
  setDraw(doc, C.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN, y, CONTENT_W, msBoxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setText(doc, C.ivory);
  doc.text('MILESTONES', MARGIN + 6, y + 7.5);
  setText(doc, C.aqua);
  doc.text(`${doneMs} / ${node.milestones.length} completed`, PAGE_W - MARGIN - 6, y + 7.5, {
    align: 'right',
  });

  let my = y + 15;
  if (node.milestones.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    setText(doc, C.subtle);
    doc.text('No milestones listed yet.', MARGIN + 6, my);
  } else {
    node.milestones.forEach((m) => {
      if (m.completed) {
        setFill(doc, C.lime);
        doc.roundedRect(MARGIN + 6, my - 3.2, 3.8, 3.8, 0.8, 0.8, 'F');
      } else {
        setDraw(doc, C.subtle);
        doc.setLineWidth(0.3);
        doc.roundedRect(MARGIN + 6, my - 3.2, 3.8, 3.8, 0.8, 0.8, 'S');
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      setText(doc, m.completed ? C.lime : C.ivory);
      doc.text(cleanText(m.label), MARGIN + 13, my);
      my += 7.5;
    });
  }

  y += msBoxH + 10;

  // Photos grid (2 columns, supports unlimited extra photos & original inspiration archive)
  const gap = 8;
  const cardW = (CONTENT_W - gap) / 2;
  const imgH = cardW * 0.72;

  for (let i = 0; i < node.photos.length; i++) {
    const photo = node.photos[i];
    const col = i % 2;
    const x = MARGIN + col * (cardW + gap);
    const cardH = imgH + 20;

    if (col === 0 && y + cardH > PAGE_H - 22) {
      doc.addPage();
      drawChrome(doc, world, `${node.mapLabel} / Memories`);
      y = 26;
    }

    setFill(doc, C.surface);
    setDraw(doc, C.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, cardW, cardH, 2.5, 2.5, 'FD');

    const imgX = x + 3;
    const imgY = y + 3;
    const imgW = cardW - 6;

    const src = photo.imageDataUrl ?? photo.previousInspirationDataUrl ?? null;
    let drew = false;
    if (src) {
      const jpg = await renderCroppedJpegForPdf(src, imgW / imgH, 720);
      if (jpg) {
        doc.addImage(jpg, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'MEDIUM');
        drew = true;
      }
    }

    if (!drew) {
      setFill(doc, C.nightDeep);
      doc.rect(imgX, imgY, imgW, imgH, 'F');
      setDraw(doc, accent);
      doc.setLineWidth(0.35);
      doc.circle(imgX + imgW / 2, imgY + imgH / 2 - 2, 7, 'S');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      setText(doc, C.subtle);
      doc.text(
        photo.role === 'inspiration' ? 'No inspiration photo yet' : 'No real memory photo yet',
        imgX + imgW / 2,
        imgY + imgH / 2 + 12,
        { align: 'center' }
      );
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    setText(doc, photo.role === 'memory' ? C.lime : C.indigo);
    const roleLabel = photo.replacedWithAchievement
      ? 'ACHIEVED MEMORY'
      : photo.role === 'inspiration'
        ? 'INSPIRATION'
        : 'REAL MEMORY';
    doc.text(
      cleanText(`${roleLabel}${photo.dateLabel ? `  /  ${photo.dateLabel}` : ''}`),
      imgX,
      imgY + imgH + 6
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    setText(doc, photo.caption.trim() ? C.ivory : C.subtle);
    const capLines = doc.splitTextToSize(
      cleanText(photo.caption.trim() || 'No caption added.'),
      imgW
    ) as string[];
    doc.text(capLines.slice(0, 2), imgX, imgY + imgH + 11);

    if (col === 1 || i === node.photos.length - 1) {
      y += cardH + 8;
    }
  }
}

function drawRecapSummary(doc: jsPDF, world: VisionWorld) {
  doc.addPage();
  drawChrome(doc, world, `Year Wrapped / ${world.year}`);

  const unlocked = isRecapOfficiallyUnlocked(world.year);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setText(doc, C.aqua);
  doc.text(
    unlocked ? `YEAR WRAPPED / ${world.year}` : `PREVIEW / OPENS DEC 15, ${world.year}`,
    MARGIN,
    36
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  setText(doc, C.ivory);
  doc.text('Your year in motion.', MARGIN, 52);

  const achieved = world.nodes.filter((n) => n.achieved).length;
  const open = world.nodes.length - achieved;
  const totalMs = world.nodes.reduce((sum, n) => sum + n.milestones.length, 0);
  const doneMs = world.nodes.reduce(
    (sum, n) => sum + n.milestones.filter((m) => m.completed).length,
    0
  );
  const photos = world.nodes.reduce(
    (sum, n) => sum + n.photos.filter((p) => Boolean(p.imageDataUrl) && (p.role === 'memory' || p.replacedWithAchievement)).length,
    0
  );

  const stats = [
    { label: 'DESTINATIONS', value: String(world.nodes.length), color: C.ivory },
    { label: 'ACHIEVED', value: String(achieved), color: C.lime },
    { label: 'STILL OPEN', value: String(open), color: C.coral },
    { label: 'MILESTONES DONE', value: `${doneMs}/${totalMs}`, color: C.aqua },
    { label: 'MEMORY PHOTOS', value: String(photos), color: C.indigo },
    { label: 'TERRAIN', value: TERRAIN_META[world.terrain].name, color: C.amber },
  ];

  const colW = (CONTENT_W - 10) / 2;
  stats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = MARGIN + col * (colW + 10);
    const y = 74 + row * 28;

    setFill(doc, C.surface);
    setDraw(doc, C.border);
    doc.roundedRect(x, y, colW, 22, 2.5, 2.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    setText(doc, stat.color);
    doc.text(cleanText(stat.value), x + 6, y + 10.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    setText(doc, C.muted);
    doc.text(stat.label, x + 6, y + 16.5);
  });

  // Unfinished visions carry-forward status
  const unfinished = world.nodes.filter((n) => !n.achieved);
  if (unfinished.length > 0) {
    let uy = 172;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    setText(doc, C.ivory);
    doc.text('CARRY-FORWARD DECISIONS', MARGIN, uy);
    uy += 8;

    unfinished.forEach((node) => {
      if (uy > PAGE_H - 20) return;
      const decision =
        node.carryDecision === 'release'
          ? 'RELEASE'
          : node.carryDecision === 'rewrite'
            ? 'REWRITE'
            : node.carryDecision === 'carry' ? 'CARRY FORWARD' : 'NOT SELECTED';
      setDraw(doc, C.border);
      doc.setLineWidth(0.2);
      doc.line(MARGIN, uy + 2.5, PAGE_W - MARGIN, uy + 2.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      setText(doc, C.ivory);
      doc.text(cleanText(node.title), MARGIN, uy);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      setText(
        doc,
        node.carryDecision === 'release'
          ? C.subtle
          : node.carryDecision === 'rewrite'
            ? C.coral
            : C.aqua
      );
      doc.text(decision, PAGE_W - MARGIN, uy, { align: 'right' });
      uy += 9.5;
    });
  }
}

export async function exportWorldToPdf(world: VisionWorld): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  drawCover(doc, world);
  for (let i = 0; i < world.nodes.length; i++) {
    await drawNodePage(doc, world, world.nodes[i], i);
  }
  drawRecapSummary(doc, world);

  const safeOwner =
    world.ownerName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'world';
  const fileName = `becoming-${safeOwner}-${world.year}.pdf`;
  doc.save(fileName);
  return fileName;
}

/** Render the existing village art into the shareable card, without altering the live map. */
async function drawVillageBackdrop(ctx: CanvasRenderingContext2D, world: VisionWorld, x: number, y: number, w: number, h: number) {
  const host = document.createElement('div');
  const root = createRoot(host);
  let svg = '';
  try {
    flushSync(() => root.render(createElement('svg', {
      xmlns: 'http://www.w3.org/2000/svg', width: MAP_W, height: MAP_H,
      viewBox: `0 0 ${MAP_W} ${MAP_H}`, preserveAspectRatio: 'none',
    }, createElement('rect', { width: MAP_W, height: MAP_H, fill: '#101524' }),
    createElement(VillageScenery, {
      year: world.year, nextYear: world.year + 1, nextYearLocked: isYearLocked(world.year + 1),
      onStartClick: () => {}, onPortalClick: () => {},
    }))));
    svg = new XMLSerializer().serializeToString(host.firstElementChild!);
  } finally { root.unmount(); }
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Village art could not be rendered'));
      img.src = url;
    });
    ctx.drawImage(img, x, y, w, h);
  } finally { URL.revokeObjectURL(url); }
  // Fixed firefly glows, matching the live map's warm atmosphere.
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  for (let i=0; i<45; i++) {
    const fx=x+((i*137.73+world.year*7)%w), fy=y+((i*67.91+world.year*3)%h);
    const tone=i%3===0?'244,184,96':i%3===1?'110,225,205':'248,247,243';
    const glow=ctx.createRadialGradient(fx,fy,0,fx,fy,9);
    glow.addColorStop(0,`rgba(${tone},0.7)`); glow.addColorStop(1,`rgba(${tone},0)`);
    ctx.fillStyle=glow;ctx.fillRect(fx-9,fy-9,18,18);
    ctx.fillStyle=`rgba(${tone},0.85)`;ctx.beginPath();ctx.arc(fx,fy,1.5,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

/**
 * Generates a crisp 1080x1350 shareable recap card PNG purely on the client.
 */
export async function exportRecapCardPng(world: VisionWorld): Promise<string> {
      const W = 1080;
      const H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas unavailable');
      }

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0C1120');
      bg.addColorStop(0.55, '#101524');
      bg.addColorStop(1, '#090D18');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Soft ambient glows
      const g1 = ctx.createRadialGradient(240, 260, 20, 240, 260, 460);
      g1.addColorStop(0, 'rgba(130, 119, 255, 0.22)');
      g1.addColorStop(1, 'transparent');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(840, 960, 20, 840, 960, 440);
      g2.addColorStop(0, 'rgba(110, 225, 205, 0.16)');
      g2.addColorStop(1, 'transparent');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Frame border
      ctx.strokeStyle = 'rgba(248, 247, 243, 0.12)';
      ctx.lineWidth = 2;
      ctx.strokeRect(48, 48, W - 96, H - 96);

      // Wordmark
      ctx.fillStyle = '#F8F7F3';
      ctx.font = '56px Georgia, serif';
      ctx.fillText('becoming.', 92, 136);

      ctx.fillStyle = '#6EE1CD';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(`${world.ownerName.toUpperCase()}'S ${world.year} WORLD`, 92, 220);

      ctx.fillStyle = '#F8F7F3';
      ctx.font = '700 112px system-ui, sans-serif';
      ctx.fillText(String(world.year), 92, 336);

      // The same village artwork shown in the interactive map
      const mx = 92;
      const my = 400;
      const mw = W - 184;
      const mh = 500;
      ctx.fillStyle = 'rgba(10, 14, 25, 0.72)';
      ctx.strokeStyle = 'rgba(248, 247, 243, 0.12)';
      ctx.lineWidth = 2;
      ctx.fillRect(mx, my, mw, mh);
      await drawVillageBackdrop(ctx, world, mx, my, mw, mh);
      ctx.strokeRect(mx, my, mw, mh);
      ctx.save();ctx.beginPath();ctx.rect(mx,my,mw,mh);ctx.clip();

      const edges = world.edges?.length
        ? world.edges
        : computeAutoEdges(world.nodes, world.terrain);
      // Connect the village hut and horizon gate to the nearest destinations.
      const closest = (anchor: {x:number,y:number}) => [...world.nodes].sort((a,b) =>
        Math.hypot(a.x-anchor.x,a.y-anchor.y)-Math.hypot(b.x-anchor.x,b.y-anchor.y))[0];
      const start=closest(VILLAGE_START), end=closest(VILLAGE_END);
      ctx.strokeStyle='rgba(248,247,243,0.33)';
      ctx.lineWidth=2; ctx.setLineDash([5,7]);
      for (const [anchor,node] of [[VILLAGE_START,start],[VILLAGE_END,end]] as const) {
        if (!node) continue;
        ctx.beginPath();ctx.moveTo(mx+anchor.x/MAP_W*mw,my+anchor.y/MAP_H*mh);
        ctx.lineTo(mx+node.x/MAP_W*mw,my+node.y/MAP_H*mh);ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(152, 162, 188, 0.58)';
      ctx.setLineDash([8, 10]);
      ctx.lineWidth = 2;
      edges.forEach(([aId, bId]) => {
        const a = world.nodes.find((n) => n.id === aId);
        const b = world.nodes.find((n) => n.id === bId);
        if (!a || !b) return;
        ctx.beginPath();
        ctx.moveTo(mx + (a.x / MAP_W) * mw, my + (a.y / MAP_H) * mh);
        ctx.lineTo(mx + (b.x / MAP_W) * mw, my + (b.y / MAP_H) * mh);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      world.nodes.forEach((node) => {
        const nx = mx + (node.x / MAP_W) * mw;
        const ny = my + (node.y / MAP_H) * mh;
        const color = node.achieved ? '#C8F277' : ACCENT_META[node.accent].hex;
        ctx.beginPath();
        ctx.arc(nx, ny, node.achieved ? 18 : 16, 0, Math.PI * 2);
        if (node.achieved) {
          ctx.fillStyle = '#C8F277';
          ctx.fill();
        } else {
          ctx.fillStyle = '#0A0E19';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(nx, ny, 5, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        }
        ctx.fillStyle = '#F8F7F3';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle='rgba(10,14,25,0.85)';ctx.lineWidth=5;
        ctx.strokeText(node.mapLabel, nx, ny + 32);
        ctx.fillText(node.mapLabel, nx, ny + 32);
      });
      ctx.restore();
      ctx.textAlign = 'left';

      // Stats strip
      const achieved = world.nodes.filter((n) => n.achieved).length;
      const doneMs = world.nodes.reduce(
        (s, n) => s + n.milestones.filter((m) => m.completed).length,
        0
      );
      const totalMs = world.nodes.reduce((s, n) => s + n.milestones.length, 0);
      const photos = world.nodes.reduce(
        (s, n) => s + n.photos.filter((p) => Boolean(p.imageDataUrl) && (p.role === 'memory' || p.replacedWithAchievement)).length,
        0
      );

      const statItems = [
        { k: 'ACHIEVED', v: `${achieved}/${world.nodes.length}`, c: '#C8F277' },
        { k: 'MILESTONES', v: `${doneMs}/${totalMs}`, c: '#6EE1CD' },
        { k: 'MEMORIES', v: String(photos), c: '#FF8668' },
      ];
      statItems.forEach((st, i) => {
        const sx = 92 + i * 310;
        ctx.fillStyle = st.c;
        ctx.font = '700 64px system-ui, sans-serif';
        ctx.fillText(st.v, sx, 1020);
        ctx.fillStyle = '#98A2BC';
        ctx.font = '600 20px system-ui, sans-serif';
        ctx.fillText(st.k, sx, 1062);
      });

      ctx.fillStyle = '#F8F7F3';
      ctx.font = 'italic 30px Georgia, serif';
      ctx.fillText('Your future is a world to explore.', 92, 1200);

      const fileName = `becoming-recap-${world.year}.png`;
      const link = document.createElement('a');
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      link.click();
      return fileName;
}
