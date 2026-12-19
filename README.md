# @julusian/jpeg-turbo

![Node CI](https://github.com/Julusian/node-jpeg-turbo/workflows/Node%20CI/badge.svg)
[![npm](https://img.shields.io/npm/v/@julusian/jpeg-turbo.svg)](https://www.npmjs.com/package/@julusian/jpeg-turbo)
[![npm](https://img.shields.io/npm/dm/@julusian/jpeg-turbo.svg)](https://www.npmjs.com/package/@julusian/jpeg-turbo)
[![npm](https://img.shields.io/npm/l/@julusian/jpeg-turbo.svg)](LICENSE)

This is a fork of [jpeg-turbo](https://github.com/sorccu/node-jpeg-turbo) with the intention of being maintained and bringing support for new versions of node

**node-jpeg-turbo** provides minimal [libjpeg-turbo](http://libjpeg-turbo.org/) bindings for [Node.js](https://nodejs.org/). It is very, very fast compared to other alternatives, such as [node-imagemagick-native](https://github.com/mash/node-imagemagick-native) or [jpeg-js](https://github.com/eugeneware/jpeg-js).

Please ask if you need more methods exposed.

## Requirements

All versions of Node still in [_active_ Long-term Support](https://github.com/nodejs/LTS#lts-schedule) and the current development version are supported. Older versions may or may not work; they are not and will not be supported.

We provide prebuilds for some platforms, meaning that you should not have to compile native bindings from source very often. The bindings are hosted at and automatically installed from our [GitHub Releases](https://github.com/julusian/node-jpeg-turbo).

### If you must build from source

When no prebuild is available for your platform (or `npm_config_build_from_source` is set), the package is compiled during install using [cmake-js](https://github.com/cmake-js/cmake-js). cmake-js is not a dependency of this package; if it is not already installed, it is fetched on demand using the package manager running the install (`npm exec`, `pnpm dlx` or `yarn dlx`). If that is not possible in your environment (eg, offline), install `cmake-js` alongside this package and it will be used instead.

To skip the build from source entirely (for example, to provide your own binaries), set `JPEG_TURBO_SKIP_BUILD=1` when installing. The install will then succeed without a binary, and you will need to place one where it will be found before using the package. Either:

- `build/Release/jpeg-turbo.node`, or
- `prebuilds/jpeg-turbo-<platform>-<arch>[-musl]/node-napi-v10.node`, eg `prebuilds/jpeg-turbo-linux-riscv64/node-napi-v10.node`

On Linux the binary is linked against a shared `libturbojpeg.so.0`, which should be placed in the same directory.

First, if you're building from the repo, make sure to init and update submodules or you'll get confusing errors about missing targets when building. We include `libjpeg-turbo` as a submodule.

```bash
git submodule init
git submodule update
```

(or just use `git clone --recursive` when cloning the repo)

We build `libjpeg-turbo` directly with `cmake`, so both `cmake` and `nasm` are required on your machine. `nasm` is only required on x86 and x86_64 architectures.

To install:

**On OS X**

```bash
brew install nasm
brew install cmake
```

**On Ubuntu/Debian**

```bash
apt-get install nasm cmake
```

**On Windows**

Download and install the latest from [here](https://cmake.org/download/). Make sure to select the option to put it on path for all users.

Download Win32 or Win64 nasm from [here](https://www.nasm.us/) and make sure it's found in path as nasm.exe. Use the "for general use" version. If the .exe doesn't run, or complains about a missing `MSVCR100.dll`, you can install the missing VS2010 Redist x64 from [KB2977003](https://www.microsoft.com/en-gb/download/details.aspx?id=14632). The .exe should work fine after installing the redistributable.

To verify your nasm setup, run:

```sh
nasm
```

This should give the output:

> nasm: fatal: no input file specified

Next, you need to make sure that you have a build environment set up. An easy way to do that is to use [windows-build-tools](https://github.com/felixrieseberg/windows-build-tools).

Now, just to make sure things are set up properly, run:

```
npm config get msvs_version
```

If the output is `2015` or newer, you're good. If it's anything else, or not set, you must run:

```
npm config set -g msvs_version 2015
```

Alternatively, you can specify the option at install time with `--msvs_version=2015`.

**Others**

Search your package manager for `nasm`.

## Installation

Make sure you've got the [requirements](#requirements) installed first.

Using [yarn](https://yarnpkg.com/):

```sh
yarn add @julusian/jpeg-turbo
```

Using [npm](https://www.npmjs.com/):

```sh
npm install --save @julusian/jpeg-turbo
```

## API

### `jpg.bufferSize(options)` → `Number`

If you'd like to preallocate a `Buffer` for `jpg.compressSync()`, use this method to get the worst-case upper bound. The `options` argument is fully compatible with the `jpg.compressSync()` method, so that you can pass the same options to both functions.

- **options** is an Object with the following properties:
  - **width** Required. The width of the image.
  - **height** Required. The height of the image.
  - **subsampling** Optional. The subsampling method to use. Defaults to `jpg.SAMP_420`.
- **Returns** The `Number` of bytes required in a worst-case scenario.

```js
var fs = require("fs");
var jpg = require("@julusian/jpeg-turbo");

var raw = fs.readFileSync("raw.rgba");

var options = {
  format: jpg.FORMAT_RGBA,
  width: 1080,
  height: 1920,
  subsampling: jpg.SAMP_444,
};

var preallocated = new Buffer(jpg.bufferSize(options));

var encoded = jpg.compressSync(raw, preallocated, options);
```

### `jpg.compressSync(raw[, out], options)` → `Object`

Compresses (i.e. encodes) the raw pixel data into a JPG. This method is not capable of resizing the image.

For efficiency reasons you may choose to encode into a preallocated `Buffer`. While fast, it has a number of drawbacks. Namely, you'll have to be careful not to reuse the buffer in async processing before processing (e.g. saving, displaying or transmitting) the entire encoded image. Otherwise you risk corrupting the image. Also, it wastes a huge amount of space compared to on-demand allocation.

- **raw** is a `Buffer` with the raw pixel data in `options.format`.
- **out** is an optional preallocated `Buffer` for the encoded image. The size of the buffer is checked. See `jpg.bufferSize()` for an example of how to preallocate a sufficient `Buffer`. If not given, memory is allocated and reallocated as needed, which eliminates most of the wasted space but is slower and lacks consistency with varying source images.
- **options** is an Object with the following properties:
  - **format** Required. The format of the `raw` pixel data (e.g. `jpg.FORMAT_RGBA`).
  - **width** Required. The width of the image.
  - **height** Required. The height of the image.
  - **subsampling** Optional. The subsampling method to use. Defaults to `jpg.SAMP_420`.
  - **stride** Optional. The number of pixels between the start of each row in `raw`, if rows are padded. Must be at least `width`. Defaults to `width`.
  - **quality** Optional. The desired JPG quality. Defaults to 80.
- **Returns** An `Object` with the following properties:
  - **data** The encoded image as a `Buffer`. Note that the buffer may actually be a slice of the preallocated `Buffer`, if given. _**Be careful not to reuse the preallocated buffer before you've finished processing the encoded image, as it may corrupt the image.**_
  - **size** The size of the used space in the buffer

```js
var fs = require("fs");
var jpg = require("@julusian/jpeg-turbo");

var raw = fs.readFileSync("raw.rgba");

var options = {
  format: jpg.FORMAT_RGBA,
  width: 1080,
  height: 1920,
  subsampling: jpg.SAMP_444,
};

var encoded = jpg.compressSync(raw, options);
```

See `jpg.bufferSize()` for an example of preallocated `Buffer` usage.

### `jpg.decompressSync(image[, out], options)` → `Object`

Decompresses (i.e. decodes) the JPG image into raw pixel data.

Warnings from libjpeg-turbo, such as a truncated or slightly corrupt image, are treated as errors.

- **image** is a `Buffer` with the JPG image data.
- **out** is an optional preallocated `Buffer` for the decoded image. The size of the buffer is checked, and should be at least `width * height * bytes_per_pixel` or larger. If not given, one is created for you. The only benefit of providing the `Buffer` yourself is that you can reuse the same buffer between multiple `jpg.decompressSync()` calls. Note that this can lead to issues with concurrency. See `jpg.compressSync()` for related discussion.
- **options** is an Object with the following properties:
  - **format** Required. The desired format of the `raw` pixel data (e.g. `jpg.FORMAT_RGBA`).
  - **scale** Optional. Decode straight to a scaled size (e.g. `{ num: 1, denom: 4 }`). Must be a multiple of 1/8, from 1/8 to 2.
  - **maxPixels** Optional. The largest image (`width * height`) that will be decoded, to protect against small files that claim huge dimensions and would otherwise allocate gigabytes of memory. This applies to both the size of the JPEG and the size of the (possibly scaled) output. Defaults to 268402689 (16383 x 16383). Set to `0` to disable the limit.
  - **out** _Deprecated._ Use the `out` argument instead.
- **Returns** An `Object` with the following properties:
  - **data** A `Buffer` with the raw pixel data.
  - **width** The width of the image.
  - **height** The height of the image.
  - **subsampling** The subsampling method used in the JPG.
  - **size** _Deprecated._ Use `data.length` instead.
  - **bpp** The number of bytes per pixel.

```js
var fs = require("fs");
var jpg = require("@julusian/jpeg-turbo");

var image = fs.readFileSync("image.jpg");

var options = {
  format: jpg.FORMAT_RGBA,
};

var decoded = jpg.decompressSync(image, options);
```

### `jpg.compress(raw[, out], options)` and `jpg.decompress(image[, out], options)` → `Promise`

Async versions of `jpg.compressSync()` and `jpg.decompressSync()`, which run on the libuv threadpool. They accept the same arguments, and always report errors by rejecting the returned `Promise`.

The buffers you pass in are used directly from the worker thread, without being copied. To make that safe, their `ArrayBuffer`s are marked with [`markAsUntransferable()`](https://nodejs.org/api/worker_threads.html#worker_threadsmarkasuntransferableobject), so they can no longer be detached by `transfer()`, `postMessage()` or `structuredClone()`. This is permanent, as node provides no way to undo it. (Most small `Buffer`s are slices of node's internal pool, which is already marked this way.) Buffers backed by a resizable `ArrayBuffer` are rejected, as they could be shrunk while in use.

On Node 22, `markAsUntransferable()` does not block `ArrayBuffer.prototype.transfer()`, so you must not call `transfer()` on these buffers until the returned `Promise` has settled.

## Thanks

- https://github.com/A2K/node-jpeg-turbo-scaler
- https://github.com/mash/node-imagemagick-native
- https://github.com/google/skia/blob/master/gyp/libjpeg-turbo.gyp
- https://github.com/openstf/android-libjpeg-turbo

## License

See [LICENSE](LICENSE).

Copyright © Julian Waller. All Rights Reserved.
