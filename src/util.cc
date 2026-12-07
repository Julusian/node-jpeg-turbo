#include "util.h"

std::string TjErrorString(tjhandle handle)
{
  const char *str = tj3GetErrorStr(handle);
  if (str == nullptr || str[0] == '\0')
  {
    return "Unknown libjpeg-turbo error";
  }
  return str;
}

static bool ParseDimension(const Napi::Value &value, uint32_t &out)
{
  if (!value.IsNumber())
  {
    return false;
  }
  double dbl = value.As<Napi::Number>().DoubleValue();
  // Written so that NaN fails the check
  if (!(dbl >= 1 && dbl <= NJT_MAX_DIMENSION))
  {
    return false;
  }
  out = static_cast<uint32_t>(dbl);
  return true;
}

BufferSizeOptions ParseBufferSizeOptions(const Napi::Env &env, const Napi::Object &options)
{
  uint32_t width;
  if (!ParseDimension(options.Get("width"), width))
  {
    Napi::TypeError::New(env, "Invalid width").ThrowAsJavaScriptException();
    return BufferSizeOptions{false};
  }

  uint32_t height;
  if (!ParseDimension(options.Get("height"), height))
  {
    Napi::TypeError::New(env, "Invalid height").ThrowAsJavaScriptException();
    return BufferSizeOptions{false};
  }

  uint32_t subsampling = NJT_DEFAULT_SUBSAMPLING;
  Napi::Value tmpSubsampling = options.Get("subsampling");
  if (!tmpSubsampling.IsUndefined())
  {
    if (!tmpSubsampling.IsNumber())
    {
      Napi::TypeError::New(env, "Invalid subsampling").ThrowAsJavaScriptException();
      return BufferSizeOptions{false};
    }
    subsampling = tmpSubsampling.As<Napi::Number>().Uint32Value();
  }

  switch (subsampling)
  {
  case TJSAMP_444:
  case TJSAMP_422:
  case TJSAMP_420:
  case TJSAMP_GRAY:
  case TJSAMP_440:
    break;
  default:
    Napi::TypeError::New(env, "Invalid subsampling").ThrowAsJavaScriptException();
    return BufferSizeOptions{false};
  }

  return BufferSizeOptions{true, width, height, subsampling};
}

int BytesPerPixel(uint32_t format)
{
  switch (format)
  {
  case TJPF_GRAY:
    return 1;
  case TJPF_RGB:
  case TJPF_BGR:
    return 3;
  case TJPF_RGBX:
  case TJPF_BGRX:
  case TJPF_XRGB:
  case TJPF_XBGR:
  case TJPF_RGBA:
  case TJPF_BGRA:
  case TJPF_ABGR:
  case TJPF_ARGB:
    return 4;
  default:
    return 0;
  }
}
