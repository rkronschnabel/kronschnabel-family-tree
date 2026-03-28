/**
 * tree.js — D3-powered interactive family tree renderer
 *
 * Usage:
 *   const t = new FamilyTree('#tree-canvas', onClickCallback);
 *   t.render(hierarchyRoot);
 *   t.highlight('3');   // zoom to & pulse node with id '3'
 *   t.clearHighlight();
 */
class FamilyTree {
  constructor(svgSelector, onNodeClick) {
    this.svgEl    = document.querySelector(svgSelector);
    this.svg      = d3.select(this.svgEl);
    this.onNodeClick = onNodeClick;
    this.root     = null;
    this.nodeSize = [190, 210];   // [horizontal gap, vertical gap]
    this.nodeR    = 35;           // circle radius

    // Container group — all drawing happens here so zoom transforms it
    this.g = this.svg.append('g').attr('class', 'tree-root');

    // Set up zoom / pan
    this.zoom = d3.zoom()
      .scaleExtent([0.1, 3])
      .on('zoom', e => this.g.attr('transform', e.transform));

    this.svg.call(this.zoom);

    // Click on empty SVG area → clear highlight
    this.svg.on('click', () => this._clearHighlightOnly());
  }

  // ── Public API ───────────────────────────────────────────

  render(root) {
    this.root = root;

    // Compute tree layout
    const layout = d3.tree().nodeSize(this.nodeSize);
    layout(root);

    this._buildDefs(root);
    this._drawLinks(root);
    this._drawNodes(root);
    this._fitView(root);
  }

  highlight(id) {
    const match = this.root.descendants().find(d => d.data.id === id);
    if (!match) return false;

    // Pulse all nodes off, then on the match
    this.g.selectAll('.node').classed('highlighted', false);
    this.g.selectAll('.node')
      .filter(d => d.data.id === id)
      .classed('highlighted', true);

    // Animated zoom to the node
    const w = this.svgEl.clientWidth;
    const h = this.svgEl.clientHeight;
    const scale = 1.2;
    const tx = w / 2 - match.x * scale;
    const ty = h / 2 - match.y * scale;

    this.svg.transition().duration(700).ease(d3.easeCubicInOut)
      .call(this.zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));

    return true;
  }

  clearHighlight() {
    this.g.selectAll('.node').classed('highlighted', false);
  }

  // ── Private helpers ──────────────────────────────────────

  _clearHighlightOnly() {
    this.g.selectAll('.node').classed('highlighted', false);
  }

  _fitView(root) {
    const nodes = root.descendants();
    const xs = nodes.map(d => d.x);
    const ys = nodes.map(d => d.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const treeW = maxX - minX + this.nodeR * 2 + 160;
    const treeH = maxY - minY + this.nodeR * 2 + 120;

    const w = this.svgEl.clientWidth;
    const h = this.svgEl.clientHeight;

    const scale = Math.min(0.9, Math.min(w / treeW, h / treeH));
    const tx = w / 2 - ((minX + maxX) / 2) * scale;
    const ty = 40 - minY * scale;

    this.svg.call(
      this.zoom.transform,
      d3.zoomIdentity.translate(tx, ty).scale(scale)
    );
  }

  _buildDefs(root) {
    const defs = this.svg.select('defs').empty()
      ? this.svg.append('defs')
      : this.svg.select('defs');

    root.descendants().forEach(d => {
      // Clip path for photo circle
      if (defs.select(`#clip-${d.data.id}`).empty()) {
        defs.append('clipPath')
          .attr('id', `clip-${d.data.id}`)
          .append('circle')
          .attr('r', this.nodeR);
      }
    });
  }

  _drawLinks(root) {
    this.g.selectAll('.link')
      .data(root.links())
      .join('path')
      .attr('class', 'link')
      .attr('d', d3.linkVertical()
        .x(d => d.x)
        .y(d => d.y));
  }

  _drawNodes(root) {
    const r = this.nodeR;

    const node = this.g.selectAll('.node')
      .data(root.descendants(), d => d.data.id)
      .join('g')
      .attr('class', 'node')
      .attr('transform', d => `translate(${d.x},${d.y})`)
      .on('click', (event, d) => {
        event.stopPropagation();
        // Toggle highlight
        const isHighlighted = d3.select(event.currentTarget).classed('highlighted');
        this.g.selectAll('.node').classed('highlighted', false);
        if (!isHighlighted) {
          d3.select(event.currentTarget).classed('highlighted', true);
        }
        this.onNodeClick(d.data);
      });

    // Photo image (clipped to circle)
    node.append('image')
      .attr('href', d => d.data.photo || 'photos/placeholder.svg')
      .attr('x', -r).attr('y', -r)
      .attr('width', r * 2).attr('height', r * 2)
      .attr('clip-path', d => `url(#clip-${d.data.id})`)
      .attr('preserveAspectRatio', 'xMidYMid slice');

    // Border circle (drawn on top of image so hover effects show)
    node.append('circle')
      .attr('class', 'node-circle')
      .attr('r', r);

    // Full name (may be two lines for long names)
    const names = node.append('text')
      .attr('class', 'node-name')
      .attr('y', r + 17);

    names.each(function(d) {
      const el = d3.select(this);
      const parts = d.data.name.split(' ');
      // Split at ~14 chars
      let line1 = '', line2 = '';
      for (const word of parts) {
        if (line1.length === 0 || (line1 + ' ' + word).length <= 14) {
          line1 += (line1 ? ' ' : '') + word;
        } else {
          line2 += (line2 ? ' ' : '') + word;
        }
      }
      el.append('tspan').attr('x', 0).attr('dy', 0).text(line1);
      if (line2) el.append('tspan').attr('x', 0).attr('dy', '1.2em').text(line2);
    });

    // Born – died
    node.append('text')
      .attr('class', 'node-years')
      .attr('y', r + 46)
      .text(d => {
        const b = d.data.born || '?';
        const died = d.data.died ? ` – ${d.data.died}` : (d.data.born ? ' – ' : '');
        return `${b}${died}`;
      });

    // Spouse name (italicised, one line)
    node.filter(d => d.data.spouse)
      .append('text')
      .attr('class', 'node-spouse')
      .attr('y', r + 60)
      .text(d => `♥ ${d.data.spouse.name.split(' ')[0]} ${d.data.spouse.name.split(' ').slice(-1)[0]}`);
  }
}
