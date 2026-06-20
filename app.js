/**
 * N-Queens Solver — Application Controller
 * Handles UI interactions, animations, constraint editing, and 3D chessboard visualization.
 */

// ============================================
// Utility — safe text escaping
// ============================================

/**
 * Escape HTML special characters to prevent DOM-based XSS
 * when inserting user-influenced strings via innerHTML.
 */
function escapeHTML(str) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(String(str)));
    return div.innerHTML;
}

// ============================================
// Global State
// ============================================
let solver = null;
let boardSize = 8;
let animationSpeed = 5;
let animationTimer = null;
let isAnimating = false;
let allSolutions = [];
let currentSolutionIndex = 0;
let logStartTime = Date.now();

// Constraint editing state
let editMode = 'none'; // 'none' | 'fixed' | 'forbid' | 'region'
let fixedQueens = [];
let forbiddenCells = [];
let regionRestriction = null;
let regionStart = null; // For region selection (first click)

// ============================================
// Initialization
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initParticles();
    initSliders();
    createBoard(boardSize);
    setupNavHighlighting();
    initBoardDrag();
    bindEventListeners();
});

/**
 * Bind all UI event listeners (replaces inline onclick handlers)
 */
function bindEventListeners() {
    document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    document.getElementById('solveBtn').addEventListener('click', startSolving);
    document.getElementById('stepBtn').addEventListener('click', stepSolving);
    document.getElementById('allSolutionsBtn').addEventListener('click', findAllSolutions);
    document.getElementById('resetBtn').addEventListener('click', resetBoard);
    document.getElementById('prevSolBtn').addEventListener('click', showPrevSolution);
    document.getElementById('nextSolBtn').addEventListener('click', showNextSolution);
    document.getElementById('clearConstraintsBtn').addEventListener('click', clearAllConstraints);

    document.querySelectorAll('.mode-btn[data-mode]').forEach(btn => {
        btn.addEventListener('click', () => setEditMode(btn.dataset.mode));
    });

    document.querySelectorAll('.preset-btn[data-preset]').forEach(btn => {
        btn.addEventListener('click', () => loadPreset(btn.dataset.preset));
    });
}

/**
 * Create animated background particles
 */
function initParticles() {
    const container = document.getElementById('bgParticles');
    if (!container) {
        console.warn('initParticles: #bgParticles element not found');
        return;
    }
    const colors = ['#a78bfa', '#7c3aed', '#ec4899', '#22d3ee', '#34d399'];

    for (let i = 0; i < 25; i++) {
        const particle = document.createElement('div');
        particle.className = 'particle';
        const size = Math.random() * 6 + 2;
        const color = colors[Math.floor(Math.random() * colors.length)];
        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            background: ${color};
            left: ${Math.random() * 100}%;
            animation-duration: ${Math.random() * 20 + 15}s;
            animation-delay: ${Math.random() * 10}s;
        `;
        container.appendChild(particle);
    }
}

/**
 * Initialize slider controls
 */
function initSliders() {
    const sizeSlider = document.getElementById('boardSize');
    const sizeValue = document.getElementById('boardSizeValue');
    const speedSlider = document.getElementById('speed');
    const speedValue = document.getElementById('speedValue');

    if (!sizeSlider || !sizeValue) {
        console.warn('initSliders: board size slider elements not found');
    } else {
        sizeSlider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            if (isNaN(val) || val < 4 || val > 12) return;
            boardSize = val;
            sizeValue.textContent = boardSize;
            resetBoard();
        });
    }

    if (!speedSlider || !speedValue) {
        console.warn('initSliders: speed slider elements not found');
    } else {
        speedSlider.addEventListener('input', (e) => {
            const val = parseInt(e.target.value, 10);
            if (isNaN(val) || val < 1 || val > 10) return;
            animationSpeed = val;
            speedValue.textContent = animationSpeed + 'x';
        });
    }
}

/**
 * Highlight active navigation link on scroll
 */
function setupNavHighlighting() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-link');

    window.addEventListener('scroll', () => {
        let current = '';
        sections.forEach(section => {
            const sectionTop = section.offsetTop - 150;
            if (window.scrollY >= sectionTop) {
                current = section.getAttribute('id');
            }
        });

        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === '#' + current) {
                link.classList.add('active');
            }
        });
    });
}

// ============================================
// Theme Toggle (Dark / Light Mode)
// ============================================

function initTheme() {
    const saved = localStorage.getItem('nqueens-theme');
    if (saved === 'dark' || saved === 'light') {
        document.documentElement.setAttribute('data-theme', saved);
    } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    }
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('nqueens-theme', next);
}

// ============================================
// Edit Mode — Constraint Interaction
// ============================================

/**
 * Set the current board editing mode
 */
function setEditMode(mode) {
    editMode = mode;

    // Update UI buttons
    document.querySelectorAll('.mode-btn').forEach(btn => btn.classList.remove('active'));
    const activeBtn = document.getElementById('mode' + mode.charAt(0).toUpperCase() + mode.slice(1));
    if (activeBtn) activeBtn.classList.add('active');

    // Reset region selection state
    if (mode !== 'region') {
        regionStart = null;
    }

    // Update cell clickability
    const cells = document.querySelectorAll('.cell');
    cells.forEach(cell => {
        if (mode === 'none') {
            cell.classList.remove('clickable');
        } else {
            cell.classList.add('clickable');
        }
    });

    // Update status message
    const messages = {
        'none': 'View mode — drag to rotate board',
        'fixed': 'Click cells to place/remove fixed queens',
        'forbid': 'Click cells to mark/unmark forbidden cells',
        'region': regionStart ? 'Click second corner to define region' : 'Click first corner to start region selection'
    };
    setStatus(messages[mode] || 'Ready', 'ready');

    addLog(`Edit mode: ${mode}`, 'info');
}

/**
 * Handle cell click based on current edit mode
 */
function handleCellClick(row, col) {
    if (editMode === 'none' || isAnimating) return;

    switch (editMode) {
        case 'fixed':
            toggleFixedQueen(row, col);
            break;
        case 'forbid':
            toggleForbiddenCell(row, col);
            break;
        case 'region':
            handleRegionClick(row, col);
            break;
    }

    updateConstraintsUI();
    refreshBoardConstraints();
}

/**
 * Toggle a fixed queen at the given position
 */
function toggleFixedQueen(row, col) {
    // Don't allow on forbidden cells
    if (forbiddenCells.some(c => c.row === row && c.col === col)) return;

    const idx = fixedQueens.findIndex(q => q.row === row && q.col === col);
    if (idx >= 0) {
        fixedQueens.splice(idx, 1);
        addLog(`Removed fixed queen at (${row + 1}, ${col + 1})`, 'backtrack');
    } else {
        // Check if this conflicts with other fixed queens
        const conflicts = fixedQueens.some(q =>
            q.row === row || q.col === col ||
            Math.abs(q.row - row) === Math.abs(q.col - col)
        );
        if (conflicts) {
            addLog(`⚠ Can't place: conflicts with existing fixed queen`, 'backtrack');
            setStatus('Fixed queens must not attack each other!', 'error');
            setTimeout(() => setStatus('Click cells to place/remove fixed queens', 'ready'), 2000);
            return;
        }
        fixedQueens.push({ row, col });
        addLog(`Fixed queen placed at (${row + 1}, ${col + 1})`, 'fixed');
    }
}

/**
 * Toggle a forbidden cell
 */
function toggleForbiddenCell(row, col) {
    // Don't allow on fixed queen cells
    if (fixedQueens.some(q => q.row === row && q.col === col)) return;

    const idx = forbiddenCells.findIndex(c => c.row === row && c.col === col);
    if (idx >= 0) {
        forbiddenCells.splice(idx, 1);
        addLog(`Unmarked forbidden cell at (${row + 1}, ${col + 1})`, 'info');
    } else {
        forbiddenCells.push({ row, col });
        addLog(`Forbidden cell at (${row + 1}, ${col + 1})`, 'backtrack');
    }
}

/**
 * Handle region selection (two-click to define rectangle)
 */
function handleRegionClick(row, col) {
    if (!regionStart) {
        regionStart = { row, col };
        setStatus(`Region corner 1 set at (${row + 1}, ${col + 1}). Click second corner.`, 'solving');
        addLog(`Region corner 1: (${row + 1}, ${col + 1})`, 'info');
    } else {
        const r1 = Math.min(regionStart.row, row);
        const c1 = Math.min(regionStart.col, col);
        const r2 = Math.max(regionStart.row, row);
        const c2 = Math.max(regionStart.col, col);

        regionRestriction = { r1, c1, r2, c2 };
        regionStart = null;

        addLog(`Region set: (${r1 + 1},${c1 + 1}) to (${r2 + 1},${c2 + 1})`, 'fixed');
        setStatus(`Region defined: rows ${r1 + 1}-${r2 + 1}, cols ${c1 + 1}-${c2 + 1}`, 'ready');
    }
}

/**
 * Refresh the board to show current constraints
 */
function refreshBoardConstraints() {
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            const cell = document.getElementById(`cell-${row}-${col}`);
            if (!cell) continue;

            // Reset to base state
            cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
            if (editMode !== 'none') cell.classList.add('clickable');

            // Remove old queen pieces
            const oldQueen = cell.querySelector('.queen-3d');
            if (oldQueen) oldQueen.remove();

            // Apply constraint visuals
            if (fixedQueens.some(q => q.row === row && q.col === col)) {
                cell.classList.add('fixed-queen');
                const queen = create3DQueen();
                const cellTop = cell.querySelector('.cell-top');
                if (cellTop) cellTop.appendChild(queen);
            }

            if (forbiddenCells.some(c => c.row === row && c.col === col)) {
                cell.classList.add('forbidden');
            }

            if (regionRestriction) {
                const r = regionRestriction;
                if (row >= r.r1 && row <= r.r2 && col >= r.c1 && col <= r.c2) {
                    cell.classList.add('in-region');
                }
            }
        }
    }
}

/**
 * Create a constraint tag element safely (no innerHTML)
 */
function createConstraintTag(typeClass, icon, text, constraintType, index) {
    const tag = document.createElement('div');
    tag.className = `constraint-tag ${typeClass}`;

    const iconSpan = document.createElement('span');
    iconSpan.className = 'tag-icon';
    iconSpan.textContent = icon;

    const textSpan = document.createElement('span');
    textSpan.className = 'tag-text';
    textSpan.textContent = text;

    const removeBtn = document.createElement('button');
    removeBtn.className = 'tag-remove';
    removeBtn.textContent = '\u2715';
    removeBtn.addEventListener('click', () => removeConstraint(constraintType, index));

    tag.appendChild(iconSpan);
    tag.appendChild(textSpan);
    tag.appendChild(removeBtn);
    return tag;
}

/**
 * Update the constraints panel UI
 */
function updateConstraintsUI() {
    const list = document.getElementById('constraintsList');
    const clearBtn = document.getElementById('clearConstraintsBtn');
    if (!list) return;
    const hasConstraints = fixedQueens.length > 0 || forbiddenCells.length > 0 || regionRestriction;

    if (!hasConstraints) {
        list.innerHTML = `
            <div class="constraint-empty">
                <span class="constraint-empty-icon">✨</span>
                <p>No constraints set. Use edit modes to add constraints to the board.</p>
            </div>
        `;
        clearBtn.style.display = 'none';
        return;
    }

    list.innerHTML = '';

    // Fixed queens
    fixedQueens.forEach((q, i) => {
        const tag = createConstraintTag(
            'type-fixed', '♛',
            `Fixed queen at (${q.row + 1}, ${q.col + 1})`,
            'fixed', i
        );
        list.appendChild(tag);
    });

    // Forbidden cells
    forbiddenCells.forEach((c, i) => {
        const tag = createConstraintTag(
            'type-forbidden', '🚫',
            `Forbidden (${c.row + 1}, ${c.col + 1})`,
            'forbidden', i
        );
        list.appendChild(tag);
    });

    // Region
    if (regionRestriction) {
        const r = regionRestriction;
        const tag = createConstraintTag(
            'type-region', '▣',
            `Region: (${r.r1 + 1},${r.c1 + 1}) → (${r.r2 + 1},${r.c2 + 1})`,
            'region', 0
        );
        list.appendChild(tag);
    }

    clearBtn.style.display = 'block';
}

/**
 * Remove a specific constraint
 */
function removeConstraint(type, index) {
    switch (type) {
        case 'fixed':
            fixedQueens.splice(index, 1);
            break;
        case 'forbidden':
            forbiddenCells.splice(index, 1);
            break;
        case 'region':
            regionRestriction = null;
            break;
    }
    updateConstraintsUI();
    refreshBoardConstraints();
    addLog(`Removed ${type} constraint`, 'info');
}

/**
 * Clear all constraints
 */
function clearAllConstraints() {
    fixedQueens = [];
    forbiddenCells = [];
    regionRestriction = null;
    regionStart = null;
    updateConstraintsUI();
    refreshBoardConstraints();
    addLog('All constraints cleared', 'info');
    setStatus('All constraints cleared', 'ready');
}

/**
 * Helper: add a forbidden cell if it doesn't already exist and isn't a fixed queen
 */
function addForbiddenIfNew(row, col) {
    const alreadyForbidden = forbiddenCells.some(c => c.row === row && c.col === col);
    const isFixed = fixedQueens.some(q => q.row === row && q.col === col);
    if (!alreadyForbidden && !isFixed) {
        forbiddenCells.push({ row, col });
    }
}

/**
 * Helper: add a fixed queen if it doesn't conflict with existing ones
 * Returns true on success, false if conflict
 */
function addFixedIfValid(row, col) {
    // Already placed here
    if (fixedQueens.some(q => q.row === row && q.col === col)) return true;
    // Sits on a forbidden cell — remove the forbidden entry first
    const forbidIdx = forbiddenCells.findIndex(c => c.row === row && c.col === col);
    if (forbidIdx >= 0) forbiddenCells.splice(forbidIdx, 1);
    // Conflict check
    const conflicts = fixedQueens.some(q =>
        q.row === row || q.col === col ||
        Math.abs(q.row - row) === Math.abs(q.col - col)
    );
    if (conflicts) return false;
    fixedQueens.push({ row, col });
    return true;
}

/**
 * Load a preset constraint scenario.
 * Presets MERGE with existing constraints so you can combine multiple presets
 * (e.g. Corner Forbidden + Center Queen + Diagonal Block all at once).
 */
function loadPreset(preset) {
    switch (preset) {
        case 'corners':
            addForbiddenIfNew(0, 0);
            addForbiddenIfNew(0, boardSize - 1);
            addForbiddenIfNew(boardSize - 1, 0);
            addForbiddenIfNew(boardSize - 1, boardSize - 1);
            addLog('+ Preset: Corner Forbidden — all 4 corners blocked', 'fixed');
            break;

        case 'center-queen': {
            const center = Math.floor(boardSize / 2);
            if (addFixedIfValid(center, center)) {
                addLog(`+ Preset: Center Queen — fixed at (${center + 1}, ${center + 1})`, 'fixed');
            } else {
                addLog(`⚠ Center Queen conflicts with an existing fixed queen`, 'backtrack');
                setStatus('Preset conflicts with existing constraints!', 'error');
                setTimeout(() => setStatus('Ready', 'ready'), 2000);
                return;
            }
            break;
        }

        case 'diagonal-block':
            for (let i = 0; i < boardSize; i++) {
                addForbiddenIfNew(i, i);
            }
            addLog('+ Preset: Diagonal Block — main diagonal forbidden', 'fixed');
            break;

        case 'quadrant': {
            const half = Math.ceil(boardSize / 2);
            regionRestriction = { r1: 0, c1: 0, r2: half - 1, c2: half - 1 };
            addLog(`+ Preset: Quadrant Lock — region (1,1) to (${half},${half})`, 'fixed');
            break;
        }
    }

    updateConstraintsUI();
    refreshBoardConstraints();

    // Build a summary of all active constraints
    const parts = [];
    if (fixedQueens.length > 0) parts.push(`${fixedQueens.length} fixed`);
    if (forbiddenCells.length > 0) parts.push(`${forbiddenCells.length} forbidden`);
    if (regionRestriction) parts.push('region');
    setStatus(`Constraints: ${parts.join(' + ')}. Click Solve!`, 'ready');
}

// ============================================
// 3D Chessboard Rendering
// ============================================

let baseRotX = 55;
let baseRotZ = -45;
let dragOffsetX = 0;
let dragOffsetZ = 0;

/**
 * Create the NxN 3D isometric chessboard grid
 */
function createBoard(n) {
    const board = document.getElementById('chessboard');
    if (!board) {
        console.error('createBoard: #chessboard element not found');
        return;
    }
    board.innerHTML = '';

    const maxBoardSize = Math.min(440, window.innerWidth - 160);
    const cellSize = Math.floor(maxBoardSize / n);

    board.style.gridTemplateColumns = `repeat(${n}, ${cellSize}px)`;
    board.style.gridTemplateRows = `repeat(${n}, ${cellSize}px)`;
    board.style.transform = `rotateX(${baseRotX + dragOffsetX}deg) rotateZ(${baseRotZ + dragOffsetZ}deg)`;

    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            const cell = document.createElement('div');
            cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
            if (editMode !== 'none') cell.classList.add('clickable');
            cell.id = `cell-${row}-${col}`;
            cell.dataset.row = row;
            cell.dataset.col = col;

            // Click handler for constraint editing
            cell.addEventListener('click', () => handleCellClick(row, col));

            // Top face
            const top = document.createElement('div');
            top.className = 'cell-top';
            cell.appendChild(top);

            // Right side face
            const right = document.createElement('div');
            right.className = 'cell-right';
            cell.appendChild(right);

            // Front (bottom) side face
            const front = document.createElement('div');
            front.className = 'cell-front';
            cell.appendChild(front);

            // Adjust font size for larger boards
            const fontSize = n <= 6 ? 1.8 : n <= 8 ? 1.5 : Math.max(0.9, 2.4 - n * 0.13);
            cell.style.fontSize = `${fontSize}rem`;

            board.appendChild(cell);
        }
    }

    // Reapply constraints after board recreation
    refreshBoardConstraints();
}

/**
 * Render queens on the 3D board from a board state array.
 */
function renderBoard(boardState, showAttacks = true) {
    if (!Array.isArray(boardState) || boardState.length === 0) {
        console.error('renderBoard: invalid boardState — expected a non-empty 2D array');
        return;
    }
    const n = boardState.length;

    let attackedCells = new Set();
    if (showAttacks) {
        for (let qr = 0; qr < n; qr++) {
            for (let qc = 0; qc < n; qc++) {
                if (boardState[qr][qc] !== 1) continue;
                for (let c = 0; c < n; c++) {
                    if (c !== qc) attackedCells.add(`${qr},${c}`);
                }
                for (let r = 0; r < n; r++) {
                    if (r !== qr) attackedCells.add(`${r},${qc}`);
                }
                for (let d = 1; d < n; d++) {
                    if (qr + d < n && qc + d < n) attackedCells.add(`${qr + d},${qc + d}`);
                    if (qr + d < n && qc - d >= 0) attackedCells.add(`${qr + d},${qc - d}`);
                    if (qr - d >= 0 && qc + d < n) attackedCells.add(`${qr - d},${qc + d}`);
                    if (qr - d >= 0 && qc - d >= 0) attackedCells.add(`${qr - d},${qc - d}`);
                }
            }
        }
    }

    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            const cell = document.getElementById(`cell-${row}-${col}`);
            if (!cell) continue;

            cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;

            // Remove old queen piece
            const oldQueen = cell.querySelector('.queen-3d');
            if (oldQueen) oldQueen.remove();

            // Show forbidden
            if (forbiddenCells.some(c => c.row === row && c.col === col)) {
                cell.classList.add('forbidden');
            }

            // Show region
            if (regionRestriction) {
                const r = regionRestriction;
                if (row >= r.r1 && row <= r.r2 && col >= r.c1 && col <= r.c2) {
                    cell.classList.add('in-region');
                }
            }

            if (boardState[row][col] === 1) {
                // Is this a fixed queen?
                if (fixedQueens.some(q => q.row === row && q.col === col)) {
                    cell.classList.add('fixed-queen');
                } else {
                    cell.classList.add('queen');
                }
                const queen = create3DQueen();
                cell.querySelector('.cell-top').appendChild(queen);
            } else {
                if (showAttacks && attackedCells.has(`${row},${col}`)) {
                    cell.classList.add('attack');
                }
            }
        }
    }
}

/**
 * Create a 3D queen piece element
 */
function create3DQueen() {
    const queen = document.createElement('div');
    queen.className = 'queen-3d';

    const body = document.createElement('div');
    body.className = 'queen-body';

    const crown = document.createElement('div');
    crown.className = 'queen-crown';
    crown.textContent = '♛';

    const base = document.createElement('div');
    base.className = 'queen-base';

    const shadow = document.createElement('div');
    shadow.className = 'queen-shadow';

    body.appendChild(crown);
    body.appendChild(base);
    queen.appendChild(body);
    queen.appendChild(shadow);

    return queen;
}

/**
 * Clear all cell highlights and queens
 */
function clearBoard() {
    for (let row = 0; row < boardSize; row++) {
        for (let col = 0; col < boardSize; col++) {
            const cell = document.getElementById(`cell-${row}-${col}`);
            if (cell) {
                cell.className = `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                const oldQueen = cell.querySelector('.queen-3d');
                if (oldQueen) oldQueen.remove();
            }
        }
    }
}

// ============================================
// 3D Board Mouse Drag Rotation
// ============================================

function initBoardDrag() {
    const wrapper = document.querySelector('.chessboard-wrapper');
    const board = document.getElementById('chessboard');
    if (!wrapper || !board) {
        console.warn('initBoardDrag: board wrapper or chessboard element not found');
        return;
    }
    let isDragging = false;
    let startX = 0;
    let startY = 0;
    let hasMoved = false;

    wrapper.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) return;
        isDragging = true;
        hasMoved = false;
        startX = e.clientX;
        startY = e.clientY;
        e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
            hasMoved = true;
        }

        dragOffsetZ = dx * 0.3;
        dragOffsetX = -dy * 0.2;
        dragOffsetX = Math.max(-25, Math.min(25, dragOffsetX));
        dragOffsetZ = Math.max(-40, Math.min(40, dragOffsetZ));

        board.style.transform = `rotateX(${baseRotX + dragOffsetX}deg) rotateZ(${baseRotZ + dragOffsetZ}deg)`;
    });

    window.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        dragOffsetX = 0;
        dragOffsetZ = 0;
        board.style.transition = 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        board.style.transform = `rotateX(${baseRotX}deg) rotateZ(${baseRotZ}deg)`;
        setTimeout(() => {
            board.style.transition = 'transform 0.15s ease-out';
        }, 600);
    });

    // Touch support
    wrapper.addEventListener('touchstart', (e) => {
        isDragging = true;
        hasMoved = false;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    }, { passive: true });

    wrapper.addEventListener('touchmove', (e) => {
        if (!isDragging) return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;
        dragOffsetZ = dx * 0.3;
        dragOffsetX = -dy * 0.2;
        dragOffsetX = Math.max(-25, Math.min(25, dragOffsetX));
        dragOffsetZ = Math.max(-40, Math.min(40, dragOffsetZ));
        board.style.transform = `rotateX(${baseRotX + dragOffsetX}deg) rotateZ(${baseRotZ + dragOffsetZ}deg)`;
    }, { passive: true });

    wrapper.addEventListener('touchend', () => {
        if (!isDragging) return;
        isDragging = false;
        dragOffsetX = 0;
        dragOffsetZ = 0;
        board.style.transition = 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        board.style.transform = `rotateX(${baseRotX}deg) rotateZ(${baseRotZ}deg)`;
        setTimeout(() => {
            board.style.transition = 'transform 0.15s ease-out';
        }, 600);
    });
}

// ============================================
// Logging
// ============================================

function addLog(message, type = 'info') {
    const container = document.getElementById('logContainer');
    if (!container) return;
    const elapsed = ((Date.now() - logStartTime) / 1000).toFixed(1);

    const entry = document.createElement('div');
    entry.className = `log-entry log-${type}`;
    const timeSpan = document.createElement('span');
    timeSpan.className = 'log-time';
    timeSpan.textContent = elapsed + 's';

    const msgSpan = document.createElement('span');
    msgSpan.className = 'log-msg';
    msgSpan.textContent = message;

    entry.appendChild(timeSpan);
    entry.appendChild(msgSpan);

    container.appendChild(entry);
    container.scrollTop = container.scrollHeight;

    while (container.children.length > 200) {
        container.removeChild(container.firstChild);
    }
}

function clearLog() {
    const container = document.getElementById('logContainer');
    if (!container) return;
    container.innerHTML = '';
    logStartTime = Date.now();
}

// ============================================
// Status & Stats Updates
// ============================================

function setStatus(message, state = 'ready') {
    const bar = document.getElementById('statusBar');
    const text = document.getElementById('statusText');
    if (bar) bar.className = `status-bar ${state}`;
    if (text) text.textContent = message;
}

function updateStats() {
    if (!solver) return;
    const elSteps = document.getElementById('statSteps');
    const elBt = document.getElementById('statBacktracks');
    const elSol = document.getElementById('statSolutions');
    const elTime = document.getElementById('statTime');
    if (elSteps) elSteps.textContent = solver.stepCount.toLocaleString();
    if (elBt) elBt.textContent = solver.backtrackCount.toLocaleString();
    if (elSol) elSol.textContent = solver.solutions.length.toLocaleString();
    if (elTime) {
        elTime.textContent =
            solver.elapsedTime < 1 ? '<1ms' :
                solver.elapsedTime < 1000 ? Math.round(solver.elapsedTime) + 'ms' :
                    (solver.elapsedTime / 1000).toFixed(2) + 's';
    }
}

// ============================================
// Button State Management
// ============================================

function setButtonStates(solving) {
    const ids = ['solveBtn', 'stepBtn', 'allSolutionsBtn'];
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = solving;
    });
    const resetBtn = document.getElementById('resetBtn');
    if (resetBtn) resetBtn.disabled = false;
    const sizeSlider = document.getElementById('boardSize');
    if (sizeSlider) sizeSlider.disabled = solving;
}

// ============================================
// Solver Actions (with constraints)
// ============================================

/**
 * Build a solver with current constraints applied.
 * Returns the solver instance, or null if construction fails.
 */
function createConstrainedSolver() {
    try {
        const s = new NQueensSolver(boardSize);
        s.setConstraints({
            fixedQueens: fixedQueens.map(q => ({ ...q })),
            forbiddenCells: forbiddenCells.map(c => ({ ...c })),
            requiredRows: [],
            requiredCols: [],
            regionRestriction: regionRestriction ? { ...regionRestriction } : null
        });
        return s;
    } catch (err) {
        setStatus(err.message, 'error');
        addLog(err.message, 'backtrack');
        return null;
    }
}

/**
 * Start animated solving
 */
function startSolving() {
    if (isAnimating) return;

    // Switch to view mode
    setEditMode('none');

    clearLog();
    clearBoard();

    solver = createConstrainedSolver();
    if (!solver) return;

    try {
        solver.recordSteps(false);
    } catch (err) {
        setStatus('Solver error: ' + err.message, 'error');
        addLog('Solver error: ' + err.message, 'backtrack');
        return;
    }

    if (solver.steps.length > 0 && solver.steps[0].type === 'error') {
        setStatus(solver.steps[0].message, 'error');
        addLog(solver.steps[0].message, 'backtrack');
        return;
    }

    if (solver.solutions.length === 0) {
        setStatus(`No solution exists for N=${boardSize} with these constraints`, 'error');
        addLog(`No solution exists for ${boardSize}-Queens with current constraints.`, 'backtrack');
        updateStats();
        // Show the board with constraints
        refreshBoardConstraints();
        return;
    }

    // Log constraint info
    if (fixedQueens.length > 0) addLog(`Constraints: ${fixedQueens.length} fixed queen(s)`, 'fixed');
    if (forbiddenCells.length > 0) addLog(`Constraints: ${forbiddenCells.length} forbidden cell(s)`, 'fixed');
    if (regionRestriction) addLog(`Constraints: Region restriction active`, 'fixed');

    isAnimating = true;
    setButtonStates(true);
    setStatus('Solving with constraints...', 'solving');
    addLog(`Starting constrained ${boardSize}-Queens solver (backtracking + forward checking)...`, 'info');

    const delay = Math.max(10, 600 - animationSpeed * 58);
    animateSteps(delay);
}

/**
 * Animate solving steps one by one
 */
function animateSteps(delay) {
    if (!solver || !solver.hasMoreSteps()) {
        finishAnimation();
        return;
    }

    const step = solver.getNextStep();
    processStep(step);

    animationTimer = setTimeout(() => animateSteps(delay), delay);
}

/**
 * Process a single step for visualization
 */
function processStep(step) {
    if (!step) return;

    const { type, row, col, board: boardState } = step;

    switch (type) {
        case 'try':
            highlightCell(row, col, 'trying');
            addLog(`Trying queen at row ${row + 1}, col ${col + 1}`, 'try');
            break;

        case 'place':
            renderBoard(boardState, true);
            addLog(`✓ Placed queen at row ${row + 1}, col ${col + 1}`, 'place');
            break;

        case 'unsafe':
            highlightCell(row, col, 'attack');
            addLog(`✗ Unsafe: row ${row + 1}, col ${col + 1}`, 'backtrack');
            setTimeout(() => {
                const cell = document.getElementById(`cell-${row}-${col}`);
                if (cell && cell.classList.contains('attack') && !cell.classList.contains('queen')) {
                    cell.classList.remove('attack');
                }
            }, 200);
            break;

        case 'backtrack':
            renderBoard(boardState, true);
            addLog(`↩ Backtrack: removed queen from row ${row + 1}, col ${col + 1}`, 'backtrack');
            break;

        case 'solution':
            renderBoard(step.board, true);
            addLog(`🎉 Solution #${step.solutionIndex + 1} found!`, 'success');
            break;

        case 'fixed':
            addLog(`📌 Fixed queen at (${row + 1}, ${col + 1})`, 'fixed');
            break;

        case 'prune':
            addLog(`✂ Pruned: ${step.message}`, 'prune');
            break;

        case 'error':
            addLog(`⚠ ${step.message}`, 'backtrack');
            break;
    }
}

function highlightCell(row, col, className) {
    const cell = document.getElementById(`cell-${row}-${col}`);
    if (cell) {
        cell.classList.remove('safe', 'attack', 'trying');
        cell.classList.add(className);
    }
}

function finishAnimation() {
    isAnimating = false;
    clearTimeout(animationTimer);
    setButtonStates(false);
    updateStats();

    if (solver && solver.solutions.length > 0) {
        const pruneInfo = solver.pruneCount > 0 ? ` | ${solver.pruneCount} pruned` : '';
        setStatus(`Solved! Found ${solver.solutions.length} solution(s) in ${Math.round(solver.elapsedTime)}ms${pruneInfo}`, 'solved');
        renderBoard(solver.solutions[0], true);
    } else {
        setStatus(`No solution exists for N=${boardSize} with these constraints`, 'error');
        refreshBoardConstraints();
    }
}

/**
 * Step through solving one step at a time
 */
function stepSolving() {
    if (isAnimating) return;

    if (!solver || !solver.hasMoreSteps()) {
        setEditMode('none');
        solver = createConstrainedSolver();
        if (!solver) return;

        try {
            solver.recordSteps(false);
        } catch (err) {
            setStatus('Solver error: ' + err.message, 'error');
            addLog('Solver error: ' + err.message, 'backtrack');
            return;
        }
        solver.currentStep = 0;

        if (solver.steps.length > 0 && solver.steps[0].type === 'error') {
            setStatus(solver.steps[0].message, 'error');
            addLog(solver.steps[0].message, 'backtrack');
            return;
        }

        if (solver.solutions.length === 0) {
            setStatus(`No solution exists for N=${boardSize} with these constraints`, 'error');
            addLog(`No solution exists for ${boardSize}-Queens with current constraints.`, 'backtrack');
            updateStats();
            return;
        }

        clearLog();
        clearBoard();
        addLog(`Step mode: ${boardSize}-Queens solver with constraints`, 'info');
        setStatus('Step mode — click Step to advance', 'solving');
    }

    if (solver.hasMoreSteps()) {
        const step = solver.getNextStep();
        processStep(step);
        updateStats();

        if (!solver.hasMoreSteps()) {
            finishAnimation();
        }
    }
}

/**
 * Find and display all solutions
 */
function findAllSolutions() {
    if (isAnimating) return;

    setEditMode('none');
    clearLog();
    clearBoard();

    solver = createConstrainedSolver();
    if (!solver) return;

    setStatus('Finding all solutions with constraints...', 'solving');
    setButtonStates(true);
    addLog(`Finding all constrained solutions for ${boardSize}-Queens...`, 'info');

    setTimeout(() => {
        try {
            solver.recordSteps(true);
        } catch (err) {
            setButtonStates(false);
            setStatus('Solver error: ' + err.message, 'error');
            addLog('Solver error: ' + err.message, 'backtrack');
            return;
        }

        allSolutions = solver.solutions;
        currentSolutionIndex = 0;

        setButtonStates(false);
        updateStats();

        if (allSolutions.length === 0) {
            setStatus(`No solutions exist for N=${boardSize} with these constraints`, 'error');
            addLog(`No solutions exist for ${boardSize}-Queens with current constraints.`, 'backtrack');
            refreshBoardConstraints();
            return;
        }

        const pruneInfo = solver.pruneCount > 0 ? ` (${solver.pruneCount} branches pruned)` : '';
        setStatus(`Found ${allSolutions.length} solutions! Browse with ◀ ▶${pruneInfo}`, 'solved');
        addLog(`🎉 Found ${allSolutions.length} total solutions!`, 'success');
        addLog(`Steps: ${solver.stepCount.toLocaleString()}, Backtracks: ${solver.backtrackCount.toLocaleString()}, Pruned: ${solver.pruneCount}`, 'info');

        const nav = document.getElementById('solutionNav');
        if (nav) nav.style.display = 'flex';
        showSolution(0);
    }, 50);
}

function showSolution(index) {
    if (index < 0 || index >= allSolutions.length) return;
    currentSolutionIndex = index;
    renderBoard(allSolutions[index], true);
    document.getElementById('solutionCounter').textContent =
        `${index + 1} / ${allSolutions.length}`;
}

function showPrevSolution() {
    if (currentSolutionIndex > 0) {
        showSolution(currentSolutionIndex - 1);
    } else {
        showSolution(allSolutions.length - 1);
    }
}

function showNextSolution() {
    if (currentSolutionIndex < allSolutions.length - 1) {
        showSolution(currentSolutionIndex + 1);
    } else {
        showSolution(0);
    }
}

/**
 * Reset the board and UI to initial state
 */
function resetBoard() {
    clearTimeout(animationTimer);
    isAnimating = false;

    solver = null;
    allSolutions = [];
    currentSolutionIndex = 0;

    createBoard(boardSize);
    setButtonStates(false);
    setStatus('Ready to solve', 'ready');

    const solutionNav = document.getElementById('solutionNav');
    if (solutionNav) solutionNav.style.display = 'none';

    const statEls = {
        statSteps: '0', statBacktracks: '0', statSolutions: '0', statTime: '0ms'
    };
    for (const [id, val] of Object.entries(statEls)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }

    clearLog();
    addLog('Board reset. Ready to solve.', 'info');

    // Re-apply constraints
    refreshBoardConstraints();
}

// ============================================
// Keyboard Shortcuts
// ============================================
document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;

    switch (e.key.toLowerCase()) {
        case ' ':
        case 'enter':
            e.preventDefault();
            if (!isAnimating) startSolving();
            break;
        case 's':
            if (!isAnimating) stepSolving();
            break;
        case 'a':
            if (!isAnimating) findAllSolutions();
            break;
        case 'r':
            resetBoard();
            break;
        case 'arrowleft':
            if (allSolutions.length > 0) showPrevSolution();
            break;
        case 'arrowright':
            if (allSolutions.length > 0) showNextSolution();
            break;
        case 't':
            toggleTheme();
            break;
        case '1':
            setEditMode('none');
            break;
        case '2':
            setEditMode('fixed');
            break;
        case '3':
            setEditMode('forbid');
            break;
        case '4':
            setEditMode('region');
            break;
        case 'c':
            clearAllConstraints();
            break;
    }
});

// ============================================
// Window resize handler
// ============================================
let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
        if (solver && solver.solutions && solver.solutions.length > 0) {
            createBoard(boardSize);
            const solutionToShow =
                allSolutions.length > 0 && currentSolutionIndex < allSolutions.length
                    ? allSolutions[currentSolutionIndex]
                    : solver.solutions[0];
            if (solutionToShow) {
                renderBoard(solutionToShow, true);
            }
        } else {
            createBoard(boardSize);
        }
    }, 250);
});
