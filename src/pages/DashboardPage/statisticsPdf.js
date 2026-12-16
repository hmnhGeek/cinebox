/*
 * The CineBox library report.
 *
 * Pages are written as vector PDF (real text, paths and shadings), so they stay
 * sharp at any zoom and the text can be selected. No dependencies: text uses the
 * standard Helvetica and Times fonts, measured with their metric-compatible
 * system fonts. Text those fonts cannot encode (for example Japanese or Hindi
 * titles) is embedded as a small high-resolution image instead.
 */
import logoUrl from "../../assets/logo.png";
import {
  formatHours,
  formatSize,
  percentOf,
  summarise,
  toSlices,
} from "./statisticsFormat";
import { buildInsights } from "./statisticsInsights";

// Layout units: an A4 page is 794 x 1123, origin top left.
const W = 794;
const H = 1123;
const PT = 0.75;
const PT_H = 841.89;
const M = 58;
const CW = W - 2 * M;

const C = {
  bg: "#0f0f0d",
  glow: "#242017",
  card: "#181715",
  border: "#302e28",
  hairline: "#4a4231",
  gold: "#c4a66a",
  goldLight: "#e3cb95",
  goldDark: "#927a47",
  text: "#f0eee8",
  muted: "#a5a197",
};

const FONTS = {
  sans: { id: "F1", base: "Helvetica", css: "Arial, Helvetica, sans-serif", style: "" },
  serif: { id: "F2", base: "Times-Roman", css: '"Times New Roman", Times, serif', style: "" },
  italic: { id: "F3", base: "Times-Italic", css: '"Times New Roman", Times, serif', style: "italic " },
};

// Characters outside Latin-1 that WinAnsiEncoding still supports.
const WIN_ANSI = {
  "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92,
  "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97,
};

const n = (value) => Number(value.toFixed(3));
const rgb = (hex) =>
  [1, 3, 5].map((i) => n(parseInt(hex.slice(i, i + 2), 16) / 255)).join(" ");

function encodeWinAnsi(value) {
  let out = "";
  for (const char of value) {
    const code = WIN_ANSI[char] ?? char.codePointAt(0);
    const printable =
      (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || char in WIN_ANSI;
    if (!printable) return null;
    out += code.toString(16).padStart(2, "0");
  }
  return out;
}

const measurer = document.createElement("canvas").getContext("2d");

function measure(value, size, font, spacing = 0) {
  measurer.font = `${font.style}${size}px ${font.css}`;
  return measurer.measureText(value).width + spacing * Array.from(value).length;
}

function fitText(value, size, font, spacing, maxWidth) {
  if (!maxWidth || measure(value, size, font, spacing) <= maxWidth) return value;
  const chars = Array.from(value);
  while (chars.length > 1 && measure(`${chars.join("")}…`, size, font, spacing) > maxWidth) {
    chars.pop();
  }
  return `${chars.join("").trimEnd()}…`;
}

function wrapText(value, size, font, maxWidth, maxLines) {
  const words = value.split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && measure(candidate, size, font) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    const rest = lines.splice(maxLines - 1).join(" ");
    lines.push(fitText(rest, size, font, 0, maxWidth));
  }
  return lines;
}

function splitChannels(data) {
  const color = new Uint8Array((data.length / 4) * 3);
  const alpha = new Uint8Array(data.length / 4);
  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    color.set(data.subarray(i, i + 3), p * 3);
    alpha[p] = data[i + 3];
  }
  return { color, alpha };
}

class Page {
  constructor(doc) {
    this.doc = doc;
    this.ops = [`${PT} 0 0 ${-PT} 0 ${PT_H} cm`];
  }

  rect(x, y, w, h, color) {
    this.ops.push(`${rgb(color)} rg ${n(x)} ${n(y)} ${n(w)} ${n(h)} re f`);
  }

  roundedPath(x, y, w, h, radii) {
    const [tl, tr, br, bl] = Array.isArray(radii) ? radii : [radii, radii, radii, radii];
    const k = 0.5523;
    const p = (...values) => values.map(n).join(" ");
    return [
      `${p(x + tl, y)} m`,
      `${p(x + w - tr, y)} l`,
      `${p(x + w - tr + tr * k, y, x + w, y + tr - tr * k, x + w, y + tr)} c`,
      `${p(x + w, y + h - br)} l`,
      `${p(x + w, y + h - br + br * k, x + w - br + br * k, y + h, x + w - br, y + h)} c`,
      `${p(x + bl, y + h)} l`,
      `${p(x + bl - bl * k, y + h, x, y + h - bl + bl * k, x, y + h - bl)} c`,
      `${p(x, y + tl)} l`,
      `${p(x, y + tl - tl * k, x + tl - tl * k, y, x + tl, y)} c h`,
    ].join(" ");
  }

  box(x, y, w, h, radius, fill, stroke) {
    const path = this.roundedPath(x, y, w, h, radius);
    if (fill) this.ops.push(`${rgb(fill)} rg ${path} f`);
    if (stroke) this.ops.push(`${rgb(stroke)} RG 0.8 w ${path} S`);
  }

  shade(path, dictionary) {
    const name = this.doc.shading(dictionary);
    this.ops.push(`q ${path} W n /${name} sh Q`);
  }

  gradient(path, x0, y0, x1, y1, from, to) {
    this.shade(
      path,
      `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${[x0, y0, x1, y1].map(n).join(" ")}] ` +
        `/Extend [true true] /Function << /FunctionType 2 /Domain [0 1] /N 1 /C0 [${rgb(from)}] /C1 [${rgb(to)}] >> >>`,
    );
  }

  glow(cx, cy, radius) {
    this.shade(
      `0 0 ${W} ${H} re`,
      `<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${cx} ${cy} 0 ${cx} ${cy} ${radius}] ` +
        `/Extend [false true] /Function << /FunctionType 2 /Domain [0 1] /N 1.4 /C0 [${rgb(C.glow)}] /C1 [${rgb(C.bg)}] >> >>`,
    );
  }

  /** A ring segment between two angles, filled. */
  sector(cx, cy, outer, inner, start, end, color) {
    const steps = Math.ceil((end - start) / (Math.PI / 2));
    const step = (end - start) / steps;
    const at = (r, a) => `${n(cx + r * Math.cos(a))} ${n(cy + r * Math.sin(a))}`;
    const arc = (r, from, delta) => {
      const k = (4 / 3) * Math.tan(delta / 4);
      const to = from + delta;
      const c1 = `${n(cx + r * (Math.cos(from) - k * Math.sin(from)))} ${n(cy + r * (Math.sin(from) + k * Math.cos(from)))}`;
      const c2 = `${n(cx + r * (Math.cos(to) + k * Math.sin(to)))} ${n(cy + r * (Math.sin(to) - k * Math.cos(to)))}`;
      return `${c1} ${c2} ${at(r, to)} c`;
    };
    const path = [`${at(outer, start)} m`];
    for (let i = 0; i < steps; i += 1) path.push(arc(outer, start + i * step, step));
    path.push(`${at(inner, end)} l`);
    for (let i = 0; i < steps; i += 1) path.push(arc(inner, end - i * step, -step));
    this.ops.push(`${rgb(color)} rg ${path.join(" ")} h f`);
  }

  image(name, x, y, w, h) {
    this.ops.push(`q ${n(w)} 0 0 ${n(-h)} ${n(x)} ${n(y + h)} cm /${name} Do Q`);
  }

  text(value, x, y, options = {}) {
    const {
      size = 12,
      color = C.text,
      font = FONTS.sans,
      align = "left",
      spacing = 0,
      maxWidth,
    } = options;

    const output = fitText(String(value), size, font, spacing, maxWidth);
    const width = measure(output, size, font, spacing);
    // Letter spacing trails the last glyph; leave it out when aligning.
    const visible = width - spacing;
    const left = align === "right" ? x - visible : align === "center" ? x - visible / 2 : x;
    const hex = encodeWinAnsi(output);

    if (hex !== null) {
      this.ops.push(
        `BT ${rgb(color)} rg /${font.id} ${size} Tf ${n(spacing)} Tc 1 0 0 -1 ${n(left)} ${n(y)} Tm <${hex}> Tj ET`,
      );
      return width;
    }

    const scale = 6;
    const canvas = document.createElement("canvas");
    const pad = size * 0.3;
    canvas.width = Math.ceil((width + pad * 2) * scale);
    canvas.height = Math.ceil(size * 1.7 * scale);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.scale(scale, scale);
    ctx.font = `${font.style}${size}px ${font.css}`;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillStyle = color;
    ctx.fillText(output, pad, size * 1.25);
    const name = this.doc.addImage(ctx.getImageData(0, 0, canvas.width, canvas.height));
    this.image(name, left - pad, y - size * 1.25, canvas.width / scale, canvas.height / scale);
    return width;
  }
}

class Doc {
  constructor() {
    this.pages = [];
    this.images = [];
    this.shadings = [];
  }

  page() {
    const page = new Page(this);
    page.rect(0, 0, W, H, C.bg);
    page.glow(W, 0, 760);
    this.pages.push(page);
    return page;
  }

  shading(dictionary) {
    this.shadings.push(dictionary);
    return `Sh${this.shadings.length}`;
  }

  addImage(imageData) {
    this.images.push({
      width: imageData.width,
      height: imageData.height,
      ...splitChannels(imageData.data),
    });
    return `Im${this.images.length}`;
  }

  async build() {
    const encoder = new TextEncoder();
    const chunks = [];
    const offsets = [];
    let length = 0;
    let next = 1;

    const write = (part) => {
      const bytes = typeof part === "string" ? encoder.encode(part) : part;
      chunks.push(bytes);
      length += bytes.length;
    };
    const object = (id, ...parts) => {
      offsets[id] = length;
      write(`${id} 0 obj\n`);
      parts.forEach(write);
      write("\nendobj\n");
    };
    const deflate = async (bytes) => {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    };
    const stream = async (id, dictionary, bytes) => {
      const data = await deflate(bytes);
      object(id, `<< ${dictionary} /Filter /FlateDecode /Length ${data.length} >>\nstream\n`, data, "\nendstream");
    };
    const reserve = () => next++;

    const catalog = reserve();
    const tree = reserve();
    const info = reserve();
    const fonts = Object.values(FONTS).map((font) => ({ ...font, object: reserve() }));
    const shadings = this.shadings.map(() => reserve());
    const images = this.images.map(() => ({ color: reserve(), mask: reserve() }));
    const pages = this.pages.map(() => ({ page: reserve(), content: reserve() }));

    const resources =
      `<< /Font << ${fonts.map((f) => `/${f.id} ${f.object} 0 R`).join(" ")} >>` +
      ` /Shading << ${shadings.map((id, i) => `/Sh${i + 1} ${id} 0 R`).join(" ")} >>` +
      ` /XObject << ${images.map((im, i) => `/Im${i + 1} ${im.color} 0 R`).join(" ")} >> >>`;

    write("%PDF-1.5\n");
    object(catalog, `<< /Type /Catalog /Pages ${tree} 0 R >>`);
    object(tree, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((p) => `${p.page} 0 R`).join(" ")}] >>`);
    object(info, "<< /Title (CineBox library report) /Creator (CineBox) >>");
    fonts.forEach((font) =>
      object(font.object, `<< /Type /Font /Subtype /Type1 /BaseFont /${font.base} /Encoding /WinAnsiEncoding >>`),
    );
    this.shadings.forEach((dictionary, i) => object(shadings[i], dictionary));

    for (const [i, image] of this.images.entries()) {
      const size = `/Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /BitsPerComponent 8 /Interpolate true`;
      await stream(images[i].color, `${size} /ColorSpace /DeviceRGB /SMask ${images[i].mask} 0 R`, image.color);
      await stream(images[i].mask, `${size} /ColorSpace /DeviceGray`, image.alpha);
    }

    for (const [i, page] of this.pages.entries()) {
      object(
        pages[i].page,
        `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 595.28 ${PT_H}] /Resources ${resources} /Contents ${pages[i].content} 0 R >>`,
      );
      await stream(pages[i].content, "", encoder.encode(page.ops.join("\n")));
    }

    const xref = length;
    write(`xref\n0 ${next}\n0000000000 65535 f \n`);
    for (let id = 1; id < next; id += 1) {
      write(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
    }
    write(`trailer\n<< /Size ${next} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    return new Blob(chunks, { type: "application/pdf" });
  }
}

/** Loads the wordmark and turns its near-black background into transparency. */
function loadLogo(doc) {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = pixels.data;
      for (let i = 0; i < d.length; i += 4) {
        const peak = Math.max(d[i], d[i + 1], d[i + 2]);
        const alpha = Math.min(1, Math.max(0, (peak - 18) / 110));
        if (alpha > 0) {
          const lift = 1 / Math.max(alpha, peak / 255);
          d[i] *= lift;
          d[i + 1] *= lift;
          d[i + 2] *= lift;
        }
        d[i + 3] = Math.round(alpha * d[i + 3]);
      }
      resolve({ name: doc.addImage(pixels), ratio: image.width / image.height });
    };
    image.onerror = () => resolve(null);
    image.src = logoUrl;
  });
}

function card(page, x, y, w, h, title) {
  page.box(x, y, w, h, 10, C.card, C.border);
  if (title) {
    page.text(title, x + 26, y + 35, { size: 8.5, color: C.gold, spacing: 2.2 });
  }
}

/** Draws a section's explanation under its title; returns the height it took. */
function insight(page, x, y, w, value) {
  if (!value) return 0;

  const size = 12.5;
  const lines = wrapText(value, size, FONTS.italic, w - 66, 3);
  const height = lines.length * 17;
  page.rect(x + 26, y + 53, 1.6, height - 2, C.goldDark);
  lines.forEach((line, index) =>
    page.text(line, x + 39, y + 64 + index * 17, {
      size, color: "#bdb7a8", font: FONTS.italic, maxWidth: w - 60,
    }),
  );
  return height + 16;
}

function chrome(page, logo, section, number, total, title, accent, subtitle) {
  if (logo) page.image(logo.name, M, 42, 21 * logo.ratio, 21);
  page.text(section, W - M, 57, { size: 8, color: C.muted, align: "right", spacing: 2.6 });
  page.rect(M, 80, CW, 0.6, C.border);

  page.text(String(number - 1).padStart(2, "0"), M, 126, { size: 14, color: C.gold, font: FONTS.italic });
  page.rect(M + 24, 121, 34, 0.7, C.hairline);
  const width = page.text(`${title} `, M, 170, { size: 37, font: FONTS.serif });
  page.text(accent, M + width, 170, { size: 37, color: C.goldLight, font: FONTS.italic });
  page.text(subtitle, M, 198, { size: 10.5, color: C.muted });

  page.rect(M, H - 62, CW, 0.6, C.border);
  page.text("CINEBOX  ·  LIBRARY REPORT", M, H - 38, { size: 7.5, color: C.muted, spacing: 2 });
  page.text(`${String(number).padStart(2, "0")}  /  ${String(total).padStart(2, "0")}`, W - M, H - 38, {
    size: 7.5, color: C.muted, align: "right", spacing: 1.5,
  });
}

function donut(page, cx, cy, radius, slices, caption) {
  const visible = slices.filter((slice) => slice.count > 0);
  const total = visible.reduce((sum, slice) => sum + slice.count, 0);
  const gap = visible.length > 1 ? 0.022 : 0;
  const inner = radius * 0.68;
  let angle = -Math.PI / 2;

  visible.forEach((slice) => {
    const sweep = (slice.count / total) * Math.PI * 2;
    const trim = Math.min(gap, sweep * 0.3);
    page.sector(cx, cy, radius, inner, angle + trim / 2, angle + sweep - trim / 2, slice.color);
    angle += sweep;
  });

  if (caption) {
    page.text(caption.value, cx, cy + radius * 0.07, {
      size: radius * 0.47, font: FONTS.serif, align: "center", maxWidth: inner * 1.75,
    });
    page.text(caption.label, cx, cy + radius * 0.33, {
      size: 7, color: C.muted, align: "center", spacing: 1.6,
    });
  }
}

function legend(page, x, y, w, slices, percent, step) {
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const right = x + w;

  slices.forEach((slice, index) => {
    const line = y + index * step;
    page.box(x, line - 8, 8, 8, 2.5, slice.color, "#4b473e");
    page.text(slice.label, x + 19, line, { size: 10.5, maxWidth: w - (percent ? 108 : 68) });
    page.text(slice.count.toLocaleString("en-GB"), percent ? right - 42 : right, line, { size: 10.5, align: "right" });
    if (percent) {
      page.text(`${percentOf(slice.count, total)}%`, right, line, { size: 10.5, color: C.muted, align: "right" });
    }
    if (index < slices.length - 1) page.rect(x + 19, line + step / 2 - 4, w - 19, 0.5, "#282621");
  });
}

/** A card with an explanation, a donut and its legend: side by side when wide. */
function pieCard(page, x, y, w, h, title, slices, { percent = false, caption, note } = {}) {
  card(page, x, y, w, h, title);

  if (slices.length === 0) {
    page.text("Not enough data yet.", x + 26, y + 72, { size: 10.5, color: C.muted });
    return;
  }

  const taken = insight(page, x, y, w, note);
  const centre = caption ?? { value: slices.length.toString(), label: "" };

  if (w > 500) {
    const middle = y + 46 + taken + (h - 46 - taken) / 2;
    const radius = Math.min(94, (h - 84 - taken) / 2);
    const step = Math.min(31, (h - 90 - taken) / slices.length);
    donut(page, x + 160, middle - 4, radius, slices, centre);
    legend(page, x + 310, middle - ((slices.length - 1) * step) / 2, w - 342, slices, percent, step);
  } else {
    const radius = Math.min(82, (h - 90 - taken - slices.length * 25) / 2);
    const top = y + 58 + taken + radius;
    donut(page, x + w / 2, top, radius, slices, centre);
    legend(page, x + 26, top + radius + 38, w - 52, slices, percent, 25);
  }
}

function coverPage(page, summary, insights, logo, date, scope) {
  page.box(26, 26, W - 52, H - 52, 0, null, C.hairline);
  page.box(34, 34, W - 68, H - 68, 0, null, "#29251c");
  for (const [x, y, dx, dy] of [[26, 26, 1, 1], [W - 26, 26, -1, 1], [26, H - 26, 1, -1], [W - 26, H - 26, -1, -1]]) {
    page.rect(Math.min(x, x + 30 * dx), y - 1, 30, 2, C.gold);
    page.rect(x - 1, Math.min(y, y + 30 * dy), 2, 30, C.gold);
  }

  if (logo) {
    const width = 218;
    page.image(logo.name, (W - width) / 2, 142, width, width / logo.ratio);
  }

  const mid = W / 2;
  page.rect(mid - 168, 326, 62, 0.7, C.hairline);
  page.rect(mid + 106, 326, 62, 0.7, C.hairline);
  page.text("LIBRARY REPORT", mid, 330, { size: 10, color: C.gold, align: "center", spacing: 5 });
  page.text("Your library", mid, 445, { size: 72, font: FONTS.serif, align: "center" });
  page.text("in numbers", mid, 524, { size: 72, color: C.goldLight, font: FONTS.italic, align: "center" });

  const diamond = `${mid} 578 m ${mid + 5} 583 l ${mid} 588 l ${mid - 5} 583 l h`;
  page.ops.push(`${rgb(C.gold)} rg ${diamond} f`);
  page.rect(mid - 74, 582.6, 58, 0.7, C.hairline);
  page.rect(mid + 16, 582.6, 58, 0.7, C.hairline);
  page.text(date, mid, 638, { size: 16, color: C.muted, font: FONTS.italic, align: "center" });

  wrapText(insights.cover, 14, FONTS.serif, 440, 2).forEach((line, index) =>
    page.text(line, mid, 682 + index * 20, { size: 14, color: "#bdb7a8", font: FONTS.serif, align: "center" }),
  );

  page.text(scope, mid, 738, { size: 8, color: C.gold, align: "center", spacing: 2.2, maxWidth: 600 });

  const x = 76;
  const y = 768;
  const w = W - 2 * x;
  const cell = w / summary.headline.length;
  page.box(x, y, w, 150, 12, C.card, C.border);
  summary.headline.forEach((item, index) => {
    const cx = x + cell * (index + 0.5);
    if (index > 0) page.rect(x + cell * index, y + 36, 0.6, 78, C.border);
    page.text(item.value, cx, y + 86, { size: 33, font: FONTS.serif, align: "center", maxWidth: cell - 18 });
    page.text(item.label, cx, y + 114, { size: 7.5, color: C.muted, align: "center", spacing: 1.7, maxWidth: cell - 14 });
  });

  page.text("GENERATED BY CINEBOX", mid, H - 72, { size: 7.5, color: C.muted, align: "center", spacing: 3 });
}

function watchingPage(page, stats, summary, insights) {
  const w = CW;
  pieCard(page, M, 232, w, 286, "WATCH PROGRESS", summary.progress, {
    percent: true,
    note: insights.progress,
    caption: { value: `${percentOf(stats.watched, stats.movies)}%`, label: "WATCHED" },
  });

  let y = 532;
  if (summary.records.length > 0) {
    const rw = (w - 14) / 2;
    summary.records.forEach((record, index) => {
      const x = M + index * (rw + 14);
      card(page, x, y, rw, 194, record.label);
      const taken = insight(page, x, y, rw, insights[record.key]);
      page.text(record.value, x + 26, y + 84 + taken, { size: 38, color: C.goldLight, font: FONTS.serif });
      page.text(record.title, x + 26, y + 108 + taken, { size: 10.5, color: C.muted, maxWidth: rw - 52 });
    });
    y += 208;
  }

  const bottom = H - 76;
  const note = insights.collections
    ? wrapText(insights.collections, 12.5, FONTS.italic, w - 66, 3).length * 17 + 16
    : 0;
  const fit = Math.max(1, Math.floor((bottom - y - 108 - note) / 38));
  const all = stats.collections;
  const rows = all.length > fit ? all.slice(0, fit - 1) : all;
  const extra = all.length - rows.length;
  card(page, M, y, w, 108 + note + (rows.length + (extra ? 1 : 0)) * 38, "COLLECTIONS");
  insight(page, M, y, w, insights.collections);
  y += note;

  const columns = [
    ["MOVIES", M + w - 284],
    ["RUNTIME", M + w - 196],
    ["SIZE", M + w - 108],
    ["WATCHED", M + w - 26],
  ];
  const head = { size: 7.5, color: C.muted, spacing: 1.6 };
  page.text("NAME", M + 26, y + 76, head);
  columns.forEach(([label, x]) => page.text(label, x, y + 76, { ...head, align: "right" }));

  rows.forEach((item, index) => {
    const line = y + 92 + index * 38;
    page.rect(M + 26, line, w - 52, 0.6, C.border);
    page.text(item.title, M + 26, line + 25, { size: 11, maxWidth: w - 390 });
    const values = [
      item.movies.toLocaleString("en-GB"),
      formatHours(item.runtimeSeconds),
      formatSize(item.sizeBytes),
      `${percentOf(item.watched, item.movies)}%`,
    ];
    values.forEach((value, column) =>
      page.text(value, columns[column][1], line + 25, { size: 11, color: C.muted, align: "right" }),
    );
  });

  if (extra) {
    page.text(`and ${extra} more`, M + 26, y + 117 + rows.length * 38, { size: 10.5, color: C.muted, font: FONTS.italic });
  }
}

const leader = (items, label) => ({
  value: items.length ? items[0].count.toLocaleString("en-GB") : "",
  label,
});

const leadCount = (items) => leader(items, "MOVIES");

function themesPage(page, stats, insights) {
  pieCard(page, M, 232, CW, 398, "TOP GENRES", toSlices(stats.genres), {
    note: insights.genres, caption: leadCount(stats.genres),
  });
  pieCard(page, M, 644, CW, 398, "TOP TAGS", toSlices(stats.tags ?? []), {
    note: insights.tags, caption: leadCount(stats.tags ?? []),
  });
}

function catalogPage(page, stats, insights) {
  const w = CW;
  const half = (w - 14) / 2;
  card(page, M, 232, w, 340, "MOVIES BY DECADE");
  insight(page, M, 232, w, insights.decades);

  const decades = stats.decades.slice(-12);
  if (decades.length === 0) {
    page.text("Not enough data yet.", M + 26, 304, { size: 10.5, color: C.muted });
  } else {
    const max = Math.max(...decades.map((item) => item.count));
    const slot = (w - 52) / decades.length;
    const barW = Math.min(34, slot * 0.54);
    const base = 530;
    page.rect(M + 26, base, w - 52, 0.6, C.border);

    decades.forEach((item, index) => {
      const cx = M + 26 + slot * (index + 0.5);
      const height = Math.max(5, (item.count / max) * 152);
      const path = page.roundedPath(cx - barW / 2, base - height, barW, height, [4, 4, 0, 0]);
      page.gradient(path, 0, base - height, 0, base, C.goldLight, C.goldDark);
      page.text(item.count.toLocaleString("en-GB"), cx, base - height - 9, { size: 9.5, align: "center" });
      page.text(item.name, cx, base + 21, { size: 8.5, color: C.muted, align: "center" });
    });
  }

  const share = (items) => ({
    value: items.length
      ? `${percentOf(items[0].count, items.reduce((sum, item) => sum + item.count, 0))}%`
      : "",
    label: "",
  });
  pieCard(page, M, 586, half, 456, "RESOLUTION", toSlices(stats.resolutions, 3), {
    percent: true, note: insights.resolutions, caption: share(stats.resolutions),
  });
  pieCard(page, M + half + 14, 586, half, 456, "VIDEO CODEC", toSlices(stats.videoCodecs, 3), {
    percent: true, note: insights.videoCodecs, caption: share(stats.videoCodecs),
  });
}

function peoplePage(page, stats, insights) {
  pieCard(page, M, 232, CW, 344, "MOST FEATURED ACTORS", toSlices(stats.actors), {
    note: insights.actors,
    caption: leader(stats.actors, "MOVIES"),
  });

  const half = (CW - 14) / 2;
  pieCard(page, M, 590, half, 456, "TOP DIRECTORS", toSlices(stats.directors, 5), {
    note: insights.directors,
    caption: leader(stats.directors, "MOVIES"),
  });
  pieCard(page, M + half + 14, 590, half, 456, "TOP STUDIOS", toSlices(stats.studios, 5), {
    note: insights.studios,
    caption: leader(stats.studios, "MOVIES"),
  });
}

/** @param selectedTitles titles of the filtered collections, or null for all */
export async function downloadStatisticsPdf(stats, selectedTitles = null) {
  const scope = selectedTitles
    ? selectedTitles.join("  ·  ").toUpperCase()
    : "ALL COLLECTIONS";
  const doc = new Doc();
  const logo = await loadLogo(doc);
  const summary = summarise(stats);
  const insights = buildInsights(stats);
  const now = new Date();
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  coverPage(doc.page(), summary, insights, logo, date, scope);

  const sections = [
    ["WATCHING", "Watching &", "collections", "How much you have seen, and where it lives.",
      (page) => watchingPage(page, stats, summary, insights)],
    ["THEMES", "Genres", "& tags", "The stories you collect, and the threads that connect them.",
      (page) => themesPage(page, stats, insights)],
    ["CATALOGUE", "Eras", "& formats", "When your movies were made, and the quality of the files.",
      (page) => catalogPage(page, stats, insights)],
    ["PEOPLE", "The people", "behind it", "The names that appear most across your library.",
      (page) => peoplePage(page, stats, insights)],
  ];

  sections.forEach(([section, title, accent, subtitle, draw], index) => {
    const page = doc.page();
    chrome(page, logo, section, index + 2, sections.length + 1, title, accent, subtitle);
    draw(page);
  });

  const url = URL.createObjectURL(await doc.build());
  const link = document.createElement("a");
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  link.href = url;
  link.download = `CineBox-library-report-${stamp}.pdf`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
