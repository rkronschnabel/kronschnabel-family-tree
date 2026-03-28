/**
 * data.js — loads family.json and builds a D3 hierarchy
 */

async function loadFamily() {
  const res = await fetch('data/family.json');
  if (!res.ok) throw new Error('Could not load family.json');
  const json = await res.json();
  return json.people;
}

/**
 * Convert the flat people array into a d3.hierarchy root node.
 * Uses d3.stratify() keyed on id / parentId.
 */
function buildHierarchy(people) {
  const stratify = d3.stratify()
    .id(d => d.id)
    .parentId(d => d.parentId);
  return stratify(people);
}

/**
 * Return a map of id → person for quick lookups.
 */
function buildIndex(people) {
  return new Map(people.map(p => [p.id, p]));
}
