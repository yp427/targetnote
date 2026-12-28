// Loads source files into Node for tests that need no browser: loadSrc('core/util', 'core/theory') returns CT.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
module.exports = (...names) => {
  const code = names.map(n => fs.readFileSync(path.join(__dirname, '../../src', n + '.js'), 'utf8')).join('\n');
  return vm.runInThisContext(`(() => { ${code}\nreturn CT; })()`);
};
