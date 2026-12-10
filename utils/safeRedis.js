const withTimeout = (promise, ms = 1500) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Redis operation timeout")), ms),
    ),
  ]);

const safeRedisOp = async (fn, label) => {
  try {
    return await withTimeout(fn(), 1500);
  } catch (err) {
    console.warn(`Redis ${label} skipped:`, err.message);
    return null;
  }
};
module.exports = { safeRedisOp, withTimeout };