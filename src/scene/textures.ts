import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

type Paint = (context: CanvasRenderingContext2D, width: number, height: number) => void;

function paint(width: number, height: number, draw: Paint, isColor: boolean): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  if (isColor) texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const speck = (context: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) => {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, size, 0, Math.PI * 2);
  context.fill();
};

/** Pale clay with specks and smears. The smears also make it visible that the pot is turning. */
export const clayColor = () =>
  paint(512, 256, (context, width, height) => {
    context.fillStyle = '#f4efe9';
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 90; i++) {
      const [x, y, length] = [Math.random() * width, Math.random() * height, 40 + Math.random() * 130];
      context.fillStyle = Math.random() < 0.5 ? 'rgb(120 80 55 / 0.10)' : 'rgb(255 255 255 / 0.22)';
      // Drawn twice, so that smears continue across the seam.
      for (const start of [x, x - width]) context.fillRect(start, y, length, 1 + Math.random() * 4);
    }
    for (let i = 0; i < 420; i++) {
      speck(context, Math.random() * width, Math.random() * height, 0.4 + Math.random() * 0.8, 'rgb(70 40 25 / 0.35)');
    }
  }, true);

/** Fine ridges that fingers leave on a turning pot. */
export const clayRidges = () =>
  paint(8, 512, (context, width, height) => {
    let value = 128;
    for (let y = 0; y < height; y++) {
      value += (128 - value) * 0.12 + (Math.random() - 0.5) * 46;
      const ridge = value + Math.sin((y / height) * Math.PI * 2 * 26) * 26;
      context.fillStyle = `rgb(${ridge} ${ridge} ${ridge})`;
      context.fillRect(0, y, width, 1);
    }
  }, false);

/** Shallow marks from fingertips, on pots that never were on a wheel. */
export const clayDents = () =>
  paint(512, 256, (context, width, height) => {
    context.fillStyle = 'rgb(128 128 128)';
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 260; i++) {
      const [x, y, size] = [Math.random() * width, Math.random() * height, 10 + Math.random() * 16];
      const shade = Math.random() < 0.6 ? '60 60 60' : '200 200 200';
      // Drawn on both sides of the seam.
      for (const at of [x - width, x, x + width]) {
        const gradient = context.createRadialGradient(at, y, 0, at, y, size);
        gradient.addColorStop(0, `rgb(${shade} / 0.22)`);
        gradient.addColorStop(1, `rgb(${shade} / 0)`);
        context.fillStyle = gradient;
        context.fillRect(at - size, y - size, size * 2, size * 2);
      }
    }
  }, false);

/** The top of the wheel, seen from above: pale plaster with rings and dried splashes of clay. */
export const plateSurface = () =>
  paint(512, 512, (context, width, height) => {
    context.fillStyle = '#e4e0d6';
    context.fillRect(0, 0, width, height);
    const middle = width / 2;
    for (let radius = 34; radius < middle; radius += 34) {
      context.strokeStyle = 'rgb(90 80 70 / 0.22)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(middle, middle, radius, 0, Math.PI * 2);
      context.stroke();
    }
    for (let i = 0; i < 260; i++) {
      const [x, y] = [Math.random() * width, Math.random() * height];
      speck(context, x, y, 0.8 + Math.random() ** 4 * 9, 'rgb(150 105 80 / 0.28)');
    }
  }, true);

export const woodGrain = () =>
  paint(512, 256, (context, width, height) => {
    context.fillStyle = '#b98a5c';
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 170; i++) {
      const y = Math.random() * height;
      context.strokeStyle = Math.random() < 0.6 ? 'rgb(95 58 28 / 0.16)' : 'rgb(240 205 160 / 0.14)';
      context.lineWidth = 0.6 + Math.random() * 2;
      context.beginPath();
      context.moveTo(0, y);
      const bend = (Math.random() - 0.5) * 16;
      context.bezierCurveTo(width * 0.3, y + bend, width * 0.7, y - bend, width, y);
      context.stroke();
    }
  }, true);

export const plaster = () =>
  paint(256, 256, (context, width, height) => {
    context.fillStyle = '#e9dcc8';
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < 500; i++) {
      const color = Math.random() < 0.5 ? 'rgb(255 250 240 / 0.10)' : 'rgb(150 120 90 / 0.05)';
      speck(context, Math.random() * width, Math.random() * height, 3 + Math.random() * 14, color);
    }
  }, true);

/** Dark in the middle and clear at the edge. */
export const softShade = () =>
  paint(128, 128, (context, width, height) => {
    const gradient = context.createRadialGradient(width / 2, height / 2, width * 0.25, width / 2, height / 2, width / 2);
    gradient.addColorStop(0, 'rgb(40 22 10 / 0.6)');
    gradient.addColorStop(1, 'rgb(40 22 10 / 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }, true);
