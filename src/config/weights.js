module.exports = {
  W_FIXED: 1000,
  W_UNFILLED: 12,
  W_GAP: 8,
  W_SINGLE_ROLE: 10,
  W_MULTI_PENALTY: 10, // applied as negative when multi-role
  W_QUAL: 50,
  W_SKILL: 5,
  W_PREF: 3,
  W_CONTINUITY: 2,
  W_BALANCE: 2,
  W_COST: 1,       // subtract cost_norm * W_COST
  W_OVERTIME: 6,   // subtract
  W_CONSEC: 3,     // subtract
  W_NO_DOUBLE: 1000, // treat as infeasible or heavy negative
  W_BREAK: -2      // small negative when shift > 6h (requires break)
};