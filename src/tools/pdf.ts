/**
 * A one-page PDF that holds one picture (PLAN-008 slice 4).
 *
 * "Save as PDF" is the tool page's own exit: the page keeps nothing, so the
 * file is what the reader takes away. A PDF of one image is a small format —
 * five objects, a cross-reference table, and a trailer — so this app writes
 * it by hand instead of carrying a PDF library for it.
 *
 * The samples go in through `/FlateDecode`, which is zlib. `CompressionStream`
 * writes exactly that, so the browser supplies the compressor too.
 *
 * The module is DOM-free on purpose: it takes pixels and returns bytes. The
 * caller reads the pixels off its canvas and downloads the file.
 */

/** The widest page this writer makes, in points: 7.5 inches. */
const MAX_PAGE_WIDTH = 540;

const ascii = new TextEncoder();

/** zlib-compress, which is what `/FlateDecode` reads. */
async function deflate(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new CompressionStream("deflate");
  const writer = stream.writable.getWriter();
  void writer.write(bytes);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/**
 * Drop the alpha channel, on white.
 *
 * PDF image data has no alpha channel of its own, and a canvas hands over
 * four bytes per pixel. A clear pixel lands on the white of the page, which
 * is what the reader saw behind the canvas.
 */
function opaqueRgb(
  rgba: Uint8Array | Uint8ClampedArray,
): Uint8Array<ArrayBuffer> {
  const rgb = new Uint8Array((rgba.length / 4) * 3);
  for (let pixel = 0; pixel < rgba.length / 4; pixel += 1) {
    const alpha = rgba[pixel * 4 + 3]! / 255;
    for (let channel = 0; channel < 3; channel += 1) {
      const value = rgba[pixel * 4 + channel]!;
      rgb[pixel * 3 + channel] = Math.round(value * alpha + 255 * (1 - alpha));
    }
  }
  return rgb;
}

/** Trim a measurement to two decimals, and drop a trailing ".00". */
function pt(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/**
 * Write a one-page PDF holding one picture.
 *
 * @param rgba Four bytes per pixel, row by row from the top — what
 *   `CanvasRenderingContext2D.getImageData` returns.
 * @param width The picture's width in pixels.
 * @param height Its height in pixels.
 * @returns The bytes of the file.
 * @throws If the byte count is not four per pixel.
 */
export async function imagePdf(
  rgba: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Uint8Array<ArrayBuffer>> {
  if (width < 1 || height < 1) {
    throw new Error("A picture needs at least one pixel.");
  }
  if (rgba.length !== width * height * 4) {
    throw new Error(
      `Expected ${width * height * 4} bytes for ${width} × ${height} pixels, got ${rgba.length}.`,
    );
  }

  const samples = await deflate(opaqueRgb(rgba));
  // The page is the picture: same shape, scaled down when the pixels are
  // wider than the page this writer allows.
  const scale = Math.min(1, MAX_PAGE_WIDTH / width);
  const pageWidth = width * scale;
  const pageHeight = height * scale;

  // The image is drawn once, filling the page. `cm` sets its box; PDF space
  // starts at the bottom left, and `Do` paints the image the right way up.
  const content = ascii.encode(
    `q\n${pt(pageWidth)} 0 0 ${pt(pageHeight)} 0 0 cm\n/Im0 Do\nQ\n`,
  );

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const put = (bytes: Uint8Array | string): void => {
    const raw = typeof bytes === "string" ? ascii.encode(bytes) : bytes;
    chunks.push(raw);
    length += raw.length;
  };
  /** Start an object, and record where it begins for the xref table. */
  const startObject = (id: number): void => {
    offsets[id] = length;
    put(`${id} 0 obj\n`);
  };

  put("%PDF-1.4\n");
  // A comment of high bytes marks the file as binary for tools that copy it.
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  startObject(1);
  put("<< /Type /Catalog\n/Pages 2 0 R >>\nendobj\n");

  startObject(2);
  put("<< /Type /Pages\n/Kids [3 0 R]\n/Count 1 >>\nendobj\n");

  startObject(3);
  put(
    "<< /Type /Page\n" +
      "/Parent 2 0 R\n" +
      `/MediaBox [0 0 ${pt(pageWidth)} ${pt(pageHeight)}]\n` +
      "/Resources << /XObject << /Im0 5 0 R >> >>\n" +
      "/Contents 4 0 R >>\nendobj\n",
  );

  startObject(4);
  put(`<< /Length ${content.length} >>\nstream\n`);
  put(content);
  put("endstream\nendobj\n");

  startObject(5);
  put(
    "<< /Type /XObject\n" +
      "/Subtype /Image\n" +
      `/Width ${width}\n` +
      `/Height ${height}\n` +
      "/ColorSpace /DeviceRGB\n" +
      "/BitsPerComponent 8\n" +
      "/Filter /FlateDecode\n" +
      `/Length ${samples.length} >>\nstream\n`,
  );
  put(samples);
  put("\nendstream\nendobj\n");

  // The cross-reference table: where every object starts, in 20-byte rows.
  const xref = length;
  put("xref\n0 6\n0000000000 65535 f \n");
  for (let id = 1; id <= 5; id += 1) {
    put(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  put(`trailer\n<< /Size 6\n/Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const file = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    file.set(chunk, at);
    at += chunk.length;
  }
  return file;
}

/** The download name for a tool's picture: "t-test-power.pdf". */
export function pdfFileName(label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "plot"}.pdf`;
}
