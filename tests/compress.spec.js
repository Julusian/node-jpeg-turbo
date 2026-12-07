const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { compressSync, compress, bufferSize, SAMP_444, FORMAT_BGR, FORMAT_BGRA, FORMAT_GRAY } = require("..");


describe("compress", () => {
  test("check compressSync parameters", () => {
    const okOptions = {
      width: 10,
      height: 10,
      format: FORMAT_BGR
    };
    // Check the options are ok
    const tmpBuffer = Buffer.alloc(300);
    compressSync(tmpBuffer, okOptions);
    compressSync(tmpBuffer, Buffer.alloc(90000), okOptions);

    assert.throws(() => compressSync(), /Invalid source buffer/);
    assert.throws(() => compressSync(null, okOptions), /Invalid source buffer/);
    assert.throws(() => compressSync(undefined, okOptions), /Invalid source buffer/);
    assert.throws(() => compressSync({}, okOptions), /Invalid source buffer/);

    assert.throws(() => compressSync(tmpBuffer, undefined), /Invalid options/);
    assert.throws(() => compressSync(tmpBuffer, null), /Invalid options/);
    assert.throws(() => compressSync(tmpBuffer, {}), /Invalid width/);

    assert.throws(() => compressSync(tmpBuffer, undefined, okOptions), /Invalid options/);
    assert.throws(() => compressSync(tmpBuffer, null, okOptions), /Invalid options/);
    assert.throws(() => compressSync(tmpBuffer, {}, okOptions), /Invalid width/);
  });

  test("check compressSync options", () => {
    const okOptions = {
      width: 10,
      height: 10,
      format: FORMAT_BGR
    };
    // Check the options are ok
    const tmpBuffer = Buffer.alloc(300);
    compressSync(tmpBuffer, okOptions);

    // Width & Height
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: -1,
        height: 10,
        format: FORMAT_BGR
      })
    , /Source data is not long enough/);
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: -1,
        format: FORMAT_BGR
      })
    , /Source data is not long enough/);

    // Format
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: -1
      })
    , /Invalid input format/);
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: 50
      })
    , /Invalid input format/);

    // Quality
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: FORMAT_BGR,
        quality: 101
      })
    , /Invalid quality/);
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: FORMAT_BGR,
        quality: -1
      })
    , /Invalid quality/);
    compressSync(tmpBuffer, {
      width: 10,
      height: 10,
      format: FORMAT_BGR,
      quality: 98
    });

    // Subsampling
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: FORMAT_BGR,
        subsampling: -1
      })
    , /Invalid subsampling/);
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: FORMAT_BGR,
        subsampling: 10
      })
    , /Invalid subsampling/);
    compressSync(tmpBuffer, {
      width: 10,
      height: 10,
      format: FORMAT_BGR,
      subsampling: SAMP_444
    });

    // Stride
    assert.throws(() =>
      compressSync(tmpBuffer, {
        width: 10,
        height: 10,
        format: FORMAT_BGR,
        stride: -1
      })
    , /Source data is not long enough/)
    compressSync(Buffer.alloc(100 * 10 * 3), {
      width: 10,
      height: 10,
      format: FORMAT_BGR,
      stride: 100
    });
  });

  test("check compressSync source buffer length", () => {
    let testSize = (options, target) => {
      compressSync(Buffer.alloc(target), options);
      compressSync(Buffer.alloc(target * 2), options);
      assert.throws(() => compressSync(Buffer.alloc(target - 1), options), /Source data is not long enough/);
    };

    testSize(
      {
        width: 10,
        height: 10,
        format: FORMAT_BGR
      },
      300
    );

    testSize(
      {
        width: 10,
        height: 10,
        format: FORMAT_BGRA
      },
      400
    );

    testSize(
      {
        width: 1,
        height: 20,
        format: FORMAT_BGR
      },
      60
    );

    testSize(
      {
        width: 20,
        height: 10,
        format: FORMAT_BGRA
      },
      800
    );

    assert.throws(() =>
      compressSync(Buffer.alloc(0), {
        width: 20,
        height: 10,
        format: FORMAT_BGRA
      })
    , /Source data is not long enough/);

    assert.throws(() =>
      compressSync(Buffer.alloc(0), {
        width: -20,
        height: 10,
        format: FORMAT_BGRA
      })
    , /Source data is not long enough/);
  });

  test("check compressSync dest buffer length", () => {
    const source = Buffer.alloc(800);
    const options = {
      width: 20,
      height: 10,
      format: FORMAT_BGRA
    };
    compressSync(source, Buffer.alloc(10000000), options);
    assert.throws(() => compressSync(source, Buffer.alloc(0), options), /Invalid destination buffer/);

    assert.throws(() => compressSync(source, Buffer.alloc(10), options), /Insufficient output buffer/);
    assert.throws(() => compressSync(source, Buffer.alloc(1000), options), /Insufficient output buffer/);
  });

  test("check libjpeg errors throw", async () => {
    const source = Buffer.alloc(800);
    const options = {
      width: 20,
      height: 10,
      format: FORMAT_GRAY
    };
    assert.throws(() => compressSync(source, options));
    await assert.rejects(compress(source, options));
  });

  test("check compress rejects rather than throwing", async () => {
    const okOptions = { width: 10, height: 10, format: FORMAT_BGR };
    await assert.rejects(compress(), /Invalid source buffer/);
    await assert.rejects(compress(Buffer.alloc(300), {}), /Invalid width/);
    await assert.rejects(compress(Buffer.alloc(299), okOptions), /Source data is not long enough/);
    await assert.rejects(compress(Buffer.alloc(300), Buffer.alloc(10), okOptions), /Insufficient output buffer/);
  });

  test("check result length", async () => {
    const source = Buffer.alloc(800);
    const dest = Buffer.alloc(10000);
    const options = {
      width: 20,
      height: 10,
      format: FORMAT_BGR
    };
    const res1 = compressSync(source, dest, options);
    assert.ok(res1.length <= dest.length);
    assert.ok(res1.length > 500);

    const res2 = await compress(source, dest, options);
    assert.deepStrictEqual(res2.length, res1.length);

    const res3 = compressSync(source, options);
    assert.deepStrictEqual(res3.length, res1.length);

    const res4 = await compress(source, options);
    assert.deepStrictEqual(res4.length, res1.length);
  });

  function generateRandomData(length) {
    const res = Buffer.alloc(length);
    for (let i = 0; i < length; i++) {
      res[i] = Math.round(Math.random() * 255);
    }
    return res;
  }

  test('check with "real" data', async () => {
    const source1 = generateRandomData(30000);
    const options = {
      width: 50,
      height: 200,
      format: FORMAT_BGR
    };
    const dest = Buffer.alloc(bufferSize(options));
    const res1 = compressSync(source1, dest, options);
    assert.ok(res1.length <= dest.length);
    assert.ok(res1.length > 500);

    const res2 = await compress(source1, dest, options);
    assert.deepStrictEqual(res2.length, res1.length);

    const res3 = compressSync(source1, options);
    assert.deepStrictEqual(res3.length, res1.length);

    const res4 = await compress(source1, options);
    assert.deepStrictEqual(res4.length, res1.length);
  });
});
