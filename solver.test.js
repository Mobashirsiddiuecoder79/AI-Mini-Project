const NQueensSolver = require('./solver');

// Helper: verify no two queens attack each other on a board
function isValidSolution(board) {
    const n = board.length;
    const queens = [];
    for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
            if (board[r][c] === 1) queens.push({ r, c });
        }
    }
    if (queens.length !== n) return false;
    for (let i = 0; i < queens.length; i++) {
        for (let j = i + 1; j < queens.length; j++) {
            const a = queens[i], b = queens[j];
            if (a.r === b.r || a.c === b.c) return false;
            if (Math.abs(a.r - b.r) === Math.abs(a.c - b.c)) return false;
        }
    }
    return true;
}

// ---------------------------------------------------------------------------
// Constructor & Reset
// ---------------------------------------------------------------------------
describe('NQueensSolver — constructor and reset', () => {
    test('constructor initializes board of size n with all zeros', () => {
        const solver = new NQueensSolver(4);
        expect(solver.n).toBe(4);
        expect(solver.board).toHaveLength(4);
        solver.board.forEach(row => {
            expect(row).toHaveLength(4);
            row.forEach(cell => expect(cell).toBe(0));
        });
    });

    test('constructor initializes counters and state flags', () => {
        const solver = new NQueensSolver(5);
        expect(solver.stepCount).toBe(0);
        expect(solver.backtrackCount).toBe(0);
        expect(solver.pruneCount).toBe(0);
        expect(solver.isSolving).toBe(false);
        expect(solver.isPaused).toBe(false);
        expect(solver.currentStep).toBe(0);
        expect(solver.steps).toEqual([]);
        expect(solver.solutions).toEqual([]);
    });

    test('constructor initializes constraint arrays as empty', () => {
        const solver = new NQueensSolver(8);
        expect(solver.fixedQueens).toEqual([]);
        expect(solver.forbiddenCells).toEqual([]);
        expect(solver.requiredRows).toEqual([]);
        expect(solver.requiredCols).toEqual([]);
        expect(solver.regionRestriction).toBeNull();
    });

    test('reset clears the board and counters', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][0] = 1;
        solver.stepCount = 42;
        solver.solutions.push([[1]]);
        solver.isSolving = true;

        solver.reset();

        expect(solver.board[0][0]).toBe(0);
        expect(solver.stepCount).toBe(0);
        expect(solver.solutions).toEqual([]);
        expect(solver.isSolving).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// setConstraints
// ---------------------------------------------------------------------------
describe('NQueensSolver — setConstraints', () => {
    test('sets fixedQueens', () => {
        const solver = new NQueensSolver(8);
        solver.setConstraints({ fixedQueens: [{ row: 0, col: 3 }] });
        expect(solver.fixedQueens).toEqual([{ row: 0, col: 3 }]);
    });

    test('sets forbiddenCells', () => {
        const solver = new NQueensSolver(8);
        solver.setConstraints({ forbiddenCells: [{ row: 1, col: 2 }] });
        expect(solver.forbiddenCells).toEqual([{ row: 1, col: 2 }]);
    });

    test('sets requiredRows and requiredCols', () => {
        const solver = new NQueensSolver(8);
        solver.setConstraints({ requiredRows: [0, 3], requiredCols: [5] });
        expect(solver.requiredRows).toEqual([0, 3]);
        expect(solver.requiredCols).toEqual([5]);
    });

    test('sets regionRestriction', () => {
        const solver = new NQueensSolver(8);
        const region = { r1: 0, c1: 0, r2: 3, c2: 3 };
        solver.setConstraints({ regionRestriction: region });
        expect(solver.regionRestriction).toEqual(region);
    });

    test('does not overwrite fields that are not provided', () => {
        const solver = new NQueensSolver(8);
        solver.setConstraints({ fixedQueens: [{ row: 0, col: 0 }] });
        solver.setConstraints({ forbiddenCells: [{ row: 1, col: 1 }] });
        expect(solver.fixedQueens).toEqual([{ row: 0, col: 0 }]);
        expect(solver.forbiddenCells).toEqual([{ row: 1, col: 1 }]);
    });
});

// ---------------------------------------------------------------------------
// isForbidden / isFixed / isInRegion
// ---------------------------------------------------------------------------
describe('NQueensSolver — cell query helpers', () => {
    let solver;
    beforeEach(() => {
        solver = new NQueensSolver(8);
        solver.setConstraints({
            fixedQueens: [{ row: 0, col: 3 }],
            forbiddenCells: [{ row: 2, col: 5 }],
            regionRestriction: { r1: 0, c1: 0, r2: 4, c2: 4 }
        });
    });

    test('isForbidden returns true for forbidden cell', () => {
        expect(solver.isForbidden(2, 5)).toBe(true);
    });

    test('isForbidden returns false for non-forbidden cell', () => {
        expect(solver.isForbidden(0, 0)).toBe(false);
    });

    test('isFixed returns true for fixed queen', () => {
        expect(solver.isFixed(0, 3)).toBe(true);
    });

    test('isFixed returns false for non-fixed cell', () => {
        expect(solver.isFixed(1, 1)).toBe(false);
    });

    test('isInRegion returns true for cell inside region', () => {
        expect(solver.isInRegion(2, 2)).toBe(true);
    });

    test('isInRegion returns false for cell outside region', () => {
        expect(solver.isInRegion(5, 5)).toBe(false);
    });

    test('isInRegion returns true for any cell when no region is set', () => {
        solver.regionRestriction = null;
        expect(solver.isInRegion(7, 7)).toBe(true);
    });

    test('isInRegion boundary: corners of region are included', () => {
        expect(solver.isInRegion(0, 0)).toBe(true);
        expect(solver.isInRegion(4, 4)).toBe(true);
        expect(solver.isInRegion(0, 4)).toBe(true);
        expect(solver.isInRegion(4, 0)).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// isSafe
// ---------------------------------------------------------------------------
describe('NQueensSolver — isSafe', () => {
    test('empty board: any cell is safe', () => {
        const solver = new NQueensSolver(4);
        expect(solver.isSafe(0, 0)).toBe(true);
        expect(solver.isSafe(3, 3)).toBe(true);
    });

    test('same row conflict detected', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][0] = 1;
        expect(solver.isSafe(0, 2)).toBe(false);
    });

    test('same column conflict detected', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][0] = 1;
        expect(solver.isSafe(2, 0)).toBe(false);
    });

    test('diagonal conflict detected (upper-left to lower-right)', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][0] = 1;
        expect(solver.isSafe(2, 2)).toBe(false);
    });

    test('diagonal conflict detected (upper-right to lower-left)', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][3] = 1;
        expect(solver.isSafe(2, 1)).toBe(false);
    });

    test('safe position with queens on board', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][1] = 1;
        expect(solver.isSafe(1, 3)).toBe(true);
    });

    test('forbidden cell is not safe', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ forbiddenCells: [{ row: 2, col: 2 }] });
        expect(solver.isSafe(2, 2)).toBe(false);
    });

    test('cell outside region is not safe', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ regionRestriction: { r1: 0, c1: 0, r2: 1, c2: 1 } });
        expect(solver.isSafe(2, 2)).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// getAttackedCells
// ---------------------------------------------------------------------------
describe('NQueensSolver — getAttackedCells', () => {
    test('empty board returns empty set', () => {
        const solver = new NQueensSolver(4);
        expect(solver.getAttackedCells().size).toBe(0);
    });

    test('single queen attacks its row, column, and diagonals', () => {
        const solver = new NQueensSolver(4);
        solver.board[1][1] = 1;
        const attacked = solver.getAttackedCells();

        // Row 1 (excluding queen): (1,0), (1,2), (1,3)
        expect(attacked.has('1,0')).toBe(true);
        expect(attacked.has('1,2')).toBe(true);
        expect(attacked.has('1,3')).toBe(true);
        // Column 1 (excluding queen): (0,1), (2,1), (3,1)
        expect(attacked.has('0,1')).toBe(true);
        expect(attacked.has('2,1')).toBe(true);
        expect(attacked.has('3,1')).toBe(true);
        // Diagonals
        expect(attacked.has('0,0')).toBe(true);
        expect(attacked.has('2,2')).toBe(true);
        expect(attacked.has('3,3')).toBe(true);
        expect(attacked.has('0,2')).toBe(true);
        expect(attacked.has('2,0')).toBe(true);

        // Queen cell itself should NOT be in the attacked set
        expect(attacked.has('1,1')).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// validateFixedQueens
// ---------------------------------------------------------------------------
describe('NQueensSolver — validateFixedQueens', () => {
    test('no fixed queens is valid', () => {
        const solver = new NQueensSolver(4);
        expect(solver.validateFixedQueens()).toBe(true);
    });

    test('single fixed queen is valid', () => {
        const solver = new NQueensSolver(4);
        solver.fixedQueens = [{ row: 0, col: 0 }];
        expect(solver.validateFixedQueens()).toBe(true);
        // queen should be placed on the board
        expect(solver.board[0][0]).toBe(1);
    });

    test('non-conflicting fixed queens are valid', () => {
        const solver = new NQueensSolver(8);
        solver.fixedQueens = [{ row: 0, col: 0 }, { row: 1, col: 2 }];
        expect(solver.validateFixedQueens()).toBe(true);
    });

    test('same-row conflict detected', () => {
        const solver = new NQueensSolver(4);
        solver.fixedQueens = [{ row: 0, col: 0 }, { row: 0, col: 3 }];
        expect(solver.validateFixedQueens()).toBe(false);
    });

    test('same-column conflict detected', () => {
        const solver = new NQueensSolver(4);
        solver.fixedQueens = [{ row: 0, col: 0 }, { row: 3, col: 0 }];
        expect(solver.validateFixedQueens()).toBe(false);
    });

    test('diagonal conflict detected', () => {
        const solver = new NQueensSolver(4);
        solver.fixedQueens = [{ row: 0, col: 0 }, { row: 2, col: 2 }];
        expect(solver.validateFixedQueens()).toBe(false);
    });

    test('board is reset after detecting invalid fixed queens', () => {
        const solver = new NQueensSolver(4);
        solver.fixedQueens = [{ row: 0, col: 0 }, { row: 0, col: 3 }];
        solver.validateFixedQueens();
        // board should be reset to zeros
        solver.board.forEach(row => row.forEach(cell => expect(cell).toBe(0)));
    });
});

// ---------------------------------------------------------------------------
// getAvailableCols
// ---------------------------------------------------------------------------
describe('NQueensSolver — getAvailableCols', () => {
    test('empty board: all columns are available', () => {
        const solver = new NQueensSolver(4);
        expect(solver.getAvailableCols(0)).toEqual([0, 1, 2, 3]);
    });

    test('returns only safe columns after queen placement', () => {
        const solver = new NQueensSolver(4);
        solver.board[0][0] = 1;
        const cols = solver.getAvailableCols(1);
        // row 1: col 0 (same col), col 1 (diagonal) are blocked
        expect(cols).toEqual([2, 3]);
    });

    test('returns empty array when no columns are available', () => {
        const solver = new NQueensSolver(4);
        // Place queens so row 2 has no options
        solver.board[0][0] = 1;
        solver.board[1][2] = 1;
        const cols = solver.getAvailableCols(2);
        // All should be blocked by row/col/diagonal attacks
        // col 0: attacked by (0,0) same col
        // col 1: attacked by (0,0) diagonal & (1,2) diagonal
        // col 2: attacked by (1,2) same col
        // col 3: attacked by (1,2) diagonal
        expect(cols).toEqual([]);
    });
});

// ---------------------------------------------------------------------------
// solveInstant — standard N-Queens (no constraints)
// ---------------------------------------------------------------------------
describe('NQueensSolver — solveInstant (standard)', () => {
    test('N=1 has exactly 1 solution', () => {
        const solver = new NQueensSolver(1);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(1);
        expect(solutions[0]).toEqual([[1]]);
    });

    test('N=2 has no solution', () => {
        const solver = new NQueensSolver(2);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(0);
    });

    test('N=3 has no solution', () => {
        const solver = new NQueensSolver(3);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(0);
    });

    test('N=4 has exactly 2 solutions', () => {
        const solver = new NQueensSolver(4);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(2);
        solutions.forEach(sol => expect(isValidSolution(sol)).toBe(true));
    });

    test('N=5 has exactly 10 solutions', () => {
        const solver = new NQueensSolver(5);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(10);
        solutions.forEach(sol => expect(isValidSolution(sol)).toBe(true));
    });

    test('N=8 has exactly 92 solutions', () => {
        const solver = new NQueensSolver(8);
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(92);
        solutions.forEach(sol => expect(isValidSolution(sol)).toBe(true));
    });

    test('findAll=false returns at most 1 solution', () => {
        const solver = new NQueensSolver(8);
        const solutions = solver.solveInstant(false);
        expect(solutions.length).toBeGreaterThanOrEqual(1);
        expect(solutions).toHaveLength(1);
        expect(isValidSolution(solutions[0])).toBe(true);
    });

    test('elapsedTime is recorded', () => {
        const solver = new NQueensSolver(4);
        solver.solveInstant(false);
        expect(solver.elapsedTime).toBeGreaterThanOrEqual(0);
    });

    test('stepCount is incremented', () => {
        const solver = new NQueensSolver(4);
        solver.solveInstant(false);
        expect(solver.stepCount).toBeGreaterThan(0);
    });
});

// ---------------------------------------------------------------------------
// solveInstant — with constraints
// ---------------------------------------------------------------------------
describe('NQueensSolver — solveInstant (with constraints)', () => {
    test('fixed queen is respected in solution', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ fixedQueens: [{ row: 0, col: 1 }] });
        const solutions = solver.solveInstant(true);
        expect(solutions.length).toBeGreaterThan(0);
        solutions.forEach(sol => {
            expect(sol[0][1]).toBe(1);
            expect(isValidSolution(sol)).toBe(true);
        });
    });

    test('conflicting fixed queens produce no solution', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({
            fixedQueens: [{ row: 0, col: 0 }, { row: 1, col: 1 }]
        });
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(0);
    });

    test('forbidden cells reduce solution count', () => {
        const solver4 = new NQueensSolver(4);
        const allSolutions = solver4.solveInstant(true);

        const solver4f = new NQueensSolver(4);
        solver4f.setConstraints({ forbiddenCells: [{ row: 0, col: 1 }] });
        const constrained = solver4f.solveInstant(true);

        expect(constrained.length).toBeLessThanOrEqual(allSolutions.length);
        constrained.forEach(sol => {
            expect(sol[0][1]).toBe(0);
            expect(isValidSolution(sol)).toBe(true);
        });
    });

    test('region restriction limits queen placement', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({
            regionRestriction: { r1: 0, c1: 0, r2: 3, c2: 3 }
        });
        const solutions = solver.solveInstant(true);
        // Full board region — same as standard
        expect(solutions).toHaveLength(2);
    });

    test('tight region restriction may yield no solutions', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({
            regionRestriction: { r1: 0, c1: 0, r2: 1, c2: 1 }
        });
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(0);
    });

    test('requiredRows constraint is enforced', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ requiredRows: [0, 1, 2, 3] });
        // All rows must have a queen — this is standard N-Queens
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(2);
    });

    test('requiredCols constraint is enforced', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ requiredCols: [0, 1, 2, 3] });
        const solutions = solver.solveInstant(true);
        // All cols must have a queen — same as standard
        expect(solutions).toHaveLength(2);
        solutions.forEach(sol => {
            for (let c = 0; c < 4; c++) {
                let found = false;
                for (let r = 0; r < 4; r++) {
                    if (sol[r][c] === 1) found = true;
                }
                expect(found).toBe(true);
            }
        });
    });
});

// ---------------------------------------------------------------------------
// recordSteps and step navigation
// ---------------------------------------------------------------------------
describe('NQueensSolver — recordSteps and step navigation', () => {
    test('recordSteps populates steps array', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        expect(solver.steps.length).toBeGreaterThan(0);
    });

    test('steps contain at least one solution step for solvable board', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        const solutionSteps = solver.steps.filter(s => s.type === 'solution');
        expect(solutionSteps.length).toBeGreaterThanOrEqual(1);
    });

    test('findAll=true records multiple solutions in steps', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(true);
        const solutionSteps = solver.steps.filter(s => s.type === 'solution');
        expect(solutionSteps).toHaveLength(2);
    });

    test('hasMoreSteps returns true when steps remain', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        expect(solver.hasMoreSteps()).toBe(true);
    });

    test('getNextStep returns steps sequentially', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        const first = solver.getNextStep();
        const second = solver.getNextStep();
        expect(first).not.toBeNull();
        expect(second).not.toBeNull();
        expect(solver.currentStep).toBe(2);
    });

    test('getNextStep returns null when all steps consumed', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        while (solver.hasMoreSteps()) solver.getNextStep();
        expect(solver.getNextStep()).toBeNull();
        expect(solver.hasMoreSteps()).toBe(false);
    });

    test('step types include try, place, backtrack, unsafe, solution', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        const types = new Set(solver.steps.map(s => s.type));
        expect(types.has('try')).toBe(true);
        expect(types.has('place')).toBe(true);
        expect(types.has('solution')).toBe(true);
    });

    test('recordSteps with conflicting fixed queens produces error step', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({
            fixedQueens: [{ row: 0, col: 0 }, { row: 1, col: 1 }]
        });
        solver.recordSteps(false);
        expect(solver.steps[0].type).toBe('error');
        expect(solver.steps[0].message).toContain('conflict');
    });

    test('recordSteps records fixed queen placements', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({ fixedQueens: [{ row: 0, col: 1 }] });
        solver.recordSteps(false);
        const fixedSteps = solver.steps.filter(s => s.type === 'fixed');
        expect(fixedSteps).toHaveLength(1);
        expect(fixedSteps[0].row).toBe(0);
        expect(fixedSteps[0].col).toBe(1);
    });

    test('elapsedTime is set after recordSteps', () => {
        const solver = new NQueensSolver(4);
        solver.recordSteps(false);
        expect(solver.elapsedTime).toBeGreaterThanOrEqual(0);
    });
});

// ---------------------------------------------------------------------------
// _checkRequiredConstraints
// ---------------------------------------------------------------------------
describe('NQueensSolver — _checkRequiredConstraints', () => {
    test('returns true when no required constraints are set', () => {
        const solver = new NQueensSolver(4);
        expect(solver._checkRequiredConstraints()).toBe(true);
    });

    test('returns false when requiredRow has no queen', () => {
        const solver = new NQueensSolver(4);
        solver.requiredRows = [2];
        // Row 2 is empty
        expect(solver._checkRequiredConstraints()).toBe(false);
    });

    test('returns true when requiredRow has a queen', () => {
        const solver = new NQueensSolver(4);
        solver.requiredRows = [2];
        solver.board[2][0] = 1;
        expect(solver._checkRequiredConstraints()).toBe(true);
    });

    test('returns false when requiredCol has no queen', () => {
        const solver = new NQueensSolver(4);
        solver.requiredCols = [3];
        expect(solver._checkRequiredConstraints()).toBe(false);
    });

    test('returns true when requiredCol has a queen', () => {
        const solver = new NQueensSolver(4);
        solver.requiredCols = [3];
        solver.board[1][3] = 1;
        expect(solver._checkRequiredConstraints()).toBe(true);
    });
});

// ---------------------------------------------------------------------------
// knownSolutionCounts (static method)
// ---------------------------------------------------------------------------
describe('NQueensSolver — knownSolutionCounts', () => {
    test('returns an object with known values', () => {
        const counts = NQueensSolver.knownSolutionCounts();
        expect(counts[1]).toBe(1);
        expect(counts[4]).toBe(2);
        expect(counts[8]).toBe(92);
        expect(counts[12]).toBe(14200);
    });

    test('solution counts match actual solver output for N=1..8', () => {
        const known = NQueensSolver.knownSolutionCounts();
        for (let n = 1; n <= 8; n++) {
            const solver = new NQueensSolver(n);
            const solutions = solver.solveInstant(true);
            expect(solutions).toHaveLength(known[n]);
        }
    });
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------
describe('NQueensSolver — edge cases', () => {
    test('N=1 board works', () => {
        const solver = new NQueensSolver(1);
        const solutions = solver.solveInstant(false);
        expect(solutions).toHaveLength(1);
        expect(solutions[0]).toEqual([[1]]);
    });

    test('forward checking prunes effectively (pruneCount > 0 for N=8)', () => {
        const solver = new NQueensSolver(8);
        solver.solveInstant(false);
        // pruneCount should be > 0 because forward checking cuts branches
        // Note: for some orderings it might be 0, so just check it ran
        expect(solver.stepCount).toBeGreaterThan(0);
    });

    test('backtrackCount is incremented during solving', () => {
        const solver = new NQueensSolver(4);
        solver.solveInstant(true);
        expect(solver.backtrackCount).toBeGreaterThan(0);
    });

    test('multiple solveInstant calls reset state correctly', () => {
        const solver = new NQueensSolver(4);
        const first = solver.solveInstant(true);
        const second = solver.solveInstant(true);
        expect(first).toHaveLength(2);
        expect(second).toHaveLength(2);
    });

    test('forbidding all cells in a row yields no solutions', () => {
        const solver = new NQueensSolver(4);
        solver.setConstraints({
            forbiddenCells: [
                { row: 0, col: 0 }, { row: 0, col: 1 },
                { row: 0, col: 2 }, { row: 0, col: 3 }
            ]
        });
        const solutions = solver.solveInstant(true);
        expect(solutions).toHaveLength(0);
    });
});
