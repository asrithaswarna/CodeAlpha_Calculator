        (() => {
            'use strict';

            // ---- DOM refs ----
            const displayExpr = document.getElementById('displayExpression');
            const displayResult = document.getElementById('displayResult');
            const historyContainer = document.getElementById('history');
            const openHistoryBtn = document.getElementById('openHistoryBtn');
            const closeHistoryBtn = document.getElementById('closeHistoryBtn');
            const clearHistoryBtn = document.getElementById('clearHistoryBtn');
            const historyOverlay = document.getElementById('historyOverlay');
            const copyResultBtn = document.getElementById('copyResultBtn');
            const themeToggle = document.getElementById('themeToggle');
            const toastContainer = document.getElementById('toastContainer');

            // ---- State ----
            let expression = '';
            let result = '0';
            let justEvaluated = false;
            let history = [];

            // ---- Constants ----
            const MAX_HISTORY = 50;
            const STORAGE_KEY = 'calcnova_history';
            const THEME_KEY = 'calcnova_theme';

            // ---- Load history ----
            function loadHistory() {
                try {
                    const stored = localStorage.getItem(STORAGE_KEY);
                    if (stored) {
                        const parsed = JSON.parse(stored);
                        if (Array.isArray(parsed)) {
                            history = parsed.slice(0, MAX_HISTORY);
                        }
                    }
                } catch (_) { /* ignore */ }
            }

            // ---- Save history ----
            function saveHistory() {
                try {
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
                } catch (_) { /* ignore */ }
            }

            // ---- Render history ----
            function renderHistory() {
                historyContainer.innerHTML = '';
                if (history.length === 0) {
                    const empty = document.createElement('div');
                    empty.className = 'history-empty';
                    empty.textContent = 'No history yet';
                    historyContainer.appendChild(empty);
                    return;
                }
                const reversed = [...history].reverse();
                for (const entry of reversed) {
                    const item = document.createElement('div');
                    item.className = 'history-item';
                    const exprSpan = document.createElement('span');
                    exprSpan.className = 'h-expr';
                    exprSpan.textContent = entry.expr + ' =';
                    const resultSpan = document.createElement('span');
                    resultSpan.className = 'h-result';
                    resultSpan.textContent = entry.result;
                    item.appendChild(exprSpan);
                    item.appendChild(resultSpan);
                    historyContainer.appendChild(item);
                }
            }

            // ---- Add history entry ----
            function addHistoryEntry(expr, res) {
                if (!expr || expr.trim() === '') return;
                history.push({ expr: expr.trim(), result: res });
                if (history.length > MAX_HISTORY) {
                    history = history.slice(-MAX_HISTORY);
                }
                saveHistory();
                renderHistory();
            }

            // ---- Clear history ----
            function clearHistory() {
                history = [];
                saveHistory();
                renderHistory();
                showToast('History cleared');
            }

            // ---- Toggle history ----
            function openHistory() {
                historyOverlay.classList.add('open');
                document.body.style.overflow = 'hidden';
            }

            function closeHistory() {
                historyOverlay.classList.remove('open');
                document.body.style.overflow = '';
            }

            // ---- Update display ----
            function updateDisplay() {
                displayExpr.textContent = expression || '';
                displayResult.textContent = result || '0';
                displayResult.classList.remove('pop');
                void displayResult.offsetWidth;
                displayResult.classList.add('pop');
            }

            // ---- Set result ----
            function setResult(val) {
                result = String(val);
                updateDisplay();
            }

            // ---- Set expression ----
            function setExpression(val) {
                expression = val;
                // Real-time preview
                if (expression && !expression.endsWith('+') && !expression.endsWith('−') &&
                    !expression.endsWith('×') && !expression.endsWith('÷') && !expression.endsWith('%') &&
                    !expression.endsWith('.')) {
                    try {
                        const preview = evaluatePreview(expression);
                        if (preview !== null && isFinite(preview)) {
                            const formatted = Number.isInteger(preview) ? String(preview) : String(parseFloat(preview
                            .toFixed(10)));
                            const finalPreview = parseFloat(formatted).toString();
                            if (finalPreview !== 'Error' && finalPreview !== '∞') {
                                const tempResult = result;
                                result = finalPreview;
                                updateDisplay();
                                result = tempResult;
                            }
                        }
                    } catch (_) { /* ignore */ }
                }
                updateDisplay();
            }

            // ---- Preview evaluation ----
            function evaluatePreview(expr) {
                if (!expr || expr.trim() === '') return null;
                let sanitized = expr
                    .replace(/×/g, '*')
                    .replace(/÷/g, '/')
                    .replace(/−/g, '-')
                    .replace(/–/g, '-');

                sanitized = sanitized.replace(/(\d+\.?\d*)%/g, (match, num) => {
                    return `(${num}/100)`;
                });
                if (sanitized.endsWith('%')) {
                    const num = sanitized.slice(0, -1);
                    if (num && !isNaN(parseFloat(num))) {
                        sanitized = `(${num}/100)`;
                    }
                }

                if (!sanitized || /^[\s+\-*/]+$/.test(sanitized)) return null;

                try {
                    const fn = new Function(`return (${sanitized})`);
                    const raw = fn();
                    if (typeof raw !== 'number' || !isFinite(raw)) return null;
                    return raw;
                } catch (_) {
                    return null;
                }
            }

            // ---- Evaluate ----
            function evaluate() {
                if (!expression || expression.trim() === '') {
                    setResult('0');
                    return;
                }

                let sanitized = expression
                    .replace(/×/g, '*')
                    .replace(/÷/g, '/')
                    .replace(/−/g, '-')
                    .replace(/–/g, '-');

                sanitized = sanitized.replace(/(\d+\.?\d*)%/g, (match, num) => {
                    return `(${num}/100)`;
                });
                if (sanitized.endsWith('%')) {
                    const num = sanitized.slice(0, -1);
                    if (num && !isNaN(parseFloat(num))) {
                        sanitized = `(${num}/100)`;
                    }
                }

                if (!sanitized || /^[\s+\-*/]+$/.test(sanitized)) {
                    setResult('0');
                    return;
                }

                try {
                    const fn = new Function(`return (${sanitized})`);
                    const raw = fn();
                    if (typeof raw !== 'number' || !isFinite(raw)) {
                        if (raw === Infinity || raw === -Infinity) {
                            setResult('∞');
                            showToast('Cannot divide by zero');
                            return;
                        }
                        setResult('Error');
                        return;
                    }
                    const formatted = Number.isInteger(raw) ? String(raw) : String(parseFloat(raw.toFixed(10)));
                    const finalResult = parseFloat(formatted).toString();
                    setResult(finalResult);
                    addHistoryEntry(expression, finalResult);
                    justEvaluated = true;
                } catch (_) {
                    setResult('Error');
                    showToast('Invalid expression');
                }
            }

            // ---- Handle button press ----
            function handleButton(value) {
                const operators = ['+', '−', '×', '÷', '%'];
                const numbers = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

                if (value === 'ac') {
                    setExpression('');
                    setResult('0');
                    justEvaluated = false;
                    return;
                }

                if (value === 'delete') {
                    if (expression.length > 0) {
                        setExpression(expression.slice(0, -1));
                        if (expression === '') {
                            setResult('0');
                        }
                    }
                    return;
                }

                if (value === '=') {
                    evaluate();
                    return;
                }

                if (value === '.') {
                    const parts = expression.split(/[\+\-×÷%]/);
                    const last = parts[parts.length - 1];
                    if (last.includes('.')) {
                        showToast('Already has decimal');
                        return;
                    }
                    const lastChar = expression.slice(-1);
                    if (expression === '' || operators.includes(lastChar)) {
                        appendToExpression('0.');
                        return;
                    }
                    appendToExpression('.');
                    return;
                }

                if (operators.includes(value)) {
                    const lastChar = expression.slice(-1);
                    if (expression === '' && value !== '−') {
                        showToast('Start with a number');
                        return;
                    }
                    if (operators.includes(lastChar)) {
                        setExpression(expression.slice(0, -1) + value);
                        return;
                    }
                    if (lastChar === '.') {
                        setExpression(expression.slice(0, -1) + value);
                        return;
                    }
                    appendToExpression(value);
                    return;
                }

                if (numbers.includes(value)) {
                    if (justEvaluated) {
                        setExpression(value);
                        setResult('0');
                        justEvaluated = false;
                        return;
                    }
                    if (expression === '0') {
                        setExpression(value);
                        return;
                    }
                    appendToExpression(value);
                    return;
                }

                if (value === '%') {
                    const lastChar = expression.slice(-1);
                    if (/\d/.test(lastChar)) {
                        appendToExpression('%');
                    } else {
                        showToast('Enter a number first');
                    }
                    return;
                }

                showToast('Unknown input');
            }

            // ---- Append to expression ----
            function appendToExpression(val) {
                if (justEvaluated) {
                    const operators = ['+', '−', '×', '÷', '%'];
                    if (operators.includes(val)) {
                        expression = result + val;
                    } else {
                        expression = val;
                    }
                    justEvaluated = false;
                } else {
                    expression += val;
                }
                if (expression.length === 2 && expression[0] === '0' && expression[1] !== '.') {
                    expression = expression[1];
                }
                setExpression(expression);
            }

            // ---- Keyboard ----
            function handleKeyboard(e) {
                const key = e.key;
                const controlKeys = ['Enter', 'Escape', 'Backspace', 'Delete'];
                if (controlKeys.includes(key) || /^[0-9]$/.test(key) || ['+', '-', '*', '/', '%', '.', '='].includes(key)) {
                    e.preventDefault();
                }

                if (/^[0-9]$/.test(key)) {
                    handleButton(key);
                    return;
                }

                switch (key) {
                    case '+':
                        handleButton('+');
                        break;
                    case '-':
                        handleButton('−');
                        break;
                    case '*':
                        handleButton('×');
                        break;
                    case '/':
                        handleButton('÷');
                        break;
                    case '%':
                        handleButton('%');
                        break;
                    case '.':
                        handleButton('.');
                        break;
                    case 'Enter':
                    case '=':
                        handleButton('=');
                        break;
                    case 'Escape':
                        handleButton('ac');
                        break;
                    case 'Backspace':
                        handleButton('delete');
                        break;
                    case 'Delete':
                        handleButton('ac');
                        break;
                    default:
                        if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
                            showToast(`Key "${key}" not supported`);
                        }
                        break;
                }
            }

            // ---- Ripple ----
            function createRipple(e, button) {
                const rect = button.getBoundingClientRect();
                const size = Math.max(rect.width, rect.height);
                const clientX = e.clientX || e.touches?.[0]?.clientX || rect.left + rect.width / 2;
                const clientY = e.clientY || e.touches?.[0]?.clientY || rect.top + rect.height / 2;
                const x = clientX - rect.left - size / 2;
                const y = clientY - rect.top - size / 2;

                const ripple = document.createElement('span');
                ripple.className = 'ripple';
                ripple.style.width = ripple.style.height = size + 'px';
                ripple.style.left = x + 'px';
                ripple.style.top = y + 'px';
                button.appendChild(ripple);

                ripple.addEventListener('animationend', () => {
                    ripple.remove();
                });
            }

            // ---- Toast ----
            function showToast(message) {
                const toast = document.createElement('div');
                toast.className = 'toast';
                toast.textContent = message;
                toastContainer.appendChild(toast);
                setTimeout(() => {
                    if (toast.parentNode) toast.remove();
                }, 3000);
            }

            // ---- Copy ----
            function copyResult() {
                const text = result || '0';
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(() => {
                        showToast('Copied: ' + text);
                    }).catch(() => {
                        fallbackCopy(text);
                    });
                } else {
                    fallbackCopy(text);
                }
            }

            function fallbackCopy(text) {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                ta.style.left = '-9999px';
                document.body.appendChild(ta);
                ta.select();
                try {
                    document.execCommand('copy');
                    showToast('Copied: ' + text);
                } catch (_) {
                    showToast('Failed to copy');
                }
                document.body.removeChild(ta);
            }

            // ---- Theme ----
            function toggleTheme() {
                const current = document.documentElement.getAttribute('data-theme');
                const next = current === 'dark' ? 'light' : 'dark';
                document.documentElement.setAttribute('data-theme', next);
                try {
                    localStorage.setItem(THEME_KEY, next);
                } catch (_) { /* ignore */ }
                const dot = themeToggle.querySelector('.dot');
                if (next === 'dark') {
                    dot.style.transform = 'translateX(20px)';
                } else {
                    dot.style.transform = 'translateX(0)';
                }
            }

            function loadTheme() {
                try {
                    const saved = localStorage.getItem(THEME_KEY);
                    if (saved === 'dark' || saved === 'light') {
                        document.documentElement.setAttribute('data-theme', saved);
                        const dot = themeToggle.querySelector('.dot');
                        if (saved === 'dark') {
                            dot.style.transform = 'translateX(20px)';
                        } else {
                            dot.style.transform = 'translateX(0)';
                        }
                        return;
                    }
                } catch (_) { /* ignore */ }
                if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                    document.documentElement.setAttribute('data-theme', 'dark');
                    const dot = themeToggle.querySelector('.dot');
                    dot.style.transform = 'translateX(20px)';
                } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                    const dot = themeToggle.querySelector('.dot');
                    dot.style.transform = 'translateX(0)';
                }
            }

            // ---- Init ----
            function init() {
                loadTheme();
                loadHistory();
                renderHistory();
                updateDisplay();

                document.querySelectorAll('.calc-btn').forEach((btn) => {
                    btn.addEventListener('click', (e) => {
                        createRipple(e, btn);
                        const val = btn.getAttribute('data-value');
                        handleButton(val);
                    });
                    btn.addEventListener('touchstart', () => {}, { passive: true });
                });

                openHistoryBtn.addEventListener('click', openHistory);
                closeHistoryBtn.addEventListener('click', closeHistory);
                historyOverlay.addEventListener('click', (e) => {
                    if (e.target === historyOverlay) closeHistory();
                });
                clearHistoryBtn.addEventListener('click', clearHistory);
                copyResultBtn.addEventListener('click', copyResult);
                themeToggle.addEventListener('click', toggleTheme);
                document.addEventListener('keydown', handleKeyboard);

                console.log('✨ CalcNova — Minimal & Vibrant');
                console.log('👤 by Swarna Asritha');
            }

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', init);
            } else {
                init();
            }

        })();