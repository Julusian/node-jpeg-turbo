#include "decompress.h"

#include <cmath>
#include <cstdint>

struct DecompressProps
{
  uint32_t format;
  int width;
  int height;
  size_t size;
};

std::string DoDecompress(tjhandle handle, const unsigned char *src, size_t srcLength, unsigned char *dst, uint32_t format)
{
  if (tj3Decompress8(handle, src, srcLength, dst, 0, format) != 0)
  {
    return TjErrorString(handle);
  }

  return "";
}

static bool IsPositiveUint32(double value)
{
  return value >= 1 && value <= UINT32_MAX && value == std::floor(value);
}

static bool ParseScalingFactor(const Napi::Value &value, tjscalingfactor &scale)
{
  if (!value.IsObject())
  {
    return false;
  }

  Napi::Object obj = value.As<Napi::Object>();
  Napi::Value num = obj.Get("num");
  Napi::Value denom = obj.Get("denom");
  if (!num.IsNumber() || !denom.IsNumber())
  {
    return false;
  }

  double nd = num.As<Napi::Number>().DoubleValue();
  double dd = denom.As<Napi::Number>().DoubleValue();
  if (!IsPositiveUint32(nd) || !IsPositiveUint32(dd))
  {
    return false;
  }
  uint64_t n = static_cast<uint64_t>(nd);
  uint64_t d = static_cast<uint64_t>(dd);

  int count = 0;
  tjscalingfactor *factors = tj3GetScalingFactors(&count);
  for (int i = 0; factors != nullptr && i < count; i++)
  {
    if (n * factors[i].denom == d * factors[i].num)
    {
      scale = factors[i];
      return true;
    }
  }
  return false;
}

Napi::Object DecompressResult(const Napi::Env &env, const Napi::Buffer<unsigned char> dstBuffer, const DecompressProps &props)
{
  Napi::Object res = Napi::Object::New(env);
  res.Set("data", dstBuffer);
  res.Set("size", static_cast<double>(props.size));
  res.Set("width", props.width);
  res.Set("height", props.height);
  res.Set("format", props.format);

  return res;
}

class DecompressWorker : public Napi::AsyncWorker
{
public:
  // The buffers are used directly from the worker thread. The JS wrapper marks them as untransferable first, so that
  // they can't be detached (freeing the memory) while the worker is running.
  DecompressWorker(
      Napi::Env &env,
      TjHandle handle,
      Napi::Buffer<unsigned char> &srcBuffer,
      Napi::Buffer<unsigned char> &dstBuffer,
      const DecompressProps &props)
      : AsyncWorker(env),
        deferred(Napi::Promise::Deferred::New(env)),
        handle(std::move(handle)),
        srcBuffer(Napi::Reference<Napi::Buffer<unsigned char>>::New(srcBuffer, 1)),
        dstBuffer(Napi::Reference<Napi::Buffer<unsigned char>>::New(dstBuffer, 1)),
        srcData(srcBuffer.Data()),
        srcLength(srcBuffer.Length()),
        dstData(dstBuffer.Data()),
        props(props)
  {
  }

  ~DecompressWorker()
  {
    this->srcBuffer.Reset();
    this->dstBuffer.Reset();
  }

  void Execute() override
  {
    std::string err = DoDecompress(this->handle.get(), this->srcData, this->srcLength, this->dstData, this->props.format);
    this->handle.reset();
    if (!err.empty())
    {
      SetError(err);
    }
  }

  void OnOK() override
  {
    deferred.Resolve(DecompressResult(Env(), this->dstBuffer.Value(), this->props));
  }

  void OnError(Napi::Error const &error) override
  {
    deferred.Reject(error.Value());
  }

  Napi::Promise GetPromise() const
  {
    return deferred.Promise();
  }

private:
  Napi::Promise::Deferred deferred;
  TjHandle handle;
  Napi::Reference<Napi::Buffer<unsigned char>> srcBuffer;
  Napi::Reference<Napi::Buffer<unsigned char>> dstBuffer;
  const unsigned char *srcData;
  size_t srcLength;
  unsigned char *dstData;
  DecompressProps props;
};

Napi::Value DecompressInner(const Napi::CallbackInfo &info, bool async)
{
  Napi::Env env = info.Env();

  if (info.Length() < 1)
  {
    Napi::TypeError::New(env, "Not enough arguments")
        .ThrowAsJavaScriptException();
    return env.Null();
  }

  if (!info[0].IsBuffer())
  {
    Napi::TypeError::New(env, "Invalid source buffer")
        .ThrowAsJavaScriptException();
    return env.Null();
  }
  Napi::Buffer<unsigned char> srcBuffer = info[0].As<Napi::Buffer<unsigned char>>();

  unsigned int offset = 0;
  Napi::Buffer<unsigned char> dstBuffer;
  if (info[1].IsBuffer())
  {
    dstBuffer = info[1].As<Napi::Buffer<unsigned char>>();
    offset++;
    if (dstBuffer.Length() == 0)
    {
      Napi::TypeError::New(env, "Invalid destination buffer")
          .ThrowAsJavaScriptException();
      return env.Null();
    }
  }

  DecompressProps props = {};
  double maxPixels = NJT_DEFAULT_MAX_PIXELS;
  tjscalingfactor scale = TJUNSCALED;

  if (info.Length() >= offset + 2)
  {
    if (!info[offset + 1].IsObject())
    {
      Napi::TypeError::New(env, "Invalid options").ThrowAsJavaScriptException();
      return env.Null();
    }
    Napi::Object options = info[offset + 1].As<Napi::Object>();

    Napi::Value tmpFormat = options.Get("format");
    if (!tmpFormat.IsNumber())
    {
      Napi::TypeError::New(env, "Invalid format").ThrowAsJavaScriptException();
      return env.Null();
    }
    props.format = tmpFormat.As<Napi::Number>().Uint32Value();

    Napi::Value tmpScale = options.Get("scale");
    if (!tmpScale.IsUndefined())
    {
      if (!ParseScalingFactor(tmpScale, scale))
      {
        Napi::TypeError::New(env, "Invalid scale").ThrowAsJavaScriptException();
        return env.Null();
      }
    }

    Napi::Value tmpMaxPixels = options.Get("maxPixels");
    if (!tmpMaxPixels.IsUndefined())
    {
      maxPixels = tmpMaxPixels.IsNumber() ? tmpMaxPixels.As<Napi::Number>().DoubleValue() : -1;
      // Written so that NaN fails the check
      if (!(maxPixels >= 0))
      {
        Napi::TypeError::New(env, "Invalid maxPixels").ThrowAsJavaScriptException();
        return env.Null();
      }
    }
  }

  int bpp = BytesPerPixel(props.format);
  if (bpp == 0)
  {
    Napi::TypeError::New(env, "Invalid output format").ThrowAsJavaScriptException();
    return env.Null();
  }

  const unsigned char *srcData = srcBuffer.Data();
  size_t srcLength = srcBuffer.Length();

  TjHandle handle(tj3Init(TJINIT_DECOMPRESS));
  if (!handle)
  {
    Napi::TypeError::New(env, TjErrorString(nullptr)).ThrowAsJavaScriptException();
    return env.Null();
  }
  tjhandle h = handle.get();

  if (tj3Set(h, TJPARAM_FASTDCT, 1) != 0 ||
      tj3Set(h, TJPARAM_SCANLIMIT, NJT_SCAN_LIMIT) != 0 ||
      tj3DecompressHeader(h, srcData, srcLength) != 0)
  {
    Napi::TypeError::New(env, TjErrorString(h)).ThrowAsJavaScriptException();
    return env.Null();
  }

  int jpegWidth = tj3Get(h, TJPARAM_JPEGWIDTH);
  int jpegHeight = tj3Get(h, TJPARAM_JPEGHEIGHT);
  if (jpegWidth <= 0 || jpegHeight <= 0)
  {
    Napi::TypeError::New(env, "Invalid image dimensions").ThrowAsJavaScriptException();
    return env.Null();
  }

  if (tj3SetScalingFactor(h, scale) != 0)
  {
    Napi::TypeError::New(env, TjErrorString(h)).ThrowAsJavaScriptException();
    return env.Null();
  }
  props.width = TJSCALED(jpegWidth, scale);
  props.height = TJSCALED(jpegHeight, scale);

  // Check both, as the work done depends on the size of the JPEG, and the memory used on the size of the output
  uint64_t jpegPixels = static_cast<uint64_t>(jpegWidth) * static_cast<uint64_t>(jpegHeight);
  uint64_t pixels = static_cast<uint64_t>(props.width) * static_cast<uint64_t>(props.height);
  if (maxPixels != 0 && static_cast<double>(jpegPixels > pixels ? jpegPixels : pixels) > maxPixels)
  {
    std::string msg = "Image dimensions " + std::to_string(jpegWidth) + "x" + std::to_string(jpegHeight);
    if (props.width != jpegWidth || props.height != jpegHeight)
    {
      msg += " (scaled to " + std::to_string(props.width) + "x" + std::to_string(props.height) + ")";
    }
    msg += " exceed maxPixels";
    Napi::RangeError::New(env, msg).ThrowAsJavaScriptException();
    return env.Null();
  }

  // 64bit maths, so that this can't overflow on 32bit
  uint64_t targetSize = pixels * bpp;
  if (targetSize > SIZE_MAX)
  {
    Napi::RangeError::New(env, "Image too large").ThrowAsJavaScriptException();
    return env.Null();
  }
  props.size = static_cast<size_t>(targetSize);

  if (dstBuffer.IsEmpty())
  {
    dstBuffer = Napi::Buffer<unsigned char>::New(env, props.size);
  }
  else if (dstBuffer.Length() < props.size)
  {
    Napi::TypeError::New(env, "Insufficient output buffer").ThrowAsJavaScriptException();
    return env.Null();
  }

  if (async)
  {
    DecompressWorker *wk = new DecompressWorker(env, std::move(handle), srcBuffer, dstBuffer, props);
    Napi::Promise promise = wk->GetPromise();
    wk->Queue();
    return promise;
  }
  else
  {
    std::string errStr = DoDecompress(h, srcData, srcLength, dstBuffer.Data(), props.format);
    if (!errStr.empty())
    {
      Napi::TypeError::New(env, errStr).ThrowAsJavaScriptException();
      return env.Null();
    }

    return DecompressResult(env, dstBuffer, props);
  }
}

Napi::Value DecompressAsync(const Napi::CallbackInfo &info)
{
  return DecompressInner(info, true);
}

Napi::Value DecompressSync(const Napi::CallbackInfo &info)
{
  return DecompressInner(info, false);
}
