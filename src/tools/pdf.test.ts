// The PDF writer (PLAN-008 task 4.4). The tests read the bytes the way a
// reader does: the header, the trailer, the one image object, and the
// compressed samples inside it.
import { describe, expect, test } from "bun:test";
import { imagePdf, pdfFileName } from "./pdf";

const ASCII = new TextDecoder("latin1");

/** The bytes of the one image stream, as the file stores them. */
function imageStream(pdf: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  const text = ASCII.decode(pdf);
  const dict = text.indexOf("/Subtype /Image");
  expect(dict).toBeGreaterThan(0);
  const length = /\/Length (\d+)/.exec(text.slice(dict))?.[1];
  expect(length).toBeDefined();
  const start = text.indexOf("stream\n", dict) + "stream\n".length;
  return pdf.slice(start, start + Number(length));
}

async function inflate(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array> {
  const stream = new DecompressionStream("deflate");
  const writer = stream.writable.getWriter();
  void writer.write(bytes);
  void writer.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/** A 2 × 2 picture: red, green, blue, and a half-clear black. */
const RGBA = new Uint8Array([
  255, 0, 0, 255,
  0, 255, 0, 255,
  0, 0, 255, 255,
  0, 0, 0, 0,
]);

/** An opaque black picture of the given size. */
function blank(width: number, height: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let at = 3; at < rgba.length; at += 4) rgba[at] = 255;
  return rgba;
}

describe("imagePdf", () => {
  test("writes a file a reader accepts", async () => {
    const pdf = await imagePdf(RGBA, 2, 2);
    const text = ASCII.decode(pdf);
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text).toContain("/Type /Catalog");
    expect(text).toContain("/Type /Page\n");
    expect(text).toContain("startxref");
  });

  test("carries one image object at the size of the pixels", async () => {
    const pdf = await imagePdf(RGBA, 2, 2);
    const text = ASCII.decode(pdf);
    expect(text.match(/\/Subtype \/Image/g)).toHaveLength(1);
    expect(text).toContain("/Width 2");
    expect(text).toContain("/Height 2");
    expect(text).toContain("/ColorSpace /DeviceRGB");
    expect(text).toContain("/BitsPerComponent 8");
    expect(text).toContain("/Filter /FlateDecode");
  });

  test("the stream inflates back to the samples", async () => {
    const pdf = await imagePdf(RGBA, 2, 2);
    const samples = await inflate(imageStream(pdf));
    // Three bytes per pixel: PDF has no alpha here, so a clear pixel lands
    // on the white of the page.
    expect(Array.from(samples)).toEqual([
      255, 0, 0,
      0, 255, 0,
      0, 0, 255,
      255, 255, 255,
    ]);
  });

  test("the page holds the image at the aspect of the pixels", async () => {
    const pdf = await imagePdf(blank(400, 200), 400, 200);
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(ASCII.decode(pdf));
    expect(box).not.toBeNull();
    const width = Number(box![1]);
    const height = Number(box![2]);
    expect(width / height).toBeCloseTo(2, 5);
  });

  test("a wide picture is scaled down to fit the page", async () => {
    const pdf = await imagePdf(blank(2000, 1000), 2000, 1000);
    const box = /\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/.exec(ASCII.decode(pdf));
    expect(Number(box![1])).toBeLessThanOrEqual(540);
  });

  test("rejects a byte count that is not four per pixel", async () => {
    await expect(imagePdf(RGBA, 3, 3)).rejects.toThrow(/pixel/i);
  });
});

describe("pdfFileName", () => {
  test("slugs the tool label", () => {
    expect(pdfFileName("t-Test Power")).toBe("t-test-power.pdf");
  });

  test("falls back when the label has no letters", () => {
    expect(pdfFileName("···")).toBe("plot.pdf");
  });
});
