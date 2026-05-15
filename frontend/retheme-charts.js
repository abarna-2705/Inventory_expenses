const fs = require('fs');
let content = fs.readFileSync('p:/Ninja/Inventory_management/frontend/src/pages/Analytics.js', 'utf8');

// Replace chart color arrays with cohesive blue variants
content = content.replace(/backgroundColor: \['#8093e9',\s*'#a06fd1',\s*'#fbc2eb',\s*'#a1c4fd',\s*'#c2e9fb'\]/gs, "backgroundColor: ['#2563EB', '#3b82f6', '#0ea5e9', '#60a5fa', '#bfdbfe']");
content = content.replace(/backgroundColor: \['#4facfe',\s*'#43e97b',\s*'#fa709a',\s*'#fbc2eb',\s*'#a18cd1',\]/gs, "backgroundColor: ['#2563EB', '#3b82f6', '#0ea5e9', '#60a5fa', '#bfdbfe']");
content = content.replace(/backgroundColor: \['#4facfe',\]/gs, "backgroundColor: ['#2563EB'],");
content = content.replace(/backgroundColor: \['#347ab8'\],/g, "backgroundColor: ['#2563EB'],");
content = content.replace(/backgroundColor: \['#4facfe', '#a18cd1', '#fa709a', '#fbc2eb'\],/g, "backgroundColor: ['#2563EB', '#3b82f6', '#0ea5e9', '#bfdbfe'],");
content = content.replace(/backgroundColor: '#4facfe', \/\/ blue/g, "backgroundColor: '#2563EB',");
content = content.replace(/backgroundColor: '#fa709a',/g, "backgroundColor: '#2563EB',");

// Replace hardcoded stroke / stop / fill blues to primary blue #2563EB
content = content.replace(/stopColor="#1976d2"/g, 'stopColor="#2563EB"');
content = content.replace(/stroke="#1976d2"/g, 'stroke="#2563EB"');
content = content.replace(/fill="#1976d2"/g, 'fill="#2563EB"');

fs.writeFileSync('p:/Ninja/Inventory_management/frontend/src/pages/Analytics.js', content, 'utf8');
console.log('Update Charts Success');
