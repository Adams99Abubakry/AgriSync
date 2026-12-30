const limits = new Map();
function allow(key, count) {
  const now = Date.now();
  let times = (limits.get(key) || []).filter((t) => now - t < 600000);
  if (times.length >= count)
    throw Error("Too many attempts. Try again after ten minutes.");
  limits.set(key, [...times, now]);
}
module.exports = { allow };
