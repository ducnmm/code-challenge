/**
 * Problem 4: Three ways to sum to n
 *
 * Each function returns the summation from 1 to n.
 * e.g. sum_to_n(5) === 1 + 2 + 3 + 4 + 5 === 15
 */

/**
 * Approach A: Mathematical Formula (Gauss's Formula)
 *
 * Uses the well-known formula: n * (n + 1) / 2
 *
 * Time Complexity:  O(1) - constant time, single arithmetic operation
 * Space Complexity: O(1) - no additional memory used
 *
 * This is the most efficient approach as it computes the result
 * directly without any iteration or recursion overhead.
 * Handles negative numbers by returning 0 (sum of 1..n where n < 1 is 0).
 */
function sum_to_n_a(n: number): number {
    if (n <= 0) return 0;
    return (n * (n + 1)) / 2;
}

/**
 * Approach B: Iterative Loop
 *
 * Iterates from 1 to n, accumulating the sum in a variable.
 *
 * Time Complexity:  O(n) - linear, iterates through all numbers from 1 to n
 * Space Complexity: O(1) - only uses a single accumulator variable
 *
 * A straightforward and readable approach. While not as efficient as the
 * formula, it avoids potential issues with very large numbers and is
 * easy to understand and debug.
 */
function sum_to_n_b(n: number): number {
    if (n <= 0) return 0;
    let sum = 0;
    for (let i = 1; i <= n; i++) {
        sum += i;
    }
    return sum;
}

/**
 * Approach C: Tail-Recursive
 *
 * Uses recursion with a tail-call pattern and an accumulator.
 *
 * Time Complexity:  O(n) - makes n recursive calls
 * Space Complexity: O(n) - call stack grows linearly with n
 *                   (O(1) if the engine supports tail-call optimization)
 *
 * Demonstrates a functional programming style. The tail-recursive pattern
 * with an accumulator ensures the recursive call is in tail position,
 * allowing engines that support TCO (like Safari/JSC) to optimize it to
 * constant stack space. However, V8 (Node.js/Chrome) does NOT support TCO,
 * so this will still use O(n) stack space in practice and may cause a
 * stack overflow for very large values of n.
 */
function sum_to_n_c(n: number): number {
    if (n <= 0) return 0;

    function helper(current: number, accumulator: number): number {
        if (current === 0) return accumulator;
        return helper(current - 1, accumulator + current);
    }

    return helper(n, 0);
}

// --- Quick verification ---
console.log("sum_to_n_a(5) =", sum_to_n_a(5)); // 15
console.log("sum_to_n_b(5) =", sum_to_n_b(5)); // 15
console.log("sum_to_n_c(5) =", sum_to_n_c(5)); // 15

console.log("sum_to_n_a(10) =", sum_to_n_a(10)); // 55
console.log("sum_to_n_b(10) =", sum_to_n_b(10)); // 55
console.log("sum_to_n_c(10) =", sum_to_n_c(10)); // 55

console.log("sum_to_n_a(0) =", sum_to_n_a(0));   // 0
console.log("sum_to_n_b(0) =", sum_to_n_b(0));   // 0
console.log("sum_to_n_c(0) =", sum_to_n_c(0));   // 0

export { sum_to_n_a, sum_to_n_b, sum_to_n_c };
