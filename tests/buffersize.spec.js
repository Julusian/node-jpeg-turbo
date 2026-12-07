const { describe, test } = require("node:test");
const assert = require("node:assert/strict");
const { bufferSize, SAMP_420, SAMP_GRAY, SAMP_444 } = require("..");

describe("buffersize", () => {
  test("check options", () => {
    for (const [width, height, msg] of [[0, 10, /Invalid width/], [10, 0, /Invalid height/], [-1, 10, /Invalid width/], [10, -1, /Invalid height/], [65501, 10, /Invalid width/], [10, 65501, /Invalid height/], [NaN, 10, /Invalid width/]]) {
      assert.throws(() => bufferSize({ width, height }), msg);
    }
    assert.throws(() => bufferSize(), /Not enough arguments/);
    assert.throws(() => bufferSize(null), /Invalid options/);
    assert.throws(() => bufferSize(1), /Invalid options/);
    assert.throws(() => bufferSize(""), /Invalid options/);
    assert.throws(() => bufferSize({}), /Invalid width/);

    assert.throws(() =>
      bufferSize({
        width: {},
        height: {}
      })
    , /Invalid width/);
    assert.throws(() =>
      bufferSize({
        width: "abc",
        height: "abc"
      })
    , /Invalid width/);
    assert.throws(() =>
      bufferSize({
        width: null,
        height: null
      })
    , /Invalid width/);
  });

  test("check result", () => {
    // Checking only approximate ranges
    const size1 = bufferSize({
      width: 10,
      height: 10
    });
    assert.ok(size1 > 100);
    assert.ok(size1 < 10000);

    const size3 = bufferSize({
      width: 1000,
      height: 500
    });
    assert.ok(size3 > 100000);
    assert.ok(size3 < 4000000);  });

  test("check options: subsampling", () => {
    assert.throws(() =>
      bufferSize({
        width: 10,
        height: 10,
        subsampling: 9999
      })
    , /Invalid subsampling/);
    assert.throws(() =>
      bufferSize({
        width: 10,
        height: 10,
        subsampling: -1
      })
    , /Invalid subsampling/);

    assert.throws(() =>
      bufferSize({
        width: 10,
        height: 10,
        subsampling: "abc"
      })
    , /Invalid subsampling/);
    assert.throws(() =>
      bufferSize({
        width: 10,
        height: 10,
        subsampling: null
      })
    , /Invalid subsampling/);
    assert.throws(() =>
      bufferSize({
        width: 10,
        height: 10,
        subsampling: {}
      })
    , /Invalid subsampling/);
  });

  test("check result: subsampling", () => {
    // Checking only approximate ranges
    const size1 = bufferSize({
      width: 50,
      height: 50
    });

    const size2 = bufferSize({
      width: 50,
      height: 50,
      subsampling: SAMP_420 // should be default
    });
    assert.deepStrictEqual(size2, size1);

    const size3 = bufferSize({
      width: 50,
      height: 50,
      subsampling: SAMP_GRAY
    });
    assert.ok(size3 < size1);
    assert.ok(size3 > 5000);

    const size4 = bufferSize({
      width: 50,
      height: 50,
      subsampling: SAMP_444
    });
    assert.ok(size4 > size1);
    assert.ok(size4 < 50000);
  });
});
