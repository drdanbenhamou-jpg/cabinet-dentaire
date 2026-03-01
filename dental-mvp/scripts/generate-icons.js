// scripts/generate-icons.js
// Run with: node scripts/generate-icons.js
// Generates placeholder PWA icons — replace with your real logo after

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const SIZES = [72, 96, 128, 144, 152, 192, 384, 512];
const OUTPUT_DIR = path.join(__dirname, '../public/icons');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

for (const size of SIZES) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, '#1a5276');
  gradient.addColorStop(1, '#2980b9');
  ctx.fillStyle = gradient;

  // Rounded rectangle
  const radius = size * 0.2;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(size - radius, 0);
  ctx.quadraticCurveTo(size, 0, size, radius);
  ctx.lineTo(size, size - radius);
  ctx.quadraticCurveTo(size, size, size - radius, size);
  ctx.lineTo(radius, size);
  ctx.quadraticCurveTo(0, size, 0, size - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();

  // Tooth emoji
  ctx.font = `${size * 0.55}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🦷', size / 2, size / 2);

  const buffer = canvas.toBuffer('image/png');
  const filename = path.join(OUTPUT_DIR, `icon-${size}x${size}.png`);
  fs.writeFileSync(filename, buffer);
  console.log(`✅ Generated: icon-${size}x${size}.png`);
}

console.log('\n✅ All icons generated in public/icons/');
console.log('💡 Replace with your real logo for production!');
