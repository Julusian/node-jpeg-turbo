#ifndef NODE_JPEGTURBO_CONSTS_H
#define NODE_JPEGTURBO_CONSTS_H

constexpr int NJT_DEFAULT_QUALITY = 80;
constexpr int NJT_DEFAULT_SUBSAMPLING = TJSAMP_420;

// Largest width/height libjpeg supports (JPEG_MAX_DIMENSION)
constexpr double NJT_MAX_DIMENSION = 65500;

// Default limit on decoded image size, to protect against decompression bombs (a small file that
// claims huge dimensions). Matches the default of sharp's limitInputPixels (0x3FFF * 0x3FFF).
constexpr double NJT_DEFAULT_MAX_PIXELS = 268402689;

// Limit on the number of progressive scans, to protect against files crafted to take excessive CPU time.
// This is the value libjpeg-turbo itself recommends (and uses for TJFLAG_LIMITSCANS).
constexpr int NJT_SCAN_LIMIT = 500;

#endif
