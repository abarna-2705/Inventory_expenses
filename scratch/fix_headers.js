const fs = require('fs');
const path = require('path');

const pagesDir = 'd:\\UpdatedInventory\\frontend\\src\\pages';

const files = fs.readdirSync(pagesDir).filter(f => f.endsWith('.js'));

let changedFiles = [];

files.forEach(file => {
    const filePath = path.join(pagesDir, file);
    let content = fs.readFileSync(filePath, 'utf8');

    let originalContent = content;

    // Pattern 1: TableHead followed by TableRow with the gradient directly or in sx.
    // For Quote Details and Main Tables where it was like:
    // <TableRow sx={{ background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)', ... }}>
    const regex1 = /<TableHead>\s*<TableRow\s+sx=\{\{\s*background:\s*'linear-gradient\(90deg, #1e40af 0%, #3b82f6 100%\)'[^}]*\}\}>/g;
    content = content.replace(regex1, `<TableHead sx={{
    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
}}>
    <TableRow>`);

    // Pattern 2: The complex formatted items table
    /*
    <TableHead>
        <TableRow sx={{
            background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
            '& .MuiTableCell-root': {
                color: 'white',
                fontWeight: 700,
                backgroundColor: 'transparent'
            }
        }}>
    */
    const regex2 = /<TableHead>\s*<TableRow\s+sx=\{\{\s*background:\s*'linear-gradient\(90deg, #1e40af 0%, #3b82f6 100%\)',\s*'&\s*\.MuiTableCell-root':\s*\{\s*color:\s*'white',\s*fontWeight:\s*700,\s*backgroundColor:\s*'transparent'\s*\}\s*\}\}>/g;
    content = content.replace(regex2, `<TableHead sx={{
    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
}}>
    <TableRow>`);
    
    // Pattern 3: Similar, but with single quotes or different formatting that the user might have used.
    const regex3 = /<TableRow sx=\{\{ background: 'linear-gradient\(90deg, #1e40af 0%, #3b82f6 100%\)', '& th': \{ backgroundColor: '[^']*' \} \}\}>/g;
    content = content.replace(regex3, (match) => {
        // Here we just fix the ones we just added in Quote tables without touching TableHead because we already fixed TableHead in my manual edit?
        // Wait, my manual edits in PurchaseOrderApproval.js applied exactly:
        // <TableRow sx={{ background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)', '& th': { backgroundColor: 'transparent' } }}>
        // Let's replace the preceding <TableHead> as well if possible.
        return match; 
    });
    
    const regex4 = /<TableHead>\s*<TableRow sx=\{\{\s*background:\s*'linear-gradient\(90deg, #1e40af 0%, #3b82f6 100%\)',\s*'&\s*th':\s*\{\s*backgroundColor:\s*'[^']*'\s*\}\s*\}\}>/g;
    content = content.replace(regex4, `<TableHead sx={{
    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
}}>
    <TableRow>`);

    // Just in case there are still any TableRows left with the gradient, we do a fallback:
    // But we MUST move it to TableHead! So we should match <TableHead> \n <TableRow ... >
    const regexFallback = /<TableHead>\s*<TableRow\s+sx=\{\{((?:[^{}]|(?:\{[^{}]*\}))*linear-gradient(?:[^{}]|(?:\{[^{}]*\}))*)\}\}>/g;
    content = content.replace(regexFallback, (fullMatch, sxContent) => {
        return `<TableHead sx={{
    background: 'linear-gradient(90deg, #1e40af 0%, #3b82f6 100%)',
    '& th': { color: 'white !important', fontWeight: '700 !important', backgroundColor: 'transparent !important' }
}}>
    <TableRow>`;
    });

    if (content !== originalContent) {
        fs.writeFileSync(filePath, content, 'utf8');
        changedFiles.push(file);
    }
});

console.log("Files transformed:", changedFiles);
