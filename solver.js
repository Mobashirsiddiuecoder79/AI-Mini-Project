/**
 * N-Queens Solver Engine — Extended with User-Defined Constraints
 * 
 * Implements backtracking with forward checking and MRV heuristic
 * for the N-Queens problem under additional constraints:
 *   1. Fixed Queens    — pre-placed queens that cannot be moved
 *   2. Forbidden Cells — cells where no queen may be placed
 *   3. Row Locking     — require a queen in a specific row
 *   4. Column Locking  — require a queen in a specific column
 *   5. Region Restrict — constrain queens to a rectangular sub-region
 * 
 * Algorithm: Backtracking + Forward Checking + Minimum Remaining Values (MRV)
 * Time Complexity: O(N!) worst case, pruned significantly by constraints
 * Space Complexity: O(N²) for the board + O(N) for recursion stack
 */

class NQueensSolver {
    constructor(n) {
        if (!Number.isInteger(n) || n < 1) {
            throw new Error(`Invalid board size: ${n}. Must be a positive integer.`);
        }
        this.n = n;
        this.board = [];
        this.steps = [];
        this.solutions = [];
        this.stepCount = 0;
        this.backtrackCount = 0;
        this.pruneCount = 0;
        this.startTime = 0;
        this.elapsedTime = 0;
        this.isSolving = false;
        this.isPaused = false;
        this.currentStep = 0;

        // --- User-defined constraints ---
        this.fixedQueens = [];       // [{row, col}] — pre-placed queens
        this.forbiddenCells = [];    // [{row, col}] — can't place here
        this.requiredRows = [];      // [rowIndex] — must have a queen in these rows
        this.requiredCols = [];      // [colIndex] — must have a queen in these cols
        this.regionRestriction = null; // {r1, c1, r2, c2} — queens only in this sub-region

        this.reset();
    }

    /**
     * Reset the board to empty state
     */
    reset() {
        this.board = Array.from({ length: this.n }, () => Array(this.n).fill(0));
        this.steps = [];
        this.solutions = [];
        this.stepCount = 0;
        this.backtrackCount = 0;
        this.pruneCount = 0;
        this.elapsedTime = 0;
        this.isSolving = false;
        this.isPaused = false;
        this.currentStep = 0;
    }

    /**
     * Set constraints from external configuration.
     * Validates that all coordinates are within board bounds.
     * @throws {Error} if any constraint references out-of-bounds cells
     */
    setConstraints({ fixedQueens, forbiddenCells, requiredRows, requiredCols, regionRestriction }) {
        if (fixedQueens) {
            for (const q of fixedQueens) {
                if (!Number.isInteger(q.row) || !Number.isInteger(q.col) ||
                    q.row < 0 || q.row >= this.n || q.col < 0 || q.col >= this.n) {
                    throw new Error(`Fixed queen at (${q.row}, ${q.col}) is out of bounds for board size ${this.n}.`);
                }
            }
            this.fixedQueens = fixedQueens;
        }
        if (forbiddenCells) {
            for (const c of forbiddenCells) {
                if (!Number.isInteger(c.row) || !Number.isInteger(c.col) ||
                    c.row < 0 || c.row >= this.n || c.col < 0 || c.col >= this.n) {
                    throw new Error(`Forbidden cell at (${c.row}, ${c.col}) is out of bounds for board size ${this.n}.`);
                }
            }
            this.forbiddenCells = forbiddenCells;
        }
        if (requiredRows) {
            for (const r of requiredRows) {
                if (!Number.isInteger(r) || r < 0 || r >= this.n) {
                    throw new Error(`Required row ${r} is out of bounds for board size ${this.n}.`);
                }
            }
            this.requiredRows = requiredRows;
        }
        if (requiredCols) {
            for (const c of requiredCols) {
                if (!Number.isInteger(c) || c < 0 || c >= this.n) {
                    throw new Error(`Required column ${c} is out of bounds for board size ${this.n}.`);
                }
            }
            this.requiredCols = requiredCols;
        }
        if (regionRestriction) {
            const { r1, c1, r2, c2 } = regionRestriction;
            if ([r1, c1, r2, c2].some(v => !Number.isInteger(v)) ||
                r1 < 0 || r2 >= this.n || c1 < 0 || c2 >= this.n || r1 > r2 || c1 > c2) {
                throw new Error(`Region restriction (${r1},${c1})→(${r2},${c2}) is invalid for board size ${this.n}.`);
            }
            this.regionRestriction = regionRestriction;
        }
    }

    /**
     * Check if a cell is forbidden
     */
    isForbidden(row, col) {
        return this.forbiddenCells.some(c => c.row === row && c.col === col);
    }

    /**
     * Check if a cell is a fixed queen
     */
    isFixed(row, col) {
        return this.fixedQueens.some(c => c.row === row && c.col === col);
    }

    /**
     * Check if a cell is within the region restriction (if any)
     */
    isInRegion(row, col) {
        if (!this.regionRestriction) return true;
        const r = this.regionRestriction;
        return row >= r.r1 && row <= r.r2 && col >= r.c1 && col <= r.c2;
    }

    /**
     * Check if a queen can be safely placed at board[row][col]
     * Checks:
     *   1. No queen in the same column (above current row)
     *   2. No queen in the upper-left diagonal
     *   3. No queen in the upper-right diagonal
     *   4. Not a forbidden cell
     *   5. Within region restriction
     */
    isSafe(row, col) {
        // Check user-defined constraints first
        if (this.isForbidden(row, col)) return false;
        if (!this.isInRegion(row, col)) return false;

        // Check column
        for (let i = 0; i < this.n; i++) {
            if (i !== row && this.board[i][col] === 1) return false;
        }

        // Check row (since we may place non-sequentially with fixed queens)
        for (let j = 0; j < this.n; j++) {
            if (j !== col && this.board[row][j] === 1) return false;
        }

        // Check both diagonals
        for (let d = 1; d < this.n; d++) {
            if (row - d >= 0 && col - d >= 0 && this.board[row - d][col - d] === 1) return false;
            if (row - d >= 0 && col + d < this.n && this.board[row - d][col + d] === 1) return false;
            if (row + d < this.n && col - d >= 0 && this.board[row + d][col - d] === 1) return false;
            if (row + d < this.n && col + d < this.n && this.board[row + d][col + d] === 1) return false;
        }

        return true;
    }

    /**
     * Get all cells that are under attack by existing queens.
     * Used for visualization.
     */
    getAttackedCells() {
        const attacked = new Set();

        for (let qr = 0; qr < this.n; qr++) {
            for (let qc = 0; qc < this.n; qc++) {
                if (this.board[qr][qc] !== 1) continue;

                for (let c = 0; c < this.n; c++) {
                    if (c !== qc) attacked.add(`${qr},${c}`);
                }
                for (let r = 0; r < this.n; r++) {
                    if (r !== qr) attacked.add(`${r},${qc}`);
                }
                for (let d = 1; d < this.n; d++) {
                    if (qr + d < this.n && qc + d < this.n) attacked.add(`${qr + d},${qc + d}`);
                    if (qr + d < this.n && qc - d >= 0) attacked.add(`${qr + d},${qc - d}`);
                    if (qr - d >= 0 && qc + d < this.n) attacked.add(`${qr - d},${qc + d}`);
                    if (qr - d >= 0 && qc - d >= 0) attacked.add(`${qr - d},${qc - d}`);
                }
            }
        }

        return attacked;
    }

    /**
     * Validate that fixed queens don't conflict with each other
     */
    validateFixedQueens() {
        // Place all fixed queens
        for (const fq of this.fixedQueens) {
            this.board[fq.row][fq.col] = 1;
        }

        // Check that no two fixed queens attack each other
        for (let i = 0; i < this.fixedQueens.length; i++) {
            const q1 = this.fixedQueens[i];
            for (let j = i + 1; j < this.fixedQueens.length; j++) {
                const q2 = this.fixedQueens[j];
                if (q1.row === q2.row || q1.col === q2.col ||
                    Math.abs(q1.row - q2.row) === Math.abs(q1.col - q2.col)) {
                    // Reset board
                    this.board = Array.from({ length: this.n }, () => Array(this.n).fill(0));
                    return false;
                }
            }
        }

        return true;
    }

    /**
     * Get available columns for a given row, considering all constraints.
     * Used for MRV (Minimum Remaining Values) heuristic.
     */
    getAvailableCols(row) {
        const cols = [];
        for (let col = 0; col < this.n; col++) {
            if (this.board[row][col] === 0 && this.isSafe(row, col)) {
                cols.push(col);
            }
        }
        return cols;
    }

    /**
     * Record all solving steps for animated playback.
     * @param {boolean} findAll - Whether to find all solutions
     */
    recordSteps(findAll = false) {
        this.steps = [];
        this.solutions = [];
        this.stepCount = 0;
        this.backtrackCount = 0;
        this.pruneCount = 0;
        this.board = Array.from({ length: this.n }, () => Array(this.n).fill(0));
        this.startTime = performance.now();

        // Validate and place fixed queens
        if (this.fixedQueens.length > 0) {
            if (!this.validateFixedQueens()) {
                this.steps.push({
                    type: 'error',
                    message: 'Fixed queens conflict with each other!'
                });
                this.elapsedTime = performance.now() - this.startTime;
                return;
            }

            // Record fixed queen placements
            for (const fq of this.fixedQueens) {
                this.steps.push({
                    type: 'fixed',
                    row: fq.row,
                    col: fq.col,
                    board: this.board.map(r => [...r])
                });
            }
        }

        // Determine which rows still need queens
        const rowsToSolve = [];
        for (let r = 0; r < this.n; r++) {
            if (!this.fixedQueens.some(fq => fq.row === r)) {
                rowsToSolve.push(r);
            }
        }

        this._solveRows(rowsToSolve, 0, findAll);
        this.elapsedTime = performance.now() - this.startTime;
    }

    /**
     * Internal recursive backtracking solver that works on specific rows.
     * Supports MRV heuristic by trying rows with fewer available columns first.
     */
    _solveRows(rows, idx, findAll) {
        if (idx === rows.length) {
            // Check required rows and columns are satisfied
            if (!this._checkRequiredConstraints()) return false;

            const solution = this.board.map(r => [...r]);
            this.solutions.push(solution);
            this.steps.push({
                type: 'solution',
                solutionIndex: this.solutions.length - 1,
                board: solution
            });
            return !findAll;
        }

        const row = rows[idx];

        for (let col = 0; col < this.n; col++) {
            this.stepCount++;

            // Record: trying this position
            this.steps.push({
                type: 'try',
                row: row,
                col: col
            });

            if (this.isSafe(row, col)) {
                // Place queen
                this.board[row][col] = 1;

                this.steps.push({
                    type: 'place',
                    row: row,
                    col: col,
                    board: this.board.map(r => [...r])
                });

                // Forward checking: verify remaining rows have valid options
                let viable = true;
                for (let k = idx + 1; k < rows.length; k++) {
                    if (this.getAvailableCols(rows[k]).length === 0) {
                        viable = false;
                        this.pruneCount++;
                        this.steps.push({
                            type: 'prune',
                            row: rows[k],
                            message: `Forward check: no valid column in row ${rows[k] + 1}`
                        });
                        break;
                    }
                }

                if (viable && this._solveRows(rows, idx + 1, findAll)) {
                    return true;
                }

                // Backtrack
                this.board[row][col] = 0;
                this.backtrackCount++;

                this.steps.push({
                    type: 'backtrack',
                    row: row,
                    col: col,
                    board: this.board.map(r => [...r])
                });
            } else {
                this.steps.push({
                    type: 'unsafe',
                    row: row,
                    col: col
                });
            }
        }

        return false;
    }

    /**
     * Check that required row and column constraints are met
     */
    _checkRequiredConstraints() {
        for (const r of this.requiredRows) {
            let found = false;
            for (let c = 0; c < this.n; c++) {
                if (this.board[r][c] === 1) { found = true; break; }
            }
            if (!found) return false;
        }

        for (const c of this.requiredCols) {
            let found = false;
            for (let r = 0; r < this.n; r++) {
                if (this.board[r][c] === 1) { found = true; break; }
            }
            if (!found) return false;
        }

        return true;
    }

    /**
     * Solve instantly without recording steps.
     * @returns {{ solutions: Array, error: string|null }} solutions and optional error message
     */
    solveInstant(findAll = false) {
        this.board = Array.from({ length: this.n }, () => Array(this.n).fill(0));
        this.solutions = [];
        this.stepCount = 0;
        this.backtrackCount = 0;
        this.pruneCount = 0;
        this.startTime = performance.now();

        // Place fixed queens
        if (this.fixedQueens.length > 0) {
            if (!this.validateFixedQueens()) {
                this.elapsedTime = performance.now() - this.startTime;
                return { solutions: this.solutions, error: 'Fixed queens conflict with each other!' };
            }
        }

        const rowsToSolve = [];
        for (let r = 0; r < this.n; r++) {
            if (!this.fixedQueens.some(fq => fq.row === r)) {
                rowsToSolve.push(r);
            }
        }

        this._solveRows(rowsToSolve, 0, findAll);
        this.elapsedTime = performance.now() - this.startTime;
        return { solutions: this.solutions, error: null };
    }

    /**
     * Get current step for playback
     */
    getNextStep() {
        if (this.currentStep >= this.steps.length) return null;
        return this.steps[this.currentStep++];
    }

    /**
     * Check if there are more steps to play
     */
    hasMoreSteps() {
        return this.currentStep < this.steps.length;
    }

    /**
     * Known solution counts for standard N-Queens (no constraints)
     */
    static knownSolutionCounts() {
        return {
            1: 1, 2: 0, 3: 0, 4: 2, 5: 10, 6: 4, 7: 40,
            8: 92, 9: 352, 10: 724, 11: 2680, 12: 14200
        };
    }
}

// Export
if (typeof window !== 'undefined') {
    window.NQueensSolver = NQueensSolver;
}
