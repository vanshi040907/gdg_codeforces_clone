// Competitive-programming token comparison: whitespace is ignored;
// token spelling, order, case and number of tokens must still match.
// Problems requiring floating-point/custom checking need another checker.
export function compareOutput(actual, expected) {
  const a = actual.match(/\S+/gu) || [];
  const b = expected.match(/\S+/gu) || [];

  if (a.length !== b.length) {
    return false;
  }

  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }

  return true;
}
