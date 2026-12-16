import { copyText, showToast } from '../app.js';

export function initGradientGenerator() {
  const previewBox = document.getElementById('gradient-preview');
  const gradientTypeSelect = document.getElementById('gradient-type');
  const angleSlider = document.getElementById('gradient-angle');
  const angleVal = document.getElementById('angle-val');
  const angleGroup = document.getElementById('angle-group');
  const radialShapeSelect = document.getElementById('radial-shape');
  const radialShapeGroup = document.getElementById('radial-shape-group');
  const stopsBar = document.getElementById('gradient-stops-bar');
  const stopColorInput = document.getElementById('stop-color-input');
  const stopPosInput = document.getElementById('stop-pos-input');
  const stopPosVal = document.getElementById('stop-pos-val');
  const addStopBtn = document.getElementById('add-stop-btn');
  const removeStopBtn = document.getElementById('remove-stop-btn');
  const randomBtn = document.getElementById('random-gradient-btn');
  const fullscreenPreviewBtn = document.getElementById('fullscreen-preview-btn');
  const fullscreenModal = document.getElementById('fullscreen-gradient-modal');
  const closeFullscreenBtn = document.getElementById('close-fullscreen-btn');
  const presetsGrid = document.getElementById('gradient-presets-grid');

  const cssOutput = document.getElementById('output-css');
  const tailwindOutput = document.getElementById('output-tailwind');
  const scssOutput = document.getElementById('output-scss');
  const svgOutput = document.getElementById('output-svg');

  const copyCssBtn = document.getElementById('copy-css-btn');
  const copyTailwindBtn = document.getElementById('copy-tailwind-btn');
  const copyScssBtn = document.getElementById('copy-scss-btn');
  const copySvgBtn = document.getElementById('copy-svg-btn');

  if (!previewBox) return;

  // State
  let gradientType = 'linear'; // linear | radial | conic
  let angle = 135;
  let radialShape = 'circle at center';
  let stops = [
    { id: 1, color: '#6366F1', position: 0 },
    { id: 2, color: '#06B6D4', position: 100 }
  ];
  let activeStopIndex = 0;

  const PRESETS = [
    { name: 'Oceanic Wave', type: 'linear', angle: 135, stops: [{ color: '#2E3192', position: 0 }, { color: '#1BFFFF', position: 100 }] },
    { name: 'Sunset Glow', type: 'linear', angle: 90, stops: [{ color: '#FF512F', position: 0 }, { color: '#F09819', position: 100 }] },
    { name: 'Aurora Neon', type: 'linear', angle: 120, stops: [{ color: '#00F260', position: 0 }, { color: '#0575E6', position: 100 }] },
    { name: 'Cyberpunk Purple', type: 'linear', angle: 135, stops: [{ color: '#6366F1', position: 0 }, { color: '#EC4899', position: 50 }, { color: '#F43F5E', position: 100 }] },
    { name: 'Cosmic Radial', type: 'radial', angle: 0, radialShape: 'circle at center', stops: [{ color: '#8B5CF6', position: 0 }, { color: '#0F172A', position: 100 }] },
    { name: 'Golden Hour', type: 'linear', angle: 45, stops: [{ color: '#F59E0B', position: 0 }, { color: '#D97706', position: 50 }, { color: '#78350F', position: 100 }] },
    { name: 'Hyper Conic', type: 'conic', angle: 0, stops: [{ color: '#6366F1', position: 0 }, { color: '#06B6D4', position: 33 }, { color: '#10B981', position: 66 }, { color: '#6366F1', position: 100 }] },
    { name: 'Emerald Lustre', type: 'linear', angle: 160, stops: [{ color: '#10B981', position: 0 }, { color: '#047857', position: 100 }] },
    { name: 'Midnight Deep', type: 'linear', angle: 180, stops: [{ color: '#1E293B', position: 0 }, { color: '#0F172A', position: 100 }] },
    { name: 'Peach Breeze', type: 'linear', angle: 60, stops: [{ color: '#F43F5E', position: 0 }, { color: '#FBBF24', position: 100 }] },
    { name: 'Electric Violet', type: 'radial', angle: 0, radialShape: 'ellipse at top', stops: [{ color: '#C084FC', position: 0 }, { color: '#3B82F6', position: 60 }, { color: '#1E1B4B', position: 100 }] },
    { name: 'DesignBench Signature', type: 'linear', angle: 135, stops: [{ color: '#6366F1', position: 0 }, { color: '#06B6D4', position: 100 }] }
  ];

  // Render presets buttons
  if (presetsGrid) {
    presetsGrid.innerHTML = '';
    PRESETS.forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'btn btn-secondary btn-sm';
      btn.style.display = 'flex';
      btn.style.alignItems = 'center';
      btn.style.gap = '8px';
      btn.style.textAlign = 'left';
      btn.innerHTML = `
        <span style="width: 20px; height: 20px; border-radius: 4px; display: inline-block; background: ${generateCssString(p.type, p.angle, p.radialShape || radialShape, p.stops)}; border: 1px solid var(--border);"></span>
        <span>${p.name}</span>
      `;
      btn.addEventListener('click', () => {
        gradientType = p.type;
        gradientTypeSelect.value = p.type;
        angle = p.angle || 135;
        angleSlider.value = angle;
        angleVal.textContent = `${angle}°`;
        if (p.radialShape) radialShape = p.radialShape;
        stops = JSON.parse(JSON.stringify(p.stops));
        activeStopIndex = 0;
        updateAll();
        showToast(`Loaded preset "${p.name}"`, 'info', 1500);
      });
      presetsGrid.appendChild(btn);
    });
  }

  // Type change
  gradientTypeSelect.addEventListener('change', () => {
    gradientType = gradientTypeSelect.value;
    angleGroup.style.display = gradientType === 'linear' || gradientType === 'conic' ? 'block' : 'none';
    radialShapeGroup.style.display = gradientType === 'radial' ? 'block' : 'none';
    updateAll();
  });

  // Angle slider
  angleSlider.addEventListener('input', () => {
    angle = parseInt(angleSlider.value, 10);
    angleVal.textContent = `${angle}°`;
    updateAll();
  });

  // Radial shape
  radialShapeSelect.addEventListener('change', () => {
    radialShape = radialShapeSelect.value;
    updateAll();
  });

  // Stop position
  stopPosInput.addEventListener('input', () => {
    const val = parseInt(stopPosInput.value, 10);
    stopPosVal.textContent = `${val}%`;
    stops[activeStopIndex].position = val;
    sortStops();
    updateAll();
  });

  // Stop color
  stopColorInput.addEventListener('input', () => {
    stops[activeStopIndex].color = stopColorInput.value;
    updateAll();
  });

  // Add stop
  addStopBtn.addEventListener('click', () => {
    if (stops.length >= 10) {
      showToast('Maximum 10 stops reached', 'warning');
      return;
    }
    const newPos = Math.round((stops[0].position + stops[stops.length - 1].position) / 2);
    stops.push({ id: Date.now(), color: getRandomColor(), position: newPos });
    sortStops();
    activeStopIndex = stops.findIndex(s => s.position === newPos);
    updateAll();
    showToast('Color stop added', 'success', 1500);
  });

  // Remove stop
  removeStopBtn.addEventListener('click', () => {
    if (stops.length <= 2) {
      showToast('Gradients need at least 2 color stops', 'error');
      return;
    }
    stops.splice(activeStopIndex, 1);
    activeStopIndex = Math.max(0, activeStopIndex - 1);
    updateAll();
    showToast('Stop removed', 'info', 1500);
  });

  // Randomize
  randomBtn.addEventListener('click', () => {
    const types = ['linear', 'linear', 'radial', 'conic'];
    gradientType = types[Math.floor(Math.random() * types.length)];
    gradientTypeSelect.value = gradientType;
    angle = Math.floor(Math.random() * 360);
    angleSlider.value = angle;
    angleVal.textContent = `${angle}°`;

    const stopCount = 2 + Math.floor(Math.random() * 2);
    stops = [];
    for (let i = 0; i < stopCount; i++) {
      stops.push({
        id: Date.now() + i,
        color: getRandomColor(),
        position: Math.round((100 / (stopCount - 1)) * i)
      });
    }
    activeStopIndex = 0;
    updateAll();
    showToast('Generated random gradient!', 'success', 1500);
  });

  // Fullscreen Preview
  if (fullscreenPreviewBtn && fullscreenModal && closeFullscreenBtn) {
    fullscreenPreviewBtn.addEventListener('click', () => {
      fullscreenModal.style.display = 'flex';
      fullscreenModal.style.background = generateCssString(gradientType, angle, radialShape, stops);
    });
    closeFullscreenBtn.addEventListener('click', () => {
      fullscreenModal.style.display = 'none';
    });
  }

  // Copy Buttons
  if (copyCssBtn) copyCssBtn.addEventListener('click', () => copyText(cssOutput.textContent, 'CSS copied!'));
  if (copyTailwindBtn) copyTailwindBtn.addEventListener('click', () => copyText(tailwindOutput.textContent, 'Tailwind arbitrary value copied!'));
  if (copyScssBtn) copyScssBtn.addEventListener('click', () => copyText(scssOutput.textContent, 'SCSS variable copied!'));
  if (copySvgBtn) copySvgBtn.addEventListener('click', () => copyText(svgOutput.textContent, 'SVG linearGradient copied!'));

  function sortStops() {
    stops.sort((a, b) => a.position - b.position);
  }

  function getRandomColor() {
    return '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
  }

  function generateCssString(type, ang, shape, stopList) {
    const stopsStr = stopList.map(s => `${s.color} ${s.position}%`).join(', ');
    if (type === 'linear') {
      return `linear-gradient(${ang}deg, ${stopsStr})`;
    } else if (type === 'radial') {
      return `radial-gradient(${shape}, ${stopsStr})`;
    } else if (type === 'conic') {
      return `conic-gradient(from ${ang}deg, ${stopsStr})`;
    }
    return `linear-gradient(${ang}deg, ${stopsStr})`;
  }

  function updateAll() {
    const currentCss = generateCssString(gradientType, angle, radialShape, stops);
    previewBox.style.background = currentCss;

    // Update active stop inputs
    const currentStop = stops[activeStopIndex] || stops[0];
    stopColorInput.value = currentStop.color;
    stopPosInput.value = currentStop.position;
    stopPosVal.textContent = `${currentStop.position}%`;

    // Render stop markers on bar
    renderStopsBar();

    // Generate Outputs
    const fullCss = `background: ${stops[0].color};\nbackground: ${currentCss};`;
    cssOutput.textContent = fullCss;

    // Tailwind
    const twEscaped = currentCss.replace(/\s+/g, '_');
    tailwindOutput.textContent = `bg-[${twEscaped}]`;

    // SCSS
    scssOutput.textContent = `$gradient-primary: ${currentCss};`;

    // SVG
    const svgStops = stops.map(s => `    <stop offset="${s.position}%" stop-color="${s.color}"/>`).join('\n');
    svgOutput.textContent = `<linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">\n${svgStops}\n</linearGradient>`;
  }

  function renderStopsBar() {
    stopsBar.style.background = `linear-gradient(to right, ${stops.map(s => `${s.color} ${s.position}%`).join(', ')})`;
    // Clear old markers
    stopsBar.querySelectorAll('.stop-marker').forEach(m => m.remove());

    stops.forEach((s, idx) => {
      const marker = document.createElement('div');
      marker.className = `stop-marker ${idx === activeStopIndex ? 'active' : ''}`;
      marker.style.left = `${s.position}%`;
      marker.style.backgroundColor = s.color;
      marker.title = `Stop ${idx + 1}: ${s.color} (${s.position}%)`;

      marker.addEventListener('click', (e) => {
        e.stopPropagation();
        activeStopIndex = idx;
        updateAll();
      });

      stopsBar.appendChild(marker);
    });
  }

  // Initial update
  updateAll();
}

document.addEventListener('DOMContentLoaded', initGradientGenerator);
