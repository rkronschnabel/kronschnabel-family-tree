/**
 * app.js — bootstraps the family tree app, wires search and profile panel
 */

let tree;
let allPeople = [];
let index;   // Map<id, person>

// ── Bootstrap ────────────────────────────────────────────────

async function init() {
  try {
    allPeople = await loadFamily();
    index     = buildIndex(allPeople);
    const root = buildHierarchy(allPeople);

    tree = new FamilyTree('#tree-canvas', showProfile);
    tree.render(root);

    wireSearch();
    wirePanel();
  } catch (err) {
    console.error('Failed to initialise family tree:', err);
    showError(err.message);
  }
}

// ── Search ───────────────────────────────────────────────────

function wireSearch() {
  const input   = document.getElementById('search');
  const noMatch = document.getElementById('no-match');
  let debounce;

  input.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      const q = input.value.trim().toLowerCase();
      noMatch.style.display = 'none';

      if (!q) {
        tree.clearHighlight();
        return;
      }

      const match = allPeople.find(p => p.name.toLowerCase().includes(q));
      if (match) {
        tree.highlight(match.id);
      } else {
        tree.clearHighlight();
        noMatch.style.display = 'block';
      }
    }, 220);
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      input.value = '';
      noMatch.style.display = 'none';
      tree.clearHighlight();
    }
  });
}

// ── Profile Panel ─────────────────────────────────────────────

function wirePanel() {
  document.getElementById('close-panel').addEventListener('click', e => {
    e.stopPropagation();
    hideProfile();
  });
  // Clicking the canvas closes the panel (tree.js also clears highlight)
  document.getElementById('tree-canvas').addEventListener('click', () => {
    hideProfile();
  });
}

function showProfile(person) {
  const panel = document.getElementById('profile-panel');

  // Photo
  const photo = document.getElementById('profile-photo');
  photo.src = person.photo || 'photos/placeholder.svg';
  photo.alt = person.name;

  // Name
  document.getElementById('profile-name').textContent = person.name;

  // Dates
  const born  = person.born  || null;
  const died  = person.died  || null;
  let dateStr = born || '';
  if (born && died)  dateStr = `${born} – ${died}`;
  if (born && !died) dateStr = `b. ${born}`;
  document.getElementById('profile-dates').textContent = dateStr;

  // Birth place
  document.getElementById('profile-birthplace').textContent = person.birthPlace || '';

  // Bio
  document.getElementById('bio-text').textContent = person.bio || '';

  // Spouse
  const spouseSection = document.getElementById('spouse-section');
  if (person.spouse) {
    document.getElementById('profile-spouse-name').textContent = person.spouse.name;
    const spouseDates = [
      person.spouse.born && `b. ${person.spouse.born}`,
      person.spouse.died && `d. ${person.spouse.died}`,
    ].filter(Boolean).join('  ');
    document.getElementById('profile-spouse-dates').textContent = spouseDates;
    spouseSection.hidden = false;
  } else {
    spouseSection.hidden = true;
  }

  // Parents
  const parentsSection = document.getElementById('parents-section');
  const parentChips    = document.getElementById('parent-chips');
  parentChips.innerHTML = '';

  if (person.parentId) {
    const parent = index.get(person.parentId);
    if (parent) addChip(parentChips, parent);
    // Also show other parent (if any sibling shares same parentId, parent is the same)
    // Spouse of parent is shown as the other parent
    if (parent && parent.spouse) {
      const spouseChip = document.createElement('span');
      spouseChip.className = 'relative-chip';
      spouseChip.textContent = parent.spouse.name;
      spouseChip.title = 'Spouse of ' + parent.name;
      parentChips.appendChild(spouseChip);
    }
    parentsSection.hidden = false;
  } else {
    parentsSection.hidden = true;
  }

  // Children
  const childrenSection = document.getElementById('children-section');
  const childChips      = document.getElementById('child-chips');
  childChips.innerHTML  = '';

  const children = allPeople.filter(p => p.parentId === person.id);
  if (children.length > 0) {
    children.forEach(c => addChip(childChips, c));
    childrenSection.hidden = false;
  } else {
    childrenSection.hidden = true;
  }

  // Siblings
  const siblingsSection = document.getElementById('siblings-section');
  const siblingChips    = document.getElementById('sibling-chips');
  siblingChips.innerHTML = '';

  if (person.parentId) {
    const siblings = allPeople.filter(
      p => p.parentId === person.parentId && p.id !== person.id
    );
    if (siblings.length > 0) {
      siblings.forEach(s => addChip(siblingChips, s));
      siblingsSection.hidden = false;
    } else {
      siblingsSection.hidden = true;
    }
  } else {
    siblingsSection.hidden = true;
  }

  panel.classList.add('open');
}

function addChip(container, person) {
  const chip = document.createElement('span');
  chip.className = 'relative-chip';
  chip.textContent = person.name;
  chip.title = `View ${person.name}`;
  chip.addEventListener('click', () => {
    showProfile(person);
    tree.highlight(person.id);
  });
  container.appendChild(chip);
}

function hideProfile() {
  document.getElementById('profile-panel').classList.remove('open');
}

function showError(msg) {
  document.body.innerHTML += `
    <div style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
      background:#1a2b1a;border:1px solid #c9a84c;border-radius:8px;padding:24px 32px;
      color:#f5f0e8;font-family:Georgia,serif;text-align:center;z-index:999;">
      <p style="color:#c9a84c;font-size:1.1rem;margin-bottom:8px;">Could not load tree</p>
      <p style="font-size:0.85rem;color:#b8a98a;">${msg}</p>
      <p style="font-size:0.78rem;color:#b8a98a;margin-top:12px;">
        Open this site through a local server:<br>
        <code style="color:#c9a84c;">npx serve .</code>
      </p>
    </div>`;
}

// ── Start ─────────────────────────────────────────────────────
init();
