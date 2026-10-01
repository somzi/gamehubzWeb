const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const UI_FIELDS = new Set(['title', 'headerTitle', 'dialogTitle', 'buttonText', 'label', 'message', 'placeholder', 'alt', 'aria-label', 'rightIconLabel', 'tooltip', 'subtitle', 'description', 'hint', 'confirmText', 'cancelText', 'emptyText', 'text', 'caption', 'error', 'badge', 'helperText', 'question', 'answer']);
const TECHNICAL_FIELDS = new Set(['className', 'style', 'type', 'id', 'key', 'value', 'to', 'href', 'src', 'autoComplete', 'autoCapitalize', 'inputMode', 'pattern', 'accept', 'role', 'aria-current', 'target', 'rel', 'variant', 'size', 'color', 'path', 'status', 'iconClass', 'valueClass', 'dotClass', 'transform', 'strokeLinecap', 'badgeTone']);
const INVARIANT = new Set(['BO', 'VS', 'vs', 'Ctrl / ⌘ K', 'CSV', 'EUR', 'USD', 'StarPass', 'FCP', 'TikTok', 'Instagram', 'YouTube', 'Facebook', 'Telegram', 'Twitch', 'Kick', 'Discord', 'X (Twitter)', 'GameHubz', 'Srpski', 'English', 'Español', 'Deutsch', 'Français', 'Português', 'Italiano', 'Türkçe', 'Polski', 'W', 'D', 'L']);

function files(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]);
}

function audit(root = 'src') {
    const rows = [];
    for (const file of files(root).filter(file => /\.(ts|tsx)$/.test(file) && !file.includes(`${path.sep}i18n${path.sep}`) && !file.endsWith('navItems.ts'))) {
        const source = fs.readFileSync(file, 'utf8');
        const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
        function visit(node) {
            if (ts.isJsxText(node) || ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
                const text = ts.isJsxText(node) ? node.text.replace(/\s+/g, ' ').trim() : ts.isTemplateExpression(node) ? node.head.text + node.templateSpans.map((span, i) => `{{v${i}}}` + span.literal.text).join('') : node.text;
                let ancestor = node.parent;
                let attribute = '', call = '', inJsx = false, technical = false;
                while (ancestor && !ts.isStatement(ancestor)) {
                    if (ts.isJsxAttribute(ancestor)) { attribute = ancestor.name.getText(ast); technical = TECHNICAL_FIELDS.has(attribute); break; }
                    if (ts.isCallExpression(ancestor) || ts.isNewExpression(ancestor)) { call = ancestor.expression.getText(ast); break; }
                    if (ts.isJsxExpression(ancestor)) inJsx = true;
                    ancestor = ancestor.parent;
                }
                const parent = node.parent;
                const field = ts.isPropertyAssignment(parent) ? parent.name.getText(ast) : '';
                const skipped = technical || TECHNICAL_FIELDS.has(field) || ['MMM d', '&nbsp;', '· Bo', 'video', 'alert', 'error', 'success', 'ok', 'warning', 'pending', 'AggregateScore', 'MatchWins', 'SP', 'EU', 'NA', 'SA', 'AFR', 'OCE'].includes(text) || /^(?:console\.|t$|t\w?$|i18n\.t$|.*\.t$|cn$|navigate$|authenticatedFetch$|useTranslation$|useState$|formatDate$)/.test(call) || /\.(?:querySelector(?:All)?|matches)$/.test(call)
                    || ts.isImportDeclaration(parent) || ts.isLiteralTypeNode(parent) || ts.isElementAccessExpression(parent)
                    || ts.isBinaryExpression(parent) && ![ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(parent.operatorToken.kind)
                    || /(?:^|\s)(?:flex|grid|relative|absolute|block|hidden|inline-flex|items-|justify-|text-|bg-|border-|rounded-|px-|py-|w-|h-|mt-|mb-|min-|max-|font-|transition-|shrink-|gap-|leading-|opacity-|hover:|focus:|focus-visible:|md:|sm:|lg:|cursor-|pointer-|overflow-)/.test(text)
                    || INVARIANT.has(text) || /^https?:|^linear-gradient|^rgba?\(|^Inter,|^useAuth|^execCommand|^[A-Z_]+.*failed:|^Failed to (fetch|cancel|delete)|^Country fetch|^MATCH_CHAT_MUTED|^No (body|response body|authorize)|^not found$|^does not exist$|^already own$|^forgot password token$|^group $|^info$/.test(text);
                const likely = ts.isJsxText(node) || UI_FIELDS.has(attribute) || UI_FIELDS.has(field)
                    || inJsx && !technical
                    || ['useDocumentTitle', 'showResult', 'showError', 'showSuccess', 'setError', 'Error', 'setNotice', 'setValidationError', 'alert', 'confirm'].includes(call)
                    || ts.isReturnStatement(parent) && /^[A-Z]/.test(text)
                    || ts.isTemplateExpression(node) && !attribute && !field && node.templateSpans.some(span => / [a-zA-Z]{3}/.test(span.literal.text))
                    || ts.isTemplateExpression(node) && !attribute && !field && /^[A-Z][a-z]+(?: [a-zA-Z]+){1}/.test(node.head.text)
                    || !attribute && !field && text.includes(' ') && /[a-zA-Z]{3}/.test(text) && !/[{};=<>]|^\[|^Error (fetching|loading|updating)|failed:/.test(text);
                if (!skipped && likely && /[a-zA-Z]{2}/.test(text) && !/^#[a-f\d]+$|^\d|^[.\/]/i.test(text)) rows.push({ file: file.replaceAll('\\', '/'), start: node.getStart(ast), end: node.end, text, kind: ts.SyntaxKind[node.kind], line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1, context: attribute || field || call });
            }
            ts.forEachChild(node, visit);
        }
        visit(ast);
    }
    return rows;
}

module.exports = { audit };
if (require.main === module) {
    const rows = audit();
    console.log(JSON.stringify(rows, null, 2));
    process.exitCode = rows.length ? 1 : 0;
}
