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
import { getMovieArtwork } from "../../service/dashboardApi";
import {
  formatHours,
  formatSize,
  percentOf,
  rankingView,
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

  /** A poster clipped to rounded corners, with a hairline edge. */
  poster(name, x, y, w, h, radius) {
    this.ops.push(`q ${this.roundedPath(x, y, w, h, radius)} W n`);
    this.image(name, x, y, w, h);
    this.ops.push("Q");
    this.box(x, y, w, h, radius, null, C.hairline);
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

  addJpeg(bytes, width, height) {
    this.images.push({ width, height, jpeg: bytes });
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
      if (image.jpeg) {
        object(
          images[i].color,
          `<< ${size} /ColorSpace /DeviceRGB /Filter /DCTDecode /Length ${image.jpeg.length} >>\nstream\n`,
          image.jpeg,
          "\nendstream",
        );
        object(images[i].mask, "null");
        continue;
      }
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

/**
 * Crops artwork to a 2:3 poster and embeds it as a JPEG. `fade` melts the bottom
 * into the page. Returns null if the image cannot be decoded.
 */
async function embedPoster(doc, blob, width, fade) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return null;
  }

  const height = Math.round(width * 1.5);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, width, height);

  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const sw = width / scale;
  const sh = height / scale;
  ctx.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, width, height);
  bitmap.close();

  if (fade) {
    const shade = ctx.createLinearGradient(0, height * 0.58, 0, height);
    shade.addColorStop(0, "rgba(15, 15, 13, 0)");
    shade.addColorStop(1, "rgba(15, 15, 13, 0.82)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }

  const jpeg = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
  if (!jpeg) return null;
  return doc.addJpeg(new Uint8Array(await jpeg.arrayBuffer()), width, height);
}

/** Embeds the posters the report uses. Movies without artwork are skipped. */
async function loadArtwork(doc, stats) {
  const blobs = new Map();
  const get = (id) => {
    if (!blobs.has(id)) blobs.set(id, getMovieArtwork(id));
    return blobs.get(id);
  };
  const first = async (ids, width) => {
    const list = ids ?? [];
    for (let start = 0; start < list.length; start += 8) {
      const batch = await Promise.all(list.slice(start, start + 8).map(get));
      for (const blob of batch) {
        const name = blob && (await embedPoster(doc, blob, width, false));
        if (name) return name;
      }
    }
    return null;
  };

  const art = { cover: [], records: {}, collections: {} };
  const candidates = stats.artwork ?? [];
  for (let start = 0; start < candidates.length && art.cover.length < 5; start += 5) {
    const batch = await Promise.all(candidates.slice(start, start + 5).map(get));
    for (const blob of batch) {
      if (!blob || art.cover.length === 5) continue;
      const name = await embedPoster(doc, blob, 372, true);
      if (name) art.cover.push(name);
    }
  }

  for (const key of ["longest", "largest"]) {
    if (stats[key]?.id) art.records[key] = await first([stats[key].id], 312);
  }
  for (const collection of stats.collections) {
    art.collections[collection.id] = await first(collection.artwork, 90);
  }
  return art;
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
function pieCard(page, x, y, w, h, title, slices, { percent = false, caption, note, footer } = {}) {
  card(page, x, y, w, h, title);
  if (footer) {
    page.text(footer, x + w / 2, y + h - 14, { size: 8, color: C.muted, align: "center", maxWidth: w - 40 });
    h -= 18;
  }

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

function coverPage(page, summary, insights, logo, date, scope, posters) {
  page.box(26, 26, W - 52, H - 52, 0, null, C.hairline);
  page.box(34, 34, W - 68, H - 68, 0, null, "#29251c");
  for (const [x, y, dx, dy] of [[26, 26, 1, 1], [W - 26, 26, -1, 1], [26, H - 26, 1, -1], [W - 26, H - 26, -1, -1]]) {
    page.rect(Math.min(x, x + 30 * dx), y - 1, 30, 2, C.gold);
    page.rect(x - 1, Math.min(y, y + 30 * dy), 2, 30, C.gold);
  }

  // With posters the title block moves up and tightens to make room for them.
  const at = posters.length
    ? { logo: 96, logoW: 180, eyebrow: 214, size: 58, line1: 296, line2: 359, diamond: 397, date: 438, note: 474, scope: 522, stats: 796 }
    : { logo: 142, logoW: 218, eyebrow: 330, size: 72, line1: 445, line2: 524, diamond: 583, date: 638, note: 682, scope: 738, stats: 768 };

  if (logo) {
    page.image(logo.name, (W - at.logoW) / 2, at.logo, at.logoW, at.logoW / logo.ratio);
  }

  const mid = W / 2;
  page.rect(mid - 168, at.eyebrow - 4, 62, 0.7, C.hairline);
  page.rect(mid + 106, at.eyebrow - 4, 62, 0.7, C.hairline);
  page.text("LIBRARY REPORT", mid, at.eyebrow, { size: 10, color: C.gold, align: "center", spacing: 5 });
  page.text("Your library", mid, at.line1, { size: at.size, font: FONTS.serif, align: "center" });
  page.text("in numbers", mid, at.line2, { size: at.size, color: C.goldLight, font: FONTS.italic, align: "center" });

  const d = at.diamond;
  const diamond = `${mid} ${d - 5} m ${mid + 5} ${d} l ${mid} ${d + 5} l ${mid - 5} ${d} l h`;
  page.ops.push(`${rgb(C.gold)} rg ${diamond} f`);
  page.rect(mid - 74, d - 0.4, 58, 0.7, C.hairline);
  page.rect(mid + 16, d - 0.4, 58, 0.7, C.hairline);
  page.text(date, mid, at.date, { size: 16, color: C.muted, font: FONTS.italic, align: "center" });

  wrapText(insights.cover, 14, FONTS.serif, 440, 2).forEach((line, index) =>
    page.text(line, mid, at.note + index * 20, { size: 14, color: "#bdb7a8", font: FONTS.serif, align: "center" }),
  );

  page.text(scope, mid, at.scope, { size: 8, color: C.gold, align: "center", spacing: 2.2, maxWidth: 600 });

  const posterW = 124;
  const gap = 14;
  const rowW = posters.length * posterW + (posters.length - 1) * gap;
  posters.forEach((name, index) =>
    page.poster(name, mid - rowW / 2 + index * (posterW + gap), 550, posterW, posterW * 1.5, 7),
  );

  const x = 76;
  const y = at.stats;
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

function watchingPage(page, stats, summary, insights, art) {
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
      const poster = art.records[record.key];
      if (poster) {
        card(page, x, y, rw, 194);
        page.poster(poster, x + 19, y + 19, 104, 156, 6);
        const tx = x + 141;
        const tw = rw - 157;
        page.text(record.label, tx, y + 42, { size: 8.5, color: C.gold, spacing: 2, maxWidth: tw });
        wrapText(insights[record.key] ?? "", 11, FONTS.italic, tw, 4).forEach((line, row) =>
          page.text(line, tx, y + 66 + row * 14, { size: 11, color: "#bdb7a8", font: FONTS.italic }),
        );
        page.text(record.value, tx, y + 152, { size: 32, color: C.goldLight, font: FONTS.serif, maxWidth: tw });
        page.text(record.title, tx, y + 172, { size: 10, color: C.muted, maxWidth: tw });
        return;
      }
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
  const indent = all.some((item) => art.collections[item.id]) ? 33 : 0;
  const head = { size: 7.5, color: C.muted, spacing: 1.6 };
  page.text("NAME", M + 26, y + 76, head);
  columns.forEach(([label, x]) => page.text(label, x, y + 76, { ...head, align: "right" }));

  rows.forEach((item, index) => {
    const line = y + 92 + index * 38;
    page.rect(M + 26, line, w - 52, 0.6, C.border);
    if (indent) {
      const poster = art.collections[item.id];
      if (poster) page.poster(poster, M + 26, line + 4.5, 20, 30, 3);
      else page.box(M + 26, line + 4.5, 20, 30, 3, "#1f1e1b", C.border);
    }
    page.text(item.title, M + 26 + indent, line + 25, { size: 11, maxWidth: w - 390 - indent });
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

/** A card for a ranking of names: a pie when names stand out, otherwise a few of the names. */
function rankingCard(page, x, y, w, h, title, items, max, beyond, note) {
  const view = rankingView(items, max, beyond);

  if (view.names) {
    card(page, x, y, w, h, title);
    const top = y + 62 + insight(page, x, y, w, note);
    view.names.forEach((name, index) =>
      page.text(name, x + 39, top + 12 + index * 25, { size: 10.5, color: C.muted, maxWidth: w - 65 }),
    );
    return;
  }

  pieCard(page, x, y, w, h, title, view.slices, {
    note, caption: leadCount(items), footer: view.note,
  });
}

function themesPage(page, stats, insights) {
  rankingCard(page, M, 232, CW, 398, "TOP GENRES", stats.genres, 6, stats.others?.genres, insights.genres);
  rankingCard(page, M, 644, CW, 398, "TOP TAGS", stats.tags ?? [], 6, stats.others?.tags, insights.tags);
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
  rankingCard(page, M, 232, CW, 344, "MOST FEATURED ACTORS", stats.actors, 6, stats.others?.actors, insights.actors);

  const half = (CW - 14) / 2;
  rankingCard(page, M, 590, half, 456, "TOP DIRECTORS", stats.directors, 5, stats.others?.directors, insights.directors);
  rankingCard(page, M + half + 14, 590, half, 456, "TOP STUDIOS", stats.studios, 5, stats.others?.studios, insights.studios);
}

function photosPage(page, photos) {
  const x = M;
  const w = CW;
  const count = (value) => value.toLocaleString("en-GB");

  // Headline numbers
  const headline = [
    ["PHOTOS", count(photos.photos)],
    ["ALBUMS", count(photos.albums)],
    ["COLLECTIONS", count(photos.collections)],
    ["ON DISK", formatSize(photos.sizeBytes)],
  ];
  page.box(x, 232, w, 130, 12, C.card, C.border);
  const cell = w / headline.length;
  headline.forEach(([label, value], index) => {
    const cx = x + cell * (index + 0.5);
    if (index > 0) page.rect(x + cell * index, 262, 0.6, 70, C.border);
    page.text(value, cx, 307, { size: 28, font: FONTS.serif, align: "center", maxWidth: cell - 18 });
    page.text(label, cx, 332, { size: 7.5, color: C.muted, align: "center", spacing: 1.7, maxWidth: cell - 14 });
  });

  // Collections
  const rows = photos.perCollection.slice(0, 8);
  const tableH = 78 + rows.length * 28;
  card(page, x, 378, w, tableH, "PHOTO COLLECTIONS");
  const cols = [x + 26, x + w * 0.58, x + w * 0.74, x + w - 26];
  page.text("COLLECTION", cols[0], 440, { size: 7.5, color: C.muted, spacing: 1.7 });
  page.text("ALBUMS", cols[1], 440, { size: 7.5, color: C.muted, spacing: 1.7, align: "right" });
  page.text("PHOTOS", cols[2], 440, { size: 7.5, color: C.muted, spacing: 1.7, align: "right" });
  page.text("SIZE", cols[3], 440, { size: 7.5, color: C.muted, spacing: 1.7, align: "right" });
  rows.forEach((row, index) => {
    const y = 468 + index * 28;
    page.rect(x + 26, y - 18, w - 52, 0.5, C.border);
    page.text(row.name, cols[0], y, { size: 10.5, maxWidth: w * 0.5 });
    page.text(count(row.albums), cols[1], y, { size: 10.5, color: C.muted, align: "right" });
    page.text(count(row.photos), cols[2], y, { size: 10.5, color: C.muted, align: "right" });
    page.text(formatSize(row.sizeBytes), cols[3], y, { size: 10.5, color: C.muted, align: "right" });
  });
  if (photos.perCollection.length > rows.length) {
    page.text(`and ${photos.perCollection.length - rows.length} more`, cols[0], 468 + rows.length * 28, {
      size: 9, color: C.muted, font: FONTS.italic,
    });
  }

  // Biggest albums
  const biggest = (photos.biggestAlbums ?? []).slice(0, 5);
  if (biggest.length) {
    const top = 378 + tableH + 14;
    const most = Math.max(1, ...biggest.map((album) => album.photos));
    card(page, x, top, w, 70 + biggest.length * 34, "BIGGEST ALBUMS");
    biggest.forEach((album, index) => {
      const y = top + 74 + index * 34;
      page.text(album.name, x + 26, y, { size: 10.5, maxWidth: w * 0.36 });
      page.text(album.collectionName, x + 26 + w * 0.38, y, { size: 9, color: C.muted, maxWidth: w * 0.2 });
      page.rect(x + w * 0.64, y - 4, w * 0.2, 2.4, C.border);
      page.rect(x + w * 0.64, y - 4, Math.max(3, (album.photos / most) * w * 0.2), 2.4, C.gold);
      page.text(count(album.photos), x + w - 26, y, { size: 10.5, color: C.goldLight, align: "right" });
    });
  }
}

/**
 * @param selectedTitles titles of the filtered collections, or null for all
 * @param withArtwork whether to include movie posters
 */
export async function downloadStatisticsPdf(stats, selectedTitles = null, withArtwork = true, photos = null) {
  const scope = selectedTitles
    ? selectedTitles.join("  ·  ").toUpperCase()
    : "ALL COLLECTIONS";
  const doc = new Doc();
  const logo = await loadLogo(doc);
  const art = withArtwork
    ? await loadArtwork(doc, stats)
    : { cover: [], records: {}, collections: {} };
  const summary = summarise(stats);
  const insights = buildInsights(stats, Boolean(selectedTitles));
  const now = new Date();
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  coverPage(doc.page(), summary, insights, logo, date, scope, art.cover);

  const sections = [
    ["WATCHING", "Watching &", "collections", "How much you have seen, and where it lives.",
      (page) => watchingPage(page, stats, summary, insights, art)],
    ["THEMES", "Genres", "& tags", "The stories you collect, and the threads that connect them.",
      (page) => themesPage(page, stats, insights)],
    ["CATALOGUE", "Eras", "& formats", "When your movies were made, and the quality of the files.",
      (page) => catalogPage(page, stats, insights)],
    ["PEOPLE", "The people", "behind it", `The names that appear most across ${selectedTitles ? "this selection" : "your library"}.`,
      (page) => peoplePage(page, stats, insights)],
  ];

  if (photos && photos.photos > 0) {
    sections.push([
      "PHOTOS", "Your", "photos", "Counted separately from your movies, across every photo collection.",
      (page) => photosPage(page, photos),
    ]);
  }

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
