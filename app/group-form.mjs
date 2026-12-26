export const parsePeople = (value) =>
  String(value || "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
export const finishPerson = (value) => {
  const names = parsePeople(value);
  return names.length ? names.join(", ") + ", " : "";
};
export function suggestPeople(value, names) {
  const parts = String(value).split(","),
    query = parts.pop().trim().toLowerCase(),
    selected = new Set(parts.map((n) => n.trim().toLowerCase()));
  return [...new Set(names)].filter(
    (n) =>
      !selected.has(n.toLowerCase()) &&
      n.toLowerCase().includes(query) &&
      n.toLowerCase() !== "you",
  );
}
export function acceptPerson(value, name) {
  const names = parsePeople(String(value).split(",").slice(0, -1).join(","));
  if (!names.some((n) => n.toLowerCase() === name.toLowerCase()))
    names.push(name);
  return finishPerson(names.join(","));
}
