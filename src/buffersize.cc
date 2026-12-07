#include "buffersize.h"

Napi::Value BufferSize(const Napi::CallbackInfo &info)
{
  Napi::Env env = info.Env();

  if (info.Length() < 1)
  {
    Napi::TypeError::New(env, "Not enough arguments")
        .ThrowAsJavaScriptException();
    return env.Null();
  }

  if (!info[0].IsObject())
  {
    Napi::TypeError::New(env, "Invalid options").ThrowAsJavaScriptException();
    return env.Null();
  }
  Napi::Object options = info[0].As<Napi::Object>();

  BufferSizeOptions parsedOptions = ParseBufferSizeOptions(env, options);
  if (!parsedOptions.valid)
  {
    return env.Null();
  }

  // Finally, calculate the buffer size. This is 0 if it does not fit in a size_t (only possible on 32bit)
  size_t dstLength = tj3JPEGBufSize(parsedOptions.width, parsedOptions.height, parsedOptions.subsampling);
  if (dstLength == 0)
  {
    Napi::RangeError::New(env, "Image too large").ThrowAsJavaScriptException();
    return env.Null();
  }

  return Napi::Number::New(env, static_cast<double>(dstLength));
}
