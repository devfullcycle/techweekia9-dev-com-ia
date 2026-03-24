// Patches Node CJS resolver to map .js imports to .ts files (needed for ts-node with nodenext)
const Module = require('module');
const _resolveFilename = Module._resolveFilename;

Module._resolveFilename = function (request, parent, isMain, options) {
  if (request.endsWith('.js') && parent) {
    try {
      const tsRequest = request.replace(/\.js$/, '.ts');
      return _resolveFilename.call(this, tsRequest, parent, isMain, options);
    } catch {
      // fall through to original resolution
    }
  }
  return _resolveFilename.call(this, request, parent, isMain, options);
};
