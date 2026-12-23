import SVGPathCommander from 'svg-path-commander';
import svgpath from 'svgpath';

const STEPS = 6;

const outline = (curve) => {
  const points = [];
  let [x, y] = [0, 0];
  for (const [command, ...v] of curve) {
    if (command === 'M') points.push([v[0], v[1]]);
    if (command === 'C')
      for (let i = 1; i <= STEPS; i++) {
        const t = i / STEPS;
        const u = 1 - t;
        const mix = (from, a, b, to) => u ** 3 * from + 3 * u * u * t * a + 3 * u * t * t * b + t ** 3 * to;
        points.push([mix(x, v[0], v[2], v[4]), mix(y, v[1], v[3], v[5])]);
      }
    if (v.length) [x, y] = v.slice(-2);
  }
  return points;
};

const signedArea = (points) =>
  points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0) / 2;

const contains = (points, [x, y]) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};

export const alternateWinding = (path) => {
  const curves = SVGPathCommander.splitPath(SVGPathCommander.pathToAbsolute(explicitStarts(path))).map((part) => SVGPathCommander.pathToCurve(part));
  const shapes = curves.map((curve) => {
    const points = outline(curve);
    return { curve, points, area: signedArea(points) };
  });
  return shapes
    .map((shape) => {
      const depth = shapes.filter(
        (other) => other !== shape && Math.abs(other.area) > Math.abs(shape.area) && contains(other.points, shape.points[0]),
      ).length;
      const clockwise = depth % 2 === 0;
      const curve = shape.area > 0 === clockwise ? shape.curve : SVGPathCommander.reversePath(shape.curve);
      return `${SVGPathCommander.pathToString(curve, 2).replace(/z$/i, '')}Z`;
    })
    .join('');
};

export const explicitStarts = (path) => {
  let start = [0, 0];
  let reopened = false;
  return svgpath(path)
    .abs()
    .segments.map(([command, ...values]) => {
      const prefix = reopened && command !== 'M' && command.toUpperCase() !== 'Z' ? `M${start.join(' ')}` : '';
      if (command === 'M') start = values;
      reopened = command.toUpperCase() === 'Z';
      return `${prefix}${command}${values.map((value) => Number(value.toFixed(2))).join(' ')}`;
    })
    .join('');
};
