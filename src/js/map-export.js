(() => {
  const dialog = document.getElementById('mapExport');
  const preview = dialog.querySelector('canvas');
  const error = dialog.querySelector('[role=alert]');
  const reset = document.getElementById('resetMap');
  const save = document.getElementById('saveMap');
  const image = document.createElement('canvas');
  const source = document.querySelector('link[rel=canonical]').href;
  const label = {ru:'Источник', en:'Source', es:'Fuente'}[document.documentElement.lang];
  let crop, start, mapId, credit;

  function snapshot(map) {
    const box = map.getBoundingClientRect();
    image.width = map.clientWidth;
    image.height = map.clientHeight;
    const ctx = image.getContext('2d');
    const tiles = map.querySelectorAll('.leaflet-tile');
    if (!tiles.length || map.querySelector('.leaflet-zoom-anim')) throw Error('Map not ready');
    const overlay = map.querySelector('.leaflet-overlay-pane canvas');
    if (!overlay) throw Error('Route not ready');
    for (const layer of [...tiles, overlay]) {
      const r = layer.getBoundingClientRect();
      if (r.right <= box.left || r.left >= box.right || r.bottom <= box.top || r.top >= box.bottom) continue;
      if (layer.tagName === 'IMG' && !layer.naturalWidth) throw Error('Tile not loaded');
      ctx.drawImage(layer, Math.round(r.left-box.left), Math.round(r.top-box.top), r.width, r.height);
    }
    for (const label of map.querySelectorAll('.ar-marker, .ar-airport')) {
      const r = label.getBoundingClientRect();
      const style = getComputedStyle(label);
      const x = r.left-box.left, y = r.top-box.top;
      ctx.fillStyle = style.backgroundColor;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, r.width, r.height, r.height/2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold ' + style.fontSize + ' sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.textContent, x+r.width/2, y+r.height/2);
    }
    credit = map.querySelector('.leaflet-control-attribution').textContent.trim();
    if (credit.includes('OpenStreetMap')) credit = '© OpenStreetMap contributors · openstreetmap.org/copyright';
  }

  function showCrop() {
    const ctx = preview.getContext('2d');
    ctx.drawImage(image, 0, 0);
    if (!crop) return;
    ctx.fillStyle = 'rgba(0,20,40,.55)';
    ctx.fillRect(0, 0, preview.width, preview.height);
    ctx.drawImage(image, ...crop, ...crop);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(...crop);
  }

  function fail() {
    error.hidden = false;
    preview.hidden = reset.hidden = save.hidden = true;
  }

  document.querySelectorAll('[data-map-export]').forEach(button => {
    button.onclick = async () => {
      const id = button.dataset.mapExport;
      error.hidden = true;
      preview.hidden = reset.hidden = save.hidden = false;
      start = crop = null;
      const map = document.getElementById(id);
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      try {
        const tiles = Array.from(map.querySelectorAll('.leaflet-tile'));
        await Promise.all(tiles.map(tile => tile.decode()));
        await new Promise(requestAnimationFrame);
        if (dialog.open) return;
        mapId = id;
        snapshot(map);
        preview.width = image.width;
        preview.height = image.height;
        showCrop();
      } catch {
        if (dialog.open) return;
        fail();
      } finally {
        button.disabled = false;
        button.removeAttribute('aria-busy');
      }
      dialog.showModal();
    };
  });

  function point(e) {
    const r = preview.getBoundingClientRect();
    return [Math.round(Math.min(1, Math.max(0, (e.clientX-r.left)/r.width))*preview.width),
      Math.round(Math.min(1, Math.max(0, (e.clientY-r.top)/r.height))*preview.height)];
  }
  preview.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    preview.setPointerCapture(e.pointerId);
    start = point(e);
  };
  preview.onpointermove = e => {
    if (!start || !e.isPrimary) return;
    const [x,y] = point(e);
    const [a,b] = start;
    crop = [Math.min(x,a), Math.min(y,b), Math.abs(x-a), Math.abs(y-b)];
    showCrop();
  };
  preview.onlostpointercapture = () => {
    start = null;
    if (crop && (crop[2] < 12 || crop[3] < 12)) reset.click();
  };
  reset.onclick = () => { crop = null; showCrop(); };

  save.onclick = () => {
    const area = crop || [0, 0, image.width, image.height];
    const out = document.createElement('canvas');
    const scale = Math.min(4096/area[3], Math.max(1, 640/area[2]));
    out.width = Math.round(area[2]*scale);
    const height = Math.round(area[3]*scale);
    out.height = height + 54;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(image, ...area, 0, 0, out.width, height);
    ctx.fillStyle = '#123353';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(label + ' · ' + source + '#' + mapId, 12, height+21, out.width-24);
    ctx.font = '13px Arial';
    ctx.fillText(credit, 12, height+42, out.width-24);
    try {
      out.toBlob(blob => {
        if (!blob) return fail();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'argentina-2027-' + mapId + '.jpg';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        dialog.close();
      }, 'image/jpeg', 0.94);
    } catch { fail(); }
  };
})();
