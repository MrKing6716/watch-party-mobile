const fs = require('node:fs');
const vm = require('node:vm');

const bindings = (list) => list.split(',').map(item => item.trim()).filter(Boolean).map(item => {
  const [from, to] = item.split(/\s+as\s+/);
  return { from, to: to || from };
});

function toCommonJs(source) {
  const names = [];
  const code = source
    .replace(/^export \{([^}]*)\} from '([^']+)';$/gm, (_, list, mod) => '{ const __r = require(\'' + mod + '\'); ' + bindings(list).map(b => 'exports.' + b.to + ' = __r.' + b.from + ';').join(' ') + ' }')
    .replace(/^import \* as (\w+) from '([^']+)';$/gm, (_, name, mod) => 'const ' + name + ' = require(\'' + mod + '\');')
    .replace(/^import (\w+), \{([^}]*)\} from '([^']+)';$/gm, (_, def, list, mod) => 'const __m_' + def + ' = require(\'' + mod + '\'); const ' + def + ' = __default(__m_' + def + '); const { ' + bindings(list).map(b => b.from + ': ' + b.to).join(', ') + ' } = __m_' + def + ';')
    .replace(/^import \{([^}]*)\} from '([^']+)';$/gm, (_, list, mod) => 'const { ' + bindings(list).map(b => b.from + ': ' + b.to).join(', ') + ' } = require(\'' + mod + '\');')
    .replace(/^import (\w+) from '([^']+)';$/gm, (_, name, mod) => 'const ' + name + ' = __default(require(\'' + mod + '\'));')
    .replace(/^export (async function|function|class|const|let) (\w+)/gm, (_, kind, name) => { names.push(name); return kind + ' ' + name; })
    .replace(/^export default /gm, 'exports.default = ');
  if (/^\s*(import|export)\b/m.test(code)) throw new Error('Unsupported module syntax');
  return 'const __default = (m) => (m && m.__esModule ? m.default : m && m.default !== undefined ? m.default : m);\n' + code + '\n' + names.map(n => 'exports.' + n + ' = ' + n + ';').join('\n');
}

function loadEsm(file, context) {
  const exports = {};
  context.exports = exports;
  if (!context.require) context.require = () => { throw new Error('require is not mocked'); };
  vm.runInNewContext(toCommonJs(fs.readFileSync(file, 'utf8')), context);
  return exports;
}

module.exports = { loadEsm, toCommonJs };
