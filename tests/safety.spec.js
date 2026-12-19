const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("fs");
const { markAsUntransferable } = require("node:worker_threads");
const path = require("path");
const {
  bufferSize,
  compressSync,
  compress,
  decompressSync,
  decompress,
  FORMAT_BGR,
  FORMAT_GRAY,
  SAMP_GRAY,
} = require("..");

const sampleJpeg1 = readFileSync(path.join(__dirname, "github_logo.jpg"));
// libjpeg-turbo limits buffer sizes to an unsigned long, which is 32bit on Windows even in 64bit builds
const allowsOver4GiB = process.arch.endsWith("64") && process.platform !== "win32";

function randomData(length) {
  const res = Buffer.alloc(length);
  for (let i = 0; i < length; i++) res[i] = Math.floor(Math.random() * 256);
  return res;
}

// A small JPEG whose header claims to be 65500x65500 (~4.3 gigapixels)
function makeDecompressionBomb() {
  const jpg = Buffer.from(sampleJpeg1);
  let patched = 0;
  for (let i = 0; i < jpg.length - 9; i++) {
    // SOF0-SOF15 markers (excluding DHT, JPG and DAC which share the range), with the size of the main image
    const isSof = jpg[i] === 0xff && (jpg[i + 1] & 0xf0) === 0xc0 && ![0xc4, 0xc8, 0xcc].includes(jpg[i + 1]);
    if (isSof && jpg.readUInt16BE(i + 5) === 560 && jpg.readUInt16BE(i + 7) === 560) {
      jpg.writeUInt16BE(65500, i + 5);
      jpg.writeUInt16BE(65500, i + 7);
      patched++;
    }
  }
  assert.equal(patched, 1);
  return jpg;
}

describe("compress stride", () => {
  const options = { width: 10, height: 10, format: FORMAT_BGR };

  test("stride smaller than width is rejected", async () => {
    // Previously these read past the end of the source buffer (stride 0 segfaulted)
    for (const stride of [0, 1, 9, -1, NaN, "10"]) {
      assert.throws(() => compressSync(Buffer.alloc(1000), { ...options, stride }), /Invalid stride/);
      await assert.rejects(compress(Buffer.alloc(1000), { ...options, stride }), /Invalid stride/);
    }
  });

  test("source length accounts for the last row not being padded", () => {
    const stride = 15;
    const minLength = (9 * stride + 10) * 3;
    const src = randomData(minLength);
    const viaStride = compressSync(src, { ...options, stride, quality: 100 });

    assert.throws(() => compressSync(src.subarray(0, minLength - 1), { ...options, stride }), /Source data is not long enough/);

    // Check that it read the right pixels, by comparing against the same pixels repacked without any padding
    const packed = Buffer.alloc(10 * 10 * 3);
    for (let y = 0; y < 10; y++) src.copy(packed, y * 30, y * stride * 3, y * stride * 3 + 30);
    assert.deepStrictEqual(viaStride, compressSync(packed, { ...options, quality: 100 }));
  });
});

describe("large images", () => {
  test("bufferSize is not truncated to 32bit", () => {
    // Previously this reported 567424, and compressing an image this size overflowed the output buffer
    const opts = { width: 46341, height: 46341, subsampling: SAMP_GRAY };
    if (allowsOver4GiB) {
      assert.ok(bufferSize(opts) > 2 ** 32);
    } else {
      assert.throws(() => bufferSize(opts), /Image too large/);
    }
  });
});

describe("libjpeg-turbo error messages", () => {
  test("compress", async () => {
    const options = { width: 20, height: 10, format: FORMAT_GRAY };
    assert.throws(() => compressSync(Buffer.alloc(800), options), /Unsupported color conversion request/);
    await assert.rejects(compress(Buffer.alloc(800), options), /Unsupported color conversion request/);
  });

  test("decompress (warnings are errors)", async () => {
    const truncated = sampleJpeg1.subarray(0, sampleJpeg1.length - 200);
    assert.throws(() => decompressSync(truncated, { format: FORMAT_BGR }), /Premature end of JPEG file/);
    await assert.rejects(decompress(truncated, { format: FORMAT_BGR }), /Premature end of JPEG file/);
  });
});

describe("decompress maxPixels", () => {
  test("rejects decompression bombs by default", async () => {
    const bomb = makeDecompressionBomb();
    const start = Date.now();
    assert.throws(() => decompressSync(bomb, { format: FORMAT_BGR }), /65500x65500 exceed maxPixels/);
    await assert.rejects(decompress(bomb, { format: FORMAT_BGR }), /65500x65500 exceed maxPixels/);
    // Previously this allocated 16GiB and took ~35s before failing
    assert.ok(Date.now() - start < 1000);
  });

  test("can be configured", async () => {
    const pixels = 560 * 560;
    decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels: pixels });
    await decompress(sampleJpeg1, { format: FORMAT_BGR, maxPixels: pixels });
    assert.throws(() => decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels: pixels - 1 }), /560x560 exceed maxPixels/);
    await assert.rejects(decompress(sampleJpeg1, { format: FORMAT_BGR, maxPixels: pixels - 1 }), /560x560 exceed maxPixels/);

    // 0 disables the limit
    decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels: 0 });
  });

  test("applies to both the JPEG and the scaled output", async () => {
    // Scaling down doesn't avoid the limit, as the whole JPEG still has to be decoded
    const bomb = makeDecompressionBomb();
    const scale = { num: 1, denom: 8 };
    assert.throws(() => decompressSync(bomb, { format: FORMAT_BGR, scale }), /65500x65500 \(scaled to 8188x8188\) exceed maxPixels/);
    await assert.rejects(decompress(bomb, { format: FORMAT_BGR, scale }), /65500x65500 \(scaled to 8188x8188\) exceed maxPixels/);

    // Scaling up can exceed the limit, even when the JPEG itself doesn't
    const maxPixels = 560 * 560;
    assert.throws(() => decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels, scale: { num: 2, denom: 1 } }), /560x560 \(scaled to 1120x1120\) exceed maxPixels/);
    decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels, scale: { num: 1, denom: 2 } });
  });

  test("validates the option", () => {
    for (const maxPixels of [-1, NaN, "1000", null]) {
      assert.throws(() => decompressSync(sampleJpeg1, { format: FORMAT_BGR, maxPixels }), /Invalid maxPixels/);
    }
  });
});

describe("buffers used by async operations", () => {
  const compressOptions = { width: 64, height: 64, format: FORMAT_BGR };
  // Before node 24, markAsUntransferable() doesn't stop ArrayBuffer.prototype.transfer(), so the lock can't be checked
  const lockBlocksTransfer = (() => {
    const ab = new ArrayBuffer(1);
    markAsUntransferable(ab);
    try {
      ab.transfer();
      return false;
    } catch {
      return true;
    }
  })();
  const assertLocked = (buffer) => {
    if (lockBlocksTransfer) assert.throws(() => buffer.buffer.transfer(), /not detachable/);
  };

  // A Buffer with its own ArrayBuffer, rather than a slice of node's (already untransferable) pool
  function detachableBuffer(length) {
    return Buffer.from(new ArrayBuffer(length));
  }

  test("compress: buffers can't be detached while in use", async () => {
    const src = detachableBuffer(64 * 64 * 3);
    randomData(src.length).copy(src);
    const dst = detachableBuffer(bufferSize(compressOptions));
    const promise = compress(src, dst, compressOptions);
    assertLocked(src);
    assertLocked(dst);

    const res = await promise;
    assert.deepStrictEqual(res, compressSync(src, compressOptions));
    assert.equal(res.buffer, dst.buffer, "result should be written directly into dst");
  });

  test("decompress: buffers can't be detached while in use", async () => {
    const src = detachableBuffer(sampleJpeg1.length);
    sampleJpeg1.copy(src);
    const dst = detachableBuffer(560 * 560 * 3);
    const promise = decompress(src, dst, { format: FORMAT_BGR });
    assertLocked(src);
    assertLocked(dst);

    const res = await promise;
    assert.deepStrictEqual(res.data, decompressSync(sampleJpeg1, { format: FORMAT_BGR }).data);
    assert.equal(res.data.buffer, dst.buffer, "result should be written directly into dst");
  });

  test("sync functions don't lock buffers", () => {
    const src = detachableBuffer(sampleJpeg1.length);
    sampleJpeg1.copy(src);
    decompressSync(src, { format: FORMAT_BGR });
    src.buffer.transfer();
  });

  test("resizable ArrayBuffers are rejected", async () => {
    const resizable = () => Buffer.from(new ArrayBuffer(64 * 64 * 3, { maxByteLength: 64 * 64 * 4 }));
    const msg = /resizable ArrayBuffer are not supported/;
    await assert.rejects(compress(resizable(), compressOptions), msg);
    await assert.rejects(compress(Buffer.alloc(64 * 64 * 3), resizable(), compressOptions), msg);
    await assert.rejects(decompress(resizable(), { format: FORMAT_BGR }), msg);
    await assert.rejects(decompress(sampleJpeg1, resizable(), { format: FORMAT_BGR }), msg);
  });

  test("SharedArrayBuffers are accepted", async () => {
    const src = Buffer.from(new SharedArrayBuffer(sampleJpeg1.length));
    sampleJpeg1.copy(src);
    const res = await decompress(src, { format: FORMAT_BGR });
    assert.deepStrictEqual(res.data, decompressSync(sampleJpeg1, { format: FORMAT_BGR }).data);
  });
});
