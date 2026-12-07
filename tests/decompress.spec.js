const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { compressSync, decompressSync, decompress, SAMP_444, FORMAT_BGR, FORMAT_BGRA, FORMAT_GRAY } = require("..");
const { readFileSync } = require("fs");
const path = require("path");


const sampleJpeg1 = readFileSync(path.join(__dirname, "github_logo.jpg"));
const sampleJpeg1Pixels = 560 * 560;

describe("decompress", () => {
  test("check decompressSync parameters", () => {
    const okOptions = {
      format: FORMAT_BGR
    };
    decompressSync(sampleJpeg1, okOptions);
    decompressSync(sampleJpeg1, Buffer.alloc(sampleJpeg1Pixels * 3), okOptions);

    assert.throws(() => decompressSync(), /Invalid source buffer/);
    assert.throws(() => decompressSync(null, okOptions), /Invalid source buffer/);
    assert.throws(() => decompressSync(undefined, okOptions), /Invalid source buffer/);
    assert.throws(() => decompressSync({}, okOptions), /Invalid source buffer/);
  });

  test("check decompressSync options", () => {
    const okOptions = {
      format: FORMAT_BGR
    };
    assert.throws(() =>
      decompressSync(sampleJpeg1, {})
    , /Invalid format/);
    decompressSync(sampleJpeg1, okOptions);

    // Format
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: -1
      })
    , /Invalid output format/);
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: 50
      })
    , /Invalid output format/);
  });

  test("check decompressSync dest buffer length", () => {
    const options = {
      format: FORMAT_BGRA
    };
    decompressSync(sampleJpeg1, Buffer.alloc(10000000), options);
    decompressSync(sampleJpeg1, Buffer.alloc(sampleJpeg1Pixels * 4), options);
    decompressSync(sampleJpeg1, Buffer.alloc(sampleJpeg1Pixels * 3), { format: FORMAT_BGR });

    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(0), options), /Invalid destination buffer/);
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(10), options), /Insufficient output buffer/);
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(1000), options), /Insufficient output buffer/);
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(sampleJpeg1Pixels * 3), options), /Insufficient output buffer/);
  });

  test("check libjpeg errors throw", async () => {
    const source = Buffer.alloc(800);
    const options = {
      format: FORMAT_GRAY
    };
    const hasRealMessage = (e) => e instanceof TypeError && e.message !== "No error";
    assert.throws(() => decompressSync(source, options), hasRealMessage);
    await assert.rejects(decompress(source, options), hasRealMessage);
  });

  test("check decompress rejects rather than throwing", async () => {
    await assert.rejects(decompress(), /Invalid source buffer/);
    await assert.rejects(decompress(null, { format: FORMAT_BGR }), /Invalid source buffer/);
    await assert.rejects(decompress(sampleJpeg1, { format: -1 }), /Invalid output format/);
    await assert.rejects(decompress(sampleJpeg1, Buffer.alloc(10), { format: FORMAT_BGR }), /Insufficient output buffer/);
  });

  test("check result length", async () => {
    const target = sampleJpeg1Pixels * 3;
    const dest = Buffer.alloc(target);
    const options = {
      width: 20,
      height: 10,
      format: FORMAT_BGR
    };
    const res1 = decompressSync(sampleJpeg1, dest, options);
    assert.deepStrictEqual(res1.data.length, target);
    assert.deepStrictEqual(res1.width, 560);
    assert.deepStrictEqual(res1.height, 560);
    assert.deepStrictEqual(res1.format, options.format);
    assert.deepStrictEqual(res1.size, target);

    const res2 = await decompress(sampleJpeg1, dest, options);
    assert.deepStrictEqual(res2.data.length, target);
    assert.deepStrictEqual({...res2, data: null}, {...res1, data: null});
    assert.deepStrictEqual(res2.data.toString('base64'), res1.data.toString('base64'));

    const res3 = decompressSync(sampleJpeg1, options);
    assert.deepStrictEqual(res3.data.length, target);

    const res4 = await decompress(sampleJpeg1, options);
    assert.deepStrictEqual(res4.data.length, target);

    // Overfeed the dest buffer
    const res5 = decompressSync(sampleJpeg1, Buffer.alloc(target * 2), options);
    assert.deepStrictEqual(res5.size, target);
    assert.deepStrictEqual(res5.data.length, target);
  });

  test("check decompressSync options: scale", () => {
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: FORMAT_BGR,
        scale: { num: 1, denom: 3 }
      })
    , /Invalid scale/);
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: FORMAT_BGR,
        scale: { num: 0, denom: 0 }
      })
    , /Invalid scale/);
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: FORMAT_BGR,
        scale: { num: 1.5, denom: 2 }
      })
    , /Invalid scale/);
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: FORMAT_BGR,
        scale: null
      })
    , /Invalid scale/);
    assert.throws(() =>
      decompressSync(sampleJpeg1, {
        format: FORMAT_BGR,
        scale: {}
      })
    , /Invalid scale/);
  });

  test("check result: scale", async () => {
    const options = {
      format: FORMAT_BGR,
      scale: { num: 1, denom: 4 }
    };
    const target = 140 * 140 * 3;

    const res1 = decompressSync(sampleJpeg1, options);
    assert.deepStrictEqual(res1.width, 140);
    assert.deepStrictEqual(res1.height, 140);
    assert.deepStrictEqual(res1.data.length, target);

    const res2 = await decompress(sampleJpeg1, options);
    assert.deepStrictEqual({...res2, data: null}, {...res1, data: null});
    assert.deepStrictEqual(res2.data.toString('base64'), res1.data.toString('base64'));

    const res3 = decompressSync(sampleJpeg1, {
      format: FORMAT_BGR,
      scale: { num: 2, denom: 8 }
    });
    assert.deepStrictEqual(res3.data.toString('base64'), res1.data.toString('base64'));

    const res4 = decompressSync(sampleJpeg1, Buffer.alloc(target), options);
    assert.deepStrictEqual(res4.data.length, target);
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(target - 1), options), /Insufficient output buffer/);

    const odd = compressSync(Buffer.alloc(101 * 75 * 3), {
      width: 101,
      height: 75,
      format: FORMAT_BGR
    });
    const res5 = decompressSync(odd, {
      format: FORMAT_BGR,
      scale: { num: 3, denom: 8 }
    });
    assert.deepStrictEqual(res5.width, 38);
    assert.deepStrictEqual(res5.height, 29);
    assert.deepStrictEqual(res5.data.length, 38 * 29 * 3);
  });

  test("check result: scale up", async () => {
    const options = {
      format: FORMAT_BGR,
      scale: { num: 2, denom: 1 }
    };
    const target = 1120 * 1120 * 3;

    const res1 = decompressSync(sampleJpeg1, options);
    assert.deepStrictEqual(res1.width, 1120);
    assert.deepStrictEqual(res1.height, 1120);
    assert.deepStrictEqual(res1.size, target);
    assert.deepStrictEqual(res1.data.length, target);

    const res2 = await decompress(sampleJpeg1, options);
    assert.deepStrictEqual({...res2, data: null}, {...res1, data: null});
    assert.deepStrictEqual(res2.data.toString('base64'), res1.data.toString('base64'));

    const res3 = decompressSync(sampleJpeg1, Buffer.alloc(target), options);
    assert.deepStrictEqual(res3.data.length, target);

    // A buffer sized for the unscaled image is too small
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(sampleJpeg1Pixels * 3), options), /Insufficient output buffer/);
    assert.throws(() => decompressSync(sampleJpeg1, Buffer.alloc(target - 1), options), /Insufficient output buffer/);
  });
});
