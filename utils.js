/**
 * N-Queens Solver — Shared Utilities
 * Common helper functions used by both the solver engine and the UI controller.
 */

// ============================================
// Position & Conflict Helpers
// ============================================

/**
 * Check if a position exists in a list of {row, col} objects.
 */
function hasPosition(list, row, col) {
    return list.some(item => item.row === row && item.col === col);
}

/**
 * Find the index of a position in a list of {row, col} objects.
 * Returns -1 if not found.
 */
function findPositionIndex(list, row, col) {
    return list.findIndex(item => item.row === row && item.col === col);
}

/**
 * Check if any item in a list of {row, col} objects has the given row.
 */
function hasRow(list, row) {
    return list.some(item => item.row === row);
}

/**
 * Check if two queen positions conflict (same row, col, or diagonal).
 */
function queensConflict(r1, c1, r2, c2) {
    return r1 === r2 || c1 === c2 || Math.abs(r1 - r2) === Math.abs(c1 - c2);
}

/**
 * Check if a position is within a rectangular region restriction.
 * Returns true if there is no region restriction or the position is inside.
 */
function isInRegion(row, col, regionRestriction) {
    if (!regionRestriction) return true;
    const r = regionRestriction;
    return row >= r.r1 && row <= r.r2 && col >= r.c1 && col <= r.c2;
}

// ============================================
// Board Helpers
// ============================================

/**
 * Create an empty N×N board (2D array filled with 0).
 */
function createEmptyBoard(n) {
    return Array.from({ length: n }, () => Array(n).fill(0));
}

/**
 * Compute the set of attacked cells given a board state.
 * Returns a Set of "row,col" strings for all cells under attack.
 */
function computeAttackedCells(boardState, n) {
    const attacked = new Set();

    for (let qr = 0; qr < n; qr++) {
        for (let qc = 0; qc < n; qc++) {
            if (boardState[qr][qc] !== 1) continue;

            // Row attacks
            for (let c = 0; c < n; c++) {
                if (c !== qc) attacked.add(`${qr},${c}`);
            }
            // Column attacks
            for (let r = 0; r < n; r++) {
                if (r !== qr) attacked.add(`${r},${qc}`);
            }
            // Diagonal attacks
            for (let d = 1; d < n; d++) {
                if (qr + d < n && qc + d < n) attacked.add(`${qr + d},${qc + d}`);
                if (qr + d < n && qc - d >= 0) attacked.add(`${qr + d},${qc - d}`);
                if (qr - d >= 0 && qc + d < n) attacked.add(`${qr - d},${qc + d}`);
                if (qr - d >= 0 && qc - d >= 0) attacked.add(`${qr - d},${qc - d}`);
            }
        }
    }

    return attacked;
}

/**
 * Iterate over every cell of an N×N board, calling callback(row, col) for each.
 */
function forEachCell(n, callback) {
    for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
            callback(row, col);
        }
    }
}

// ============================================
// DOM Helpers (UI-facing)
// ============================================

/**
 * Get the base CSS class string for a cell based on its position.
 */
function getCellBaseClass(row, col) {
    return `cell ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
}

/**
 * Remove the 3D queen element from a cell, if present.
 */
function removeQueenFromCell(cell) {
    const queen = cell.querySelector('.queen-3d');
    if (queen) queen.remove();
}

/**
 * Apply constraint visual classes (forbidden, region) to a cell element.
 */
function applyConstraintClasses(cell, row, col, forbiddenCells, regionRestriction) {
    if (hasPosition(forbiddenCells, row, col)) {
        cell.classList.add('forbidden');
    }
    if (regionRestriction && isInRegion(row, col, regionRestriction)) {
        cell.classList.add('in-region');
    }
}

// ============================================
// Export for non-module environments
// ============================================
if (typeof window !== 'undefined') {
    window.NQueensUtils = {
        hasPosition,
        findPositionIndex,
        hasRow,
        queensConflict,
        isInRegion,
        createEmptyBoard,
        computeAttackedCells,
        forEachCell,
        getCellBaseClass,
        removeQueenFromCell,
        applyConstraintClasses
    };
}
