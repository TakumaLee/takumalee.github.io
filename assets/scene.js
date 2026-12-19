// The cover image is a still from this scene. Draw again only while moving.
export function createScene(T, canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1.25, 0.1, 60);
  camera.position.z = 11.6;
  const body = new T.Group();
  scene.add(body);
  const light = (x, y, z, power, color) => {
    const lamp = new T.DirectionalLight(color, power);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  };
  scene.add(new T.HemisphereLight(0xfff8ef, 0xffd1b0, 1.38));
  light(-4, 6, 4, 2.12, 0xfff9ea);
  light(2, 4, -4, 2.7, 0xfff2dd);
  light(4, -1, 2, .39, 0xbccaff);

  const paint = (color, shininess = 38, specular = 0x292420) =>
    new T.MeshPhongMaterial({ color, shininess, specular });
  const orange = paint(0xff650d, 45, 0x5c3521);
  const dark = paint(0x27282a);
  const edge = paint(0x121314);
  const seam = paint(0x8c2d08);
  const white = paint(0xfff3dc);
  const add = (shape, material, x, y, z, parent = body) => {
    const mesh = new T.Mesh(shape, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Round the edges of a box while keeping the large planes exactly flat.
  function box(w, h, d, r, material, x, y, z, parent) {
    const n = 9;
    const geometry = new T.BoxGeometry(1, 1, 1, n, n, n);
    const { position, normal } = geometry.attributes;
    const p = new T.Vector3(), core = new T.Vector3();
    const half = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      core.set(Math.sign(p.x), Math.sign(p.y), Math.sign(p.z));
      p.addScaledVector(core, -1 / (2 * n)).normalize();
      core.multiply(half);
      normal.setXYZ(i, p.x, p.y, p.z);
      p.multiplyScalar(r).add(core);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    return add(geometry, material, x, y, z, parent);
  }

  // Two cast shells, a dark seam, and raised cooling fins on the right.
  box(3.38, 3.34, 2.3, .39, orange, 0, 0, -.34);
  box(3.35, 3.31, .66, .32, seam, 0, 0, .55);
  box(3.42, 3.38, 1.1, .36, orange, 0, 0, 1.11);
  for (let i = 0; i < 7; i++) {
    box(.06, 1.16, .098, .03, seam, 1.676, .38, -1 + .2 * i);
    box(.05, 1.11, .061, .024, dark, 1.687, .4, -1 + .2 * i);
  }
  box(2.98, 2.22, .53, .264, dark, 0, .28, 1.49);
  box(2.78, 2.04, .4, .199, edge, 0, .28, 1.58);
  const display = document.createElement('canvas');
  display.width = 768;
  display.height = 544;
  const ctx = display.getContext('2d');
  const glass = ctx.createLinearGradient(0, 0, 435, 540);
  glass.addColorStop(0, '#4b4d4b');
  glass.addColorStop(.42, '#262829');
  glass.addColorStop(1, '#101317');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.roundRect(0, 0, 768, 544, 72);
  ctx.fill();
  const pixel = (x, y, w, h, color = '#fff5d8') => {
    ctx.shadowColor = color + '50';
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.fillRect(384 + x * 22, 250 + y * 22, w * 22, h * 22);
  };
  for (const x of [-6, 4]) pixel(x, -4, 2, 4);
  pixel(-5, 2, 1, 1);
  pixel(4, 2, 1, 1);
  pixel(-4, 3, 1, 1);
  pixel(3, 3, 1, 1);
  pixel(-3, 4, 6, 1);
  for (const x of [-10, 7]) pixel(x, 1, 3, 1, '#ff8246');
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#00000020';
  for (let i = 0; i < 544; i += 6) ctx.fillRect(0, i, 768, 2);
  const texture = new T.CanvasTexture(display);
  texture.colorSpace = T.SRGBColorSpace;
  const screen = add(new T.PlaneGeometry(2.57, 1.82), new T.MeshBasicMaterial({ map: texture, alphaTest: .5 }), 0, .28, 1.786);
  let preview;

  function screenImage(image) {
    if (!image?.naturalWidth) return texture;
    if (preview) return preview;
    const panel = display.cloneNode();
    const pen = panel.getContext('2d');
    pen.beginPath();
    pen.roundRect(0, 0, 768, 544, 72);
    pen.clip();
    const width = 544 * image.naturalWidth / image.naturalHeight;
    pen.drawImage(image, (768 - width) * .75, 0, width, 544);
    pen.fillStyle = '#040a1950';
    for (let i = 0; i < 544; i += 6) pen.fillRect(0, i, 768, 2);
    preview = new T.CanvasTexture(panel);
    preview.colorSpace = T.SRGBColorSpace;
    return preview;
  }

  box(1.29, .118, .11, .05, seam, .57, -1.14, 1.619);
  box(1.23, .078, .08, .038, edge, .57, -1.13, 1.641);
  const button = (r, depth, x, z, mat) => {
    add(new T.CylinderGeometry(r, r, depth, 40), mat, x, -1.14, z).rotation.x = Math.PI / 2;
  };
  button(.183, .055, -1.07, 1.66, seam);
  button(.153, .113, -1.07, 1.7, white);
  button(.055, .027, -.67, 1.668, edge);
  button(.03, .016, -.67, 1.68, new T.MeshBasicMaterial({ color: 0xb5ff94 }));
  box(2.91, .49, 2.49, .19, dark, 0, -1.65, .06);
  box(3.13, .35, 2.64, .15, white, 0, -1.88, .08);

  const satellites = new T.Group();
  scene.add(satellites);
  const ring = add(new T.TorusGeometry(.37, .105, 20, 56), dark, -2.74, 1.49, 1.1, satellites);
  ring.rotation.set(.7, .37, .25);
  const cube = box(.58, .58, .58, .09, orange, 2.78, -1.72, .7, satellites);
  const orb = add(new T.SphereGeometry(.215, 32, 20), orange, 2.46, 2.02, .1, satellites);
  add(new T.SphereGeometry(.13, 24, 16), dark, -2.94, -1.67, .55, satellites);

  return {
    draw(x, y, scroll, width = canvas.width, image, approach = 0) {
      if (canvas.width !== width) renderer.setSize(width, Math.round(width * .8), false);
      screen.material.map = screenImage(image);
      // Straighten the tilted display before the camera reaches its glass.
      const tilt = 1 - Math.min(1, approach * 1.55);
      body.rotation.set((.22 + .14 * y) * tilt, (-.46 + .24 * x) * tilt,
        (.105 - .06 * x + .08 * scroll) * tilt, 'YXZ');
      body.position.y = (.46 + .28 * scroll) * tilt - .28;
      camera.position.z = 11.6 - 7.2 * approach * approach;
      satellites.scale.setScalar(Math.max(0, 1 - 3 * approach));
      satellites.rotation.z = approach * .7;
      satellites.position.set(.19 * x, -.17 * y + .64 * scroll, 0);
      cube.rotation.set(.47 + y, .55 + x, .25);
      ring.rotation.y = .48 + x;
      orb.position.y = 2.02 - .22 * y;
      renderer.render(scene, camera);
    },
    dispose() {
      texture.dispose();
      preview?.dispose();
      scene.traverse(mesh => {
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        mesh.material.dispose();
      });
      renderer.dispose();
    }
  };
}
