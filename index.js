const binding = require("pkg-prebuilds")(
  __dirname,
  require("./binding-options")
);

// Copy exports so that we can customize them on the JS side without
// overwriting the binding itself.
Object.keys(binding).forEach(function (key) {
  module.exports[key] = binding[key];
});

// Convenience wrapper for Buffer slicing.
module.exports.compressSync = function (buffer, optionalOutBuffer, options) {
  var out = binding.compressSync(buffer, optionalOutBuffer, options);
  return out.data.slice(0, out.size);
};

// Convenience wrapper for Buffer slicing.
// async so that validation errors reject rather than throw synchronously.
module.exports.compress = async function (a, b, c) {
  const out = await binding.compress(a, b, c);
  return out.data.slice(0, out.size);
};

// Convenience wrapper for Buffer slicing.
module.exports.decompressSync = function (buffer, optionalOutBuffer, options) {
  var out = binding.decompressSync(buffer, optionalOutBuffer, options);
  out.data = out.data.slice(0, out.size);
  return out;
};

// Convenience wrapper for Buffer slicing.
// async so that validation errors reject rather than throw synchronously.
module.exports.decompress = async function (a, b, c) {
  const out = await binding.decompress(a, b, c);
  out.data = out.data.slice(0, out.size);
  return out;
};
