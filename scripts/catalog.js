const fs = require('node:fs');
const data = require('../data/tours.json');
fs.writeFileSync(require.resolve('../js/catalog.js'), '// Generated from data/tours.json for file previews. Run node scripts/catalog.js after editing.\nwindow.wilCatalog = ' + JSON.stringify(data) + ';\n');
