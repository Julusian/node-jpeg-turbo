#ifndef NODE_JPEGTURBO_UTIL_H
#define NODE_JPEGTURBO_UTIL_H

#include <napi.h>

#include <memory>
#include <string>

#include <turbojpeg.h>

#include "consts.h"

// Owns a tjhandle, so that it is destroyed on every exit path (including C++ exceptions)
struct TjHandleDeleter
{
  void operator()(void *handle) const
  {
    if (handle != nullptr)
    {
      tj3Destroy(handle);
    }
  }
};
using TjHandle = std::unique_ptr<void, TjHandleDeleter>;

// Must be called before the handle is destroyed, as the message is stored in the handle
std::string TjErrorString(tjhandle handle);

struct BufferSizeOptions
{
  bool valid;
  uint32_t width;
  uint32_t height;
  uint32_t subsampling;
};

BufferSizeOptions ParseBufferSizeOptions(const Napi::Env &env, const Napi::Object &obj);

// Returns 0 for an unknown format
int BytesPerPixel(uint32_t format);

#endif
