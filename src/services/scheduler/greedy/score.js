const weights = {
  W_FIXED: 1000,
  W_UNFILLED: 12,
  W_GAP: 8,
  W_SINGLE_ROLE: 10,
  W_MULTI_PENALTY: 10,
  W_QUAL: 50,
  W_SKILL: 5,
  W_PREF: 3,
  W_CONTINUITY: 2,
  W_BALANCE: 2,
  W_COST: 1,
  W_OVERTIME: 6,
  W_CONSEC: 3,
  W_NO_DOUBLE: 1000,
  W_BREAK: -2
};
const MAX_DAY_MINUTES = 660;

function computeScore(candidate, role, T_shift, context) {
  // Components
  const gap_norm = calculateGapNorm(role, T_shift, context.required);
  const unfilled_reduction = calculateUnfilledReduction(candidate, role, T_shift, context);
  const single_role = candidate.roles.length === 1 ? 1 : 0;
  const multi_role_penalty = 1 - single_role;
  const qual = candidate.roles.includes(role) ? 1 : 0;
  const skill = candidate.preferences[role] || 0.5; // assume 0-1
  const pref = skill; // placeholder
  const cost_norm = candidate.cost / 100; // normalize
  const overtime_norm = candidate.dailyMinutes / MAX_DAY_MINUTES; // placeholder
  const consecutive_long_days = 0; // placeholder
  const no_double_flag = candidate.noDoubleShift ? 1 : 0;
  const break_component = 0; // placeholder

  const score = 
    weights.W_FIXED * (role === 'Manager' ? 1 : 0) + // fixed roles
    weights.W_UNFILLED * unfilled_reduction +
    weights.W_GAP * gap_norm +
    weights.W_SINGLE_ROLE * single_role -
    weights.W_MULTI_PENALTY * multi_role_penalty +
    weights.W_QUAL * qual +
    weights.W_SKILL * skill +
    weights.W_PREF * pref +
    weights.W_CONTINUITY * 0 + // placeholder
    weights.W_BALANCE * 0 - // placeholder
    weights.W_COST * cost_norm -
    weights.W_OVERTIME * overtime_norm -
    weights.W_CONSEC * consecutive_long_days -
    weights.W_NO_DOUBLE * no_double_flag +
    weights.W_BREAK * break_component;

  return score;
}

function calculateGapNorm(role, T_shift, required) {
  // Urgency for role/time
  return (required[role] && required[role][T_shift] > 0) ? 1 : 0;
}

function calculateUnfilledReduction(candidate, role, T_shift, context) {
  // How many slots this fills
  return 1; // placeholder
}

module.exports = { computeScore };