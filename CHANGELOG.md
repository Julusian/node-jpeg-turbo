# Changelog

## [3.2.0](https://github.com/Julusian/node-jpeg-turbo/compare/v3.1.0...v3.2.0) (2026-12-19)


### Features

* add maxPixels option to decompress, defaulting to 268402689 (16383x16383) to protect against decompression bombs ([b988ee8](https://github.com/Julusian/node-jpeg-turbo/commit/b988ee85bd8898ea8e365b6247a092233444dca5))
* support scaled decoding ([#71](https://github.com/Julusian/node-jpeg-turbo/issues/71)) ([fe2f770](https://github.com/Julusian/node-jpeg-turbo/commit/fe2f7708824d5ec1a9f2970c116f2cf13970057e))


### Bug Fixes

* compress and decompress reject instead of throwing synchronously ([a9bb121](https://github.com/Julusian/node-jpeg-turbo/commit/a9bb1212b28cc6971a24a5fb9a7030015359dcb1))
* memory safety issues in compress and decompress ([b988ee8](https://github.com/Julusian/node-jpeg-turbo/commit/b988ee85bd8898ea8e365b6247a092233444dca5))
* report the real libjpeg-turbo error when decompress header parsing fails ([c0cb55f](https://github.com/Julusian/node-jpeg-turbo/commit/c0cb55fdabc7f070a7cc597f91353bb3eb8d15fa))

## [3.1.0](https://github.com/Julusian/node-jpeg-turbo/compare/v3.0.1...v3.1.0) (2026-10-03)


### Features

* fetch cmake-js on demand instead of depending on it ([#65](https://github.com/Julusian/node-jpeg-turbo/issues/65)) ([04240b2](https://github.com/Julusian/node-jpeg-turbo/commit/04240b2a49d0bcca53665e6d2d1e482e1fecddec))


### Bug Fixes

* update jpeg-turbo to v3.1.4.1 ([d9761ad](https://github.com/Julusian/node-jpeg-turbo/commit/d9761ad93b4153186312151d255a2d2082ac2a21))

## [3.0.1](https://github.com/Julusian/node-jpeg-turbo/compare/v3.0.0...v3.0.1) (2026-01-27)


### Bug Fixes

* npm publish ([4e3cd2f](https://github.com/Julusian/node-jpeg-turbo/commit/4e3cd2f0fc8ba653d67120a37062de0db8675583))

## [3.0.0](https://github.com/Julusian/node-jpeg-turbo/compare/v2.3.0...v3.0.0) (2026-01-27)


### ⚠ BREAKING CHANGES

* update minimum nodejs to 22.14

### Features

* swap yasm for nasm ([502c3b6](https://github.com/Julusian/node-jpeg-turbo/commit/502c3b6940726985c26540925b9799b234484e4d))
* update libjpeg-turbo ([58b3915](https://github.com/Julusian/node-jpeg-turbo/commit/58b391566b13b024fa203bfaaeac6a0a9004ea85))
* update minimum nodejs to 22.14 ([a884350](https://github.com/Julusian/node-jpeg-turbo/commit/a8843508c23f178f666ec36a98e0eeff11a64d7e))


### Bug Fixes

* require simd during build ([8410f1d](https://github.com/Julusian/node-jpeg-turbo/commit/8410f1decc03eeb81a9dd71ca7d75d26bdfb9aa1))

## [2.3.0](https://github.com/Julusian/node-jpeg-turbo/compare/v2.2.0...v2.3.0) (2025-09-16)


### Features

* update libjpeg-turbo to v3.1.2 ([ff5d104](https://github.com/Julusian/node-jpeg-turbo/commit/ff5d104cb23ff0be58998e302a20367b5dcb351f))


### Bug Fixes

* Use sha256 for the hash verification of the libjpeg-turbo tarball ([#30](https://github.com/Julusian/node-jpeg-turbo/issues/30)) ([d84af01](https://github.com/Julusian/node-jpeg-turbo/commit/d84af01684bc28dc7f3fe47459cd88e29d3bad51))

## [2.2.0](https://github.com/Julusian/node-jpeg-turbo/compare/v2.1.0...v2.2.0) (2024-09-06)


### Features

* add windows-arm build ([f323c89](https://github.com/Julusian/node-jpeg-turbo/commit/f323c89d361df81a56cdf8036cd3f51e3ab624be))
* update libjpeg-turbo to v3.0.1 ([2430ae0](https://github.com/Julusian/node-jpeg-turbo/commit/2430ae07ff645a65bc907389159b6e7923f839ef))


### Bug Fixes

* build jpegturbo as shared lib on linux ([796f4c0](https://github.com/Julusian/node-jpeg-turbo/commit/796f4c0d09c98ab544df1ed9a0d2af7d2c227334))
* pass CMAKE_OSX_ARCHITECTURES to libjpeg-turbo ([e42c558](https://github.com/Julusian/node-jpeg-turbo/commit/e42c558d219cf22a5812cc9749dc47e5f33ba166))
* remove binding.gyp, to stop electron-builder rebuilding the library ([eb1ce2d](https://github.com/Julusian/node-jpeg-turbo/commit/eb1ce2d66896957e6b6acd492b0173e280cf94e6))
