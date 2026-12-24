/** Replaces a pattern and stops the build when it is missing, so a generator change is noticed. */
module.exports = function swap(code, pattern, replacement) {
  const next = code.replace(pattern, replacement);
  if (next === code) throw new Error(`luanui build: pattern not found: ${pattern}`);
  return next;
};
