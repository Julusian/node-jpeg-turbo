const { markAsUntransferable } = require("node:worker_threads");
const binding = require("pkg-prebuilds")(
  __dirname,
  require("./binding-options")
);

// The async functions use the buffers directly from a worker thread, so they must not be detached (which frees the
// memory) until the work is complete. There is no way to undo this, so the buffers become permanently untransferable.
// Node already does the same to the pool that small Buffers are allocated from.
function lockBuffer(buffer) {
  // Leave it to the binding to report invalid arguments
  if (!ArrayBuffer.isView(buffer)) return;

  const arrayBuffer = buffer.buffer;
  // These can't be detached, and can only grow
  if (typeof SharedArrayBuffer !== "undefined" && arrayBuffer instanceof SharedArrayBuffer) return;

  // A resizable ArrayBuffer could be shrunk while the worker is running, and that can't be prevented
  if (arrayBuffer.resizable) {
    throw new TypeError("Buffers backed by a resizable ArrayBuffer are not supported by the async functions");
  }

  markAsUntransferable(arrayBuffer);
}

// Copy exports so that we can customize them on the JS side without
// overwriting the binding itself.
Object.keys(binding).forEach(function (key) {
  module.exports[key] = binding[key];
});

// Convenience wrapper for Buffer slicing.
module.exports.compressSync = function (buffer, optionalOutBuffer, options) {
  var out = binding.compressSync(buffer, optionalOutBuffer, options);
  return out.data.subarray(0, out.size);
};

// Convenience wrapper for Buffer slicing.
// async so that validation errors reject rather than throw synchronously.
module.exports.compress = async function (a, b, c) {
  lockBuffer(a);
  lockBuffer(b);
  const out = await binding.compress(a, b, c);
  return out.data.subarray(0, out.size);
};

// Convenience wrapper for Buffer slicing.
module.exports.decompressSync = function (buffer, optionalOutBuffer, options) {
  var out = binding.decompressSync(buffer, optionalOutBuffer, options);
  out.data = out.data.subarray(0, out.size);
  return out;
};

// Convenience wrapper for Buffer slicing.
// async so that validation errors reject rather than throw synchronously.
module.exports.decompress = async function (a, b, c) {
  lockBuffer(a);
  lockBuffer(b);
  const out = await binding.decompress(a, b, c);
  out.data = out.data.subarray(0, out.size);
  return out;
};
