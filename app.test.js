/**
 * @jest-environment jsdom
 */

/**
 * Unit tests for app.js helper/logic functions.
 *
 * app.js is a UI controller that depends on the DOM. We use jsdom and load the
 * scripts via indirect eval so function declarations become globals.
 *
 * State variables (fixedQueens, forbiddenCells, etc.) are `let`-scoped inside
 * the eval'd code, so we can't read them directly. Instead, we observe state
 * through createConstrainedSolver() which snapshots the current constraints
 * into a new NQueensSolver instance.
 */

const fs = require('fs');
const path = require('path');

/** Read current constraint state by building a solver */
function getState() {
    return createConstrainedSolver();
}

beforeAll(() => {
    document.body.innerHTML = `
        <div id="bgParticles"></div>
        <div id="chessboard"></div>
        <input type="range" id="boardSize" value="8" />
        <span id="boardSizeValue">8</span>
        <input type="range" id="speed" value="5" />
        <span id="speedValue">5x</span>
        <div id="statusBar"><span id="statusText"></span></div>
        <div id="logContainer"></div>
        <div id="constraintsList"></div>
        <button id="clearConstraintsBtn" style="display:none;"></button>
        <button id="solveBtn"></button>
        <button id="stepBtn"></button>
        <button id="allSolutionsBtn"></button>
        <button id="resetBtn"></button>
        <div id="solutionNav" style="display:none;">
            <button id="prevSolBtn"></button>
            <span id="solutionCounter">1 / 1</span>
            <button id="nextSolBtn"></button>
        </div>
        <span id="statSteps">0</span>
        <span id="statBacktracks">0</span>
        <span id="statSolutions">0</span>
        <span id="statTime">0ms</span>
        <div class="chessboard-wrapper"></div>
    `;

    if (typeof performance === 'undefined' || !performance.now) {
        global.performance = { now: () => Date.now() };
    }

    const solverCode = fs.readFileSync(path.join(__dirname, 'solver.js'), 'utf-8');
    const indirectEval = eval;
    indirectEval(solverCode);

    const appCode = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf-8');
    indirectEval(appCode);
});

beforeEach(() => {
    clearAllConstraints();
    // Recreate the board to ensure cells exist
    createBoard(8);
});

// ---------------------------------------------------------------------------
// addForbiddenIfNew
// ---------------------------------------------------------------------------
describe('addForbiddenIfNew', () => {
    test('adds a new forbidden cell', () => {
        addForbiddenIfNew(1, 2);
        const s = getState();
        expect(s.forbiddenCells).toEqual([{ row: 1, col: 2 }]);
    });

    test('does not duplicate an existing forbidden cell', () => {
        addForbiddenIfNew(1, 2);
        addForbiddenIfNew(1, 2);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(1);
    });

    test('does not add forbidden cell on a fixed queen position', () => {
        addFixedIfValid(3, 3);
        addForbiddenIfNew(3, 3);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(0);
    });

    test('adds multiple distinct forbidden cells', () => {
        addForbiddenIfNew(0, 0);
        addForbiddenIfNew(1, 1);
        addForbiddenIfNew(2, 2);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(3);
    });
});

// ---------------------------------------------------------------------------
// addFixedIfValid
// ---------------------------------------------------------------------------
describe('addFixedIfValid', () => {
    test('adds a fixed queen to an empty set', () => {
        const result = addFixedIfValid(0, 0);
        expect(result).toBe(true);
        const s = getState();
        expect(s.fixedQueens).toEqual([{ row: 0, col: 0 }]);
    });

    test('returns true without duplicating if already placed', () => {
        addFixedIfValid(0, 0);
        const result = addFixedIfValid(0, 0);
        expect(result).toBe(true);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(1);
    });

    test('returns false for same-row conflict', () => {
        addFixedIfValid(0, 0);
        const result = addFixedIfValid(0, 3);
        expect(result).toBe(false);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(1);
    });

    test('returns false for same-column conflict', () => {
        addFixedIfValid(0, 0);
        const result = addFixedIfValid(3, 0);
        expect(result).toBe(false);
    });

    test('returns false for diagonal conflict', () => {
        addFixedIfValid(0, 0);
        const result = addFixedIfValid(2, 2);
        expect(result).toBe(false);
    });

    test('removes conflicting forbidden cell when placing fixed queen', () => {
        addForbiddenIfNew(1, 2);
        const result = addFixedIfValid(1, 2);
        expect(result).toBe(true);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(0);
        expect(s.fixedQueens).toEqual([{ row: 1, col: 2 }]);
    });

    test('adds non-conflicting queen alongside existing one', () => {
        addFixedIfValid(0, 0);
        const result = addFixedIfValid(1, 2);
        expect(result).toBe(true);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(2);
    });
});

// ---------------------------------------------------------------------------
// handleRegionClick
// ---------------------------------------------------------------------------
describe('handleRegionClick', () => {
    test('first click does not set regionRestriction yet', () => {
        handleRegionClick(1, 2);
        const s = getState();
        expect(s.regionRestriction).toBeNull();
    });

    test('second click defines regionRestriction', () => {
        handleRegionClick(1, 2);
        handleRegionClick(3, 4);
        const s = getState();
        expect(s.regionRestriction).toEqual({ r1: 1, c1: 2, r2: 3, c2: 4 });
    });

    test('region corners are ordered correctly regardless of click order', () => {
        handleRegionClick(5, 6);
        handleRegionClick(2, 1);
        const s = getState();
        expect(s.regionRestriction).toEqual({ r1: 2, c1: 1, r2: 5, c2: 6 });
    });
});

// ---------------------------------------------------------------------------
// toggleForbiddenCell
// ---------------------------------------------------------------------------
describe('toggleForbiddenCell', () => {
    test('adds forbidden cell when not present', () => {
        toggleForbiddenCell(2, 3);
        const s = getState();
        expect(s.forbiddenCells).toEqual([{ row: 2, col: 3 }]);
    });

    test('removes forbidden cell when already present (toggle off)', () => {
        toggleForbiddenCell(2, 3);
        toggleForbiddenCell(2, 3);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(0);
    });

    test('does not toggle on a fixed queen cell', () => {
        addFixedIfValid(2, 3);
        toggleForbiddenCell(2, 3);
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(0);
    });
});

// ---------------------------------------------------------------------------
// toggleFixedQueen
// ---------------------------------------------------------------------------
describe('toggleFixedQueen', () => {
    test('adds fixed queen when not present and no conflict', () => {
        toggleFixedQueen(0, 0);
        const s = getState();
        expect(s.fixedQueens).toEqual([{ row: 0, col: 0 }]);
    });

    test('removes fixed queen when already present (toggle off)', () => {
        toggleFixedQueen(0, 0);
        toggleFixedQueen(0, 0);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(0);
    });

    test('does not add when cell is forbidden', () => {
        addForbiddenIfNew(1, 1);
        toggleFixedQueen(1, 1);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(0);
    });

    test('does not add when conflicts with existing fixed queen (same row)', () => {
        toggleFixedQueen(0, 0);
        toggleFixedQueen(0, 3);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(1);
    });

    test('does not add when conflicts with existing fixed queen (diagonal)', () => {
        toggleFixedQueen(0, 0);
        toggleFixedQueen(2, 2);
        const s = getState();
        expect(s.fixedQueens).toHaveLength(1);
    });
});

// ---------------------------------------------------------------------------
// clearAllConstraints
// ---------------------------------------------------------------------------
describe('clearAllConstraints', () => {
    test('clears all constraint state', () => {
        addFixedIfValid(0, 0);
        addForbiddenIfNew(1, 1);
        handleRegionClick(0, 0);
        handleRegionClick(3, 3);

        clearAllConstraints();

        const s = getState();
        expect(s.fixedQueens).toEqual([]);
        expect(s.forbiddenCells).toEqual([]);
        expect(s.regionRestriction).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// createConstrainedSolver
// ---------------------------------------------------------------------------
describe('createConstrainedSolver', () => {
    test('creates solver with current boardSize', () => {
        // boardSize is a let variable; we test the default (8)
        const s = createConstrainedSolver();
        expect(s.n).toBe(8);
    });

    test('passes constraints to the solver', () => {
        addFixedIfValid(0, 3);
        addForbiddenIfNew(1, 1);
        handleRegionClick(0, 0);
        handleRegionClick(5, 5);
        const s = createConstrainedSolver();
        expect(s.fixedQueens).toEqual([{ row: 0, col: 3 }]);
        expect(s.forbiddenCells).toEqual([{ row: 1, col: 1 }]);
        expect(s.regionRestriction).toEqual({ r1: 0, c1: 0, r2: 5, c2: 5 });
    });

    test('does not share object references with internal state', () => {
        addFixedIfValid(0, 0);
        const s = createConstrainedSolver();
        // Add another after snapshot
        addFixedIfValid(1, 2);
        expect(s.fixedQueens).toHaveLength(1);
    });
});

// ---------------------------------------------------------------------------
// loadPreset
// ---------------------------------------------------------------------------
describe('loadPreset', () => {
    test('corners preset adds 4 forbidden cells at board corners', () => {
        loadPreset('corners');
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(4);
        const positions = s.forbiddenCells.map(c => `${c.row},${c.col}`);
        expect(positions).toContain('0,0');
        expect(positions).toContain('0,7');
        expect(positions).toContain('7,0');
        expect(positions).toContain('7,7');
    });

    test('center-queen preset adds 1 fixed queen at center', () => {
        loadPreset('center-queen');
        const s = getState();
        expect(s.fixedQueens).toHaveLength(1);
        expect(s.fixedQueens[0]).toEqual({ row: 4, col: 4 });
    });

    test('diagonal-block preset forbids entire main diagonal', () => {
        loadPreset('diagonal-block');
        const s = getState();
        expect(s.forbiddenCells).toHaveLength(8);
        for (let i = 0; i < 8; i++) {
            expect(s.forbiddenCells.some(c => c.row === i && c.col === i)).toBe(true);
        }
    });

    test('quadrant preset sets region restriction', () => {
        loadPreset('quadrant');
        const s = getState();
        expect(s.regionRestriction).toEqual({ r1: 0, c1: 0, r2: 3, c2: 3 });
    });

    test('presets can be combined (additive, with deduplication)', () => {
        loadPreset('corners');
        loadPreset('diagonal-block');
        const s = getState();
        // Corners: (0,0), (0,7), (7,0), (7,7) = 4
        // Diagonal: (0,0)...(7,7) = 8, but (0,0) and (7,7) overlap with corners
        // So total = 4 + 6 = 10
        expect(s.forbiddenCells).toHaveLength(10);
    });
});

// ---------------------------------------------------------------------------
// Integration: constraints affect solver results
// ---------------------------------------------------------------------------
describe('integration: constraints affect solver', () => {
    test('forbidden corners still allows N=8 solutions', () => {
        loadPreset('corners');
        const s = createConstrainedSolver();
        const solutions = s.solveInstant(true);
        expect(solutions.length).toBeGreaterThan(0);
        // All solutions must not use corner cells
        solutions.forEach(sol => {
            expect(sol[0][0]).toBe(0);
            expect(sol[0][7]).toBe(0);
            expect(sol[7][0]).toBe(0);
            expect(sol[7][7]).toBe(0);
        });
    });

    test('fixed center queen constrains solutions', () => {
        loadPreset('center-queen');
        const s = createConstrainedSolver();
        const solutions = s.solveInstant(true);
        expect(solutions.length).toBeGreaterThan(0);
        solutions.forEach(sol => {
            expect(sol[4][4]).toBe(1);
        });
    });
});
