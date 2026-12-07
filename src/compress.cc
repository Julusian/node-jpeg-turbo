#include "compress.h"

#include <climits>

struct CompressProps
{
  uint32_t format;
  uint32_t width;
  uint32_t height;
  int pitch;
  uint32_t subsampling;
  int quality;
};

// Compress into *dst, which is *dstSize bytes long. libjpeg-turbo will fail rather than write past the end of it.
std::string DoCompress(const CompressProps &props, const unsigned char *src, unsigned char **dst, size_t *dstSize)
{
  TjHandle handle(tj3Init(TJINIT_COMPRESS));
  if (!handle)
  {
    return TjErrorString(nullptr);
  }
  tjhandle h = handle.get();

  if (tj3Set(h, TJPARAM_SUBSAMP, props.subsampling) != 0 ||
      tj3Set(h, TJPARAM_QUALITY, props.quality) != 0 ||
      tj3Set(h, TJPARAM_FASTDCT, 1) != 0 ||
      tj3Set(h, TJPARAM_NOREALLOC, 1) != 0)
  {
    return TjErrorString(h);
  }

  if (tj3Compress8(h, src, props.width, props.pitch, props.height, props.format, dst, dstSize) != 0)
  {
    return TjErrorString(h);
  }

  return "";
}

Napi::Object CompressResult(const Napi::Env &env, const Napi::Buffer<unsigned char> dstBuffer, size_t size)
{
  Napi::Object res = Napi::Object::New(env);
  res.Set("data", dstBuffer);
  res.Set("size", static_cast<double>(size));

  return res;
}

class CompressWorker : public Napi::AsyncWorker
{
public:
  // The buffers are used directly from the worker thread. The JS wrapper marks them as untransferable first, so that
  // they can't be detached (freeing the memory) while the worker is running.
  CompressWorker(
      Napi::Env &env,
      Napi::Buffer<unsigned char> &srcBuffer,
      Napi::Buffer<unsigned char> &dstBuffer,
      const CompressProps &props)
      : AsyncWorker(env),
        deferred(Napi::Promise::Deferred::New(env)),
        srcBuffer(Napi::Reference<Napi::Buffer<unsigned char>>::New(srcBuffer, 1)),
        dstBuffer(Napi::Reference<Napi::Buffer<unsigned char>>::New(dstBuffer, 1)),
        srcData(srcBuffer.Data()),
        resData(dstBuffer.Data()),
        resSize(dstBuffer.Length()),
        props(props)
  {
  }

  ~CompressWorker()
  {
    this->srcBuffer.Reset();
    this->dstBuffer.Reset();
  }

  void Execute() override
  {
    std::string err = DoCompress(this->props, this->srcData, &this->resData, &this->resSize);
    if (!err.empty())
    {
      SetError(err);
    }
  }

  void OnOK() override
  {
    deferred.Resolve(CompressResult(Env(), this->dstBuffer.Value(), this->resSize));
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
  Napi::Reference<Napi::Buffer<unsigned char>> srcBuffer;
  Napi::Reference<Napi::Buffer<unsigned char>> dstBuffer;
  const unsigned char *srcData;
  unsigned char *resData;
  size_t resSize;
  CompressProps props;
};

Napi::Value CompressInner(const Napi::CallbackInfo &info, bool async)
{
  Napi::Env env = info.Env();

  if (info.Length() < 2)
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

  if (info.Length() < offset + 2 || !info[offset + 1].IsObject())
  {
    Napi::TypeError::New(env, "Invalid options").ThrowAsJavaScriptException();
    return env.Null();
  }
  Napi::Object options = info[offset + 1].As<Napi::Object>();

  BufferSizeOptions parsedOptions = ParseBufferSizeOptions(env, options);
  if (!parsedOptions.valid)
  {
    return env.Null();
  }

  CompressProps props = {};
  props.width = parsedOptions.width;
  props.height = parsedOptions.height;
  props.subsampling = parsedOptions.subsampling;

  Napi::Value tmpFormat = options.Get("format");
  if (!tmpFormat.IsNumber())
  {
    Napi::TypeError::New(env, "Invalid format").ThrowAsJavaScriptException();
    return env.Null();
  }
  props.format = tmpFormat.As<Napi::Number>().Uint32Value();

  int bpp = BytesPerPixel(props.format);
  if (bpp == 0)
  {
    Napi::TypeError::New(env, "Invalid input format").ThrowAsJavaScriptException();
    return env.Null();
  }

  // Stride is in pixels. It must be at least the width, as libjpeg-turbo reads a full width of pixels from each row
  uint32_t stride = props.width;
  Napi::Value tmpStride = options.Get("stride");
  if (!tmpStride.IsUndefined())
  {
    double dblStride = tmpStride.IsNumber() ? tmpStride.As<Napi::Number>().DoubleValue() : -1;
    // Written so that NaN fails the check
    if (!(dblStride >= props.width && dblStride <= INT_MAX / bpp))
    {
      Napi::TypeError::New(env, "Invalid stride").ThrowAsJavaScriptException();
      return env.Null();
    }
    stride = static_cast<uint32_t>(dblStride);
  }
  props.pitch = static_cast<int>(stride) * bpp;

  props.quality = NJT_DEFAULT_QUALITY;
  Napi::Value tmpQuality = options.Get("quality");
  if (!tmpQuality.IsUndefined())
  {
    if (!tmpQuality.IsNumber())
    {
      Napi::TypeError::New(env, "Invalid quality").ThrowAsJavaScriptException();
      return env.Null();
    }
    props.quality = tmpQuality.As<Napi::Number>().Int32Value();
  }
  if (props.quality <= 0 || props.quality > 100)
  {
    Napi::TypeError::New(env, "Invalid quality").ThrowAsJavaScriptException();
    return env.Null();
  }

  // The last row only needs to be width long, not stride. 64bit maths so that this can't overflow on 32bit
  uint64_t srcLength = (static_cast<uint64_t>(props.height - 1) * stride + props.width) * bpp;
  if (srcBuffer.Length() < srcLength)
  {
    Napi::TypeError::New(env, "Source data is not long enough").ThrowAsJavaScriptException();
    return env.Null();
  }

  // This is 0 if it does not fit in a size_t (only possible on 32bit)
  size_t dstLength = tj3JPEGBufSize(props.width, props.height, props.subsampling);
  if (dstLength == 0)
  {
    Napi::RangeError::New(env, "Image too large").ThrowAsJavaScriptException();
    return env.Null();
  }

  if (dstBuffer.IsEmpty())
  {
    dstBuffer = Napi::Buffer<unsigned char>::New(env, dstLength);
  }
  else if (dstBuffer.Length() < dstLength)
  {
    Napi::TypeError::New(env, "Insufficient output buffer").ThrowAsJavaScriptException();
    return env.Null();
  }

  if (async)
  {
    CompressWorker *wk = new CompressWorker(env, srcBuffer, dstBuffer, props);
    Napi::Promise promise = wk->GetPromise();
    wk->Queue();
    return promise;
  }
  else
  {
    unsigned char *resData = dstBuffer.Data();
    size_t resSize = dstBuffer.Length();
    std::string errStr = DoCompress(props, srcBuffer.Data(), &resData, &resSize);
    if (!errStr.empty())
    {
      Napi::TypeError::New(env, errStr).ThrowAsJavaScriptException();
      return env.Null();
    }

    return CompressResult(env, dstBuffer, resSize);
  }
}

Napi::Value CompressAsync(const Napi::CallbackInfo &info)
{
  return CompressInner(info, true);
}

Napi::Value CompressSync(const Napi::CallbackInfo &info)
{
  return CompressInner(info, false);
}
