/* =====================================================================
   scene3d.js — True Three.js 3D Hogwarts Desk & Tom Riddle's Diary
   Inspired by the reference composition:
   - Warm wooden plank tabletop with deep grooves & grain
   - Left stacked antique leather books + loose parchment slip
   - Center black leather diary w/ brass filigree corners & gold lettering
   - Thick curved 3D double-page parchment spread with LIVE CanvasTexture ink
   - Right black wrought-iron hexagonal candle lantern casting real shadows
   - Glossy dark olive-black glass inkwell + small brass paperweight egg
   - Striped feather quill that flies from the inkwell to scribble on the page!
   ===================================================================== */

import * as THREE from "three";

export function createDiaryScene(canvas, { onDiaryClick } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0604);
  scene.fog = new THREE.FogExp2(0x100805, 0.052);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
  const camClosedPos = new THREE.Vector3(0.15, 7.6, 5.2);
  const camClosedLook = new THREE.Vector3(0.0, 0.1, 0.0);
  const camOpenPos = new THREE.Vector3(0.0, 5.6, 3.0);
  const camOpenLook = new THREE.Vector3(-0.08, 0.18, -0.05);

  const camTargetPos = camClosedPos.clone();
  const camTargetLook = camClosedLook.clone();
  const camCurrentLook = camClosedLook.clone();
  camera.position.copy(camClosedPos);
  camera.lookAt(camClosedLook);

  // ---------- Procedural High-Res Textures ----------

  function makeWoodTextures() {
    const W = 1024, H = 1024;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    const bumpC = document.createElement("canvas");
    bumpC.width = W; bumpC.height = H;
    const bctx = bumpC.getContext("2d");

    // Rich mahogany-walnut base
    ctx.fillStyle = "#522914";
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = "#888";
    bctx.fillRect(0, 0, W, H);

    const planks = 7;
    const plankH = H / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const hueShift = (Math.random() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + plankH);
      g.addColorStop(0, `rgb(${78 + hueShift}, ${38 + hueShift * 0.4}, ${18 + hueShift * 0.2})`);
      g.addColorStop(0.5, `rgb(${102 + hueShift}, ${52 + hueShift * 0.4}, ${24 + hueShift * 0.2})`);
      g.addColorStop(1, `rgb(${68 + hueShift}, ${32 + hueShift * 0.4}, ${14 + hueShift * 0.2})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y0, W, plankH);

      // Horizontal wood grain streaks
      for (let i = 0; i < 90; i++) {
        const gy = y0 + Math.random() * plankH;
        const alpha = Math.random() * 0.16 + 0.03;
        ctx.strokeStyle = Math.random() > 0.35 ? `rgba(28, 12, 5, ${alpha})` : `rgba(155, 88, 42, ${alpha * 0.8})`;
        ctx.lineWidth = Math.random() * 2.2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        for (let x = 64; x <= W; x += 64) {
          ctx.lineTo(x, gy + Math.sin(x * 0.008 + i) * 3.5 + (Math.random() - 0.5) * 1.4);
        }
        ctx.stroke();

        bctx.strokeStyle = `rgba(40,40,40,${alpha * 1.4})`;
        bctx.lineWidth = 1;
        bctx.beginPath();
        bctx.moveTo(0, gy);
        bctx.lineTo(W, gy);
        bctx.stroke();
      }

      // Subtle knot
      if (Math.random() > 0.4) {
        const kx = Math.random() * W;
        const ky = y0 + plankH * (0.25 + Math.random() * 0.5);
        const kr = 12 + Math.random() * 14;
        const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, kr * 2.4);
        kg.addColorStop(0, "rgba(26, 10, 4, 0.72)");
        kg.addColorStop(0.5, "rgba(58, 26, 11, 0.32)");
        kg.addColorStop(1, "rgba(58, 26, 11, 0)");
        ctx.fillStyle = kg;
        ctx.save();
        ctx.scale(1.8, 0.6);
        ctx.beginPath();
        ctx.arc(kx / 1.8, ky / 0.6, kr * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Deep dark plank seam
      ctx.fillStyle = "#160904";
      ctx.fillRect(0, y0, W, 5);
      ctx.fillStyle = "rgba(180, 104, 52, 0.14)";
      ctx.fillRect(0, y0 + 5, W, 2);

      bctx.fillStyle = "#080808";
      bctx.fillRect(0, y0, W, 6);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.6, 1.4);

    const bumpMap = new THREE.CanvasTexture(bumpC);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1.6, 1.4);

    return { map, bumpMap };
  }

  function makeLeatherCoverTexture() {
    const W = 768, H = 1024;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    // Rich worn charcoal-black leather
    const bg = ctx.createRadialGradient(W * 0.45, H * 0.4, 40, W * 0.5, H * 0.5, W * 0.9);
    bg.addColorStop(0, "#24211e");
    bg.addColorStop(0.6, "#141210");
    bg.addColorStop(1, "#0a0908");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Pebble grain
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const bright = Math.random() > 0.5;
      ctx.fillStyle = bright ? "rgba(255,235,205,0.032)" : "rgba(0,0,0,0.22)";
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle worn edge patina
    const edgeG = ctx.createLinearGradient(0, 0, W, 0);
    edgeG.addColorStop(0, "rgba(0,0,0,0.55)");
    edgeG.addColorStop(0.08, "rgba(180,145,92,0.07)");
    edgeG.addColorStop(0.12, "rgba(0,0,0,0)");
    edgeG.addColorStop(0.95, "rgba(0,0,0,0)");
    edgeG.addColorStop(1, "rgba(180,145,92,0.08)");
    ctx.fillStyle = edgeG;
    ctx.fillRect(0, 0, W, H);

    // Spine groove
    ctx.fillStyle = "rgba(0,0,0,0.62)";
    ctx.fillRect(58, 0, 5, H);
    ctx.fillStyle = "rgba(201,171,109,0.08)";
    ctx.fillRect(63, 0, 2, H);

    // Faint embossed border
    ctx.strokeStyle = "rgba(182, 148, 92, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(86, 46, W - 126, H - 92);

    // Classic embossed gold lettering matching reference screenshot
    ctx.save();
    ctx.translate(W * 0.52, H * 0.28);
    ctx.textAlign = "center";
    ctx.fillStyle = "#c9ab6d";
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.font = "600 44px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("TOM MARVOLO RIDDLE", 0, 0);

    // Subtle divider & year
    ctx.strokeStyle = "rgba(201,171,109,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-110, 28);
    ctx.lineTo(110, 28);
    ctx.stroke();

    ctx.font = "italic 28px 'IM Fell English', Georgia, serif";
    ctx.fillStyle = "rgba(196,162,102,0.65)";
    ctx.fillText("1943", 0, 66);
    ctx.restore();

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function makePageEdgeTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cab082";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      const shade = 165 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.85)}, ${Math.floor(shade * 0.62)})`;
      ctx.fillRect(0, y, 256, 2);
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function makeParchmentBaseCanvas(W = 1024, H = 1280) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    // Warm antique aged parchment gradient
    const g = ctx.createRadialGradient(W * 0.48, H * 0.42, 60, W * 0.5, H * 0.5, W * 0.85);
    g.addColorStop(0, "#eadab4");
    g.addColorStop(0.62, "#d8c08f");
    g.addColorStop(1, "#a78958");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Subtle organic foxing/stains
    for (let i = 0; i < 42; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = 24 + Math.random() * 110;
      const sg = ctx.createRadialGradient(x, y, 2, x, y, r);
      sg.addColorStop(0, `rgba(118, 82, 36, ${Math.random() * 0.14})`);
      sg.addColorStop(1, "rgba(118, 82, 36, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle fiber speckles
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = Math.random() > 0.45 ? "rgba(92,62,28,0.08)" : "rgba(255,248,228,0.08)";
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }

    // Delicate dark edge vignette
    const border = ctx.createLinearGradient(0, 0, W, 0);
    border.addColorStop(0, "rgba(56, 36, 14, 0.34)");
    border.addColorStop(0.06, "rgba(0,0,0,0)");
    border.addColorStop(0.94, "rgba(0,0,0,0)");
    border.addColorStop(1, "rgba(56, 36, 14, 0.34)");
    ctx.fillStyle = border;
    ctx.fillRect(0, 0, W, H);

    return c;
  }

  function makeFeatherTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 512;
    const ctx = c.getContext("2d");

    // Warm cream base
    ctx.fillStyle = "#d9be92";
    ctx.fillRect(0, 0, 256, 512);

    // Distinct dark chestnut-brown hawk bands matching reference screenshot!
    for (let y = 0; y < 512; y += 74) {
      ctx.fillStyle = "#5c2a14";
      ctx.beginPath();
      ctx.moveTo(0, y + 18);
      ctx.lineTo(256, y - 16);
      ctx.lineTo(256, y + 20);
      ctx.lineTo(0, y + 54);
      ctx.closePath();
      ctx.fill();
    }

    // Fine feather barb lines
    ctx.strokeStyle = "rgba(42, 18, 8, 0.25)";
    ctx.lineWidth = 1.2;
    for (let y = 0; y < 512; y += 5) {
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.lineTo(0, y + 22);
      ctx.moveTo(128, y);
      ctx.lineTo(256, y + 22);
      ctx.stroke();
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  // ---------- Lighting Setup (Warm Lantern Key + Soft Moon Fill) ----------

  const ambientLight = new THREE.AmbientLight(0x3a2518, 0.55);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xffcf94, 0x1a0e07, 0.48);
  scene.add(hemiLight);

  // Subtle cool rim light from top-left to sculpt the black leather edges & brass corners
  const rimLight = new THREE.DirectionalLight(0x8899bb, 0.42);
  rimLight.position.set(-5, 6, -4);
  scene.add(rimLight);

  // Overhead reading fill light (brightens smoothly when diary opens so ink reads crystal clear!)
  const readingLight = new THREE.PointLight(0xffdfab, 0.0, 12, 1.4);
  readingLight.position.set(0, 4.2, 0.8);
  scene.add(readingLight);

  // Main warm lantern light (casts dramatic shadows across the entire wooden desk!)
  const lanternLight = new THREE.PointLight(0xffa94a, 24, 18, 1.55);
  lanternLight.position.set(3.2, 1.75, 1.45);
  lanternLight.castShadow = true;
  lanternLight.shadow.mapSize.width = 2048;
  lanternLight.shadow.mapSize.height = 2048;
  lanternLight.shadow.bias = -0.0008;
  lanternLight.shadow.radius = 3.5;
  scene.add(lanternLight);

  // ---------- Wooden Plank Desk ----------

  const woodTex = makeWoodTextures();
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    new THREE.MeshStandardMaterial({
      map: woodTex.map,
      bumpMap: woodTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.54,
      metalness: 0.08,
    })
  );
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  // ---------- Loose Aged Parchment Slip Peeking Behind Diary ----------

  const looseParchCanvas = makeParchmentBaseCanvas(512, 320);
  const looseParchTex = new THREE.CanvasTexture(looseParchCanvas);
  looseParchTex.colorSpace = THREE.SRGBColorSpace;
  const looseGeom = new THREE.PlaneGeometry(2.15, 1.25, 12, 8);
  const lpPos = looseGeom.attributes.position;
  for (let i = 0; i < lpPos.count; i++) {
    const x = lpPos.getX(i);
    const y = lpPos.getY(i);
    lpPos.setZ(i, Math.sin(x * 1.4) * 0.035 + Math.cos(y * 2.1) * 0.02);
  }
  looseGeom.computeVertexNormals();
  const looseParch = new THREE.Mesh(
    looseGeom,
    new THREE.MeshStandardMaterial({
      map: looseParchTex,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );
  looseParch.rotation.x = -Math.PI / 2;
  looseParch.rotation.z = -0.18;
  looseParch.position.set(-0.35, 0.025, -2.18);
  looseParch.castShadow = true;
  looseParch.receiveShadow = true;
  scene.add(looseParch);

  // ---------- Stacked Ancient Books (Top-Left Background Prop) ----------

  function addStackBook(x, z, rotY, w, h, d, color) {
    const g = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.12 });
    const edgeMat = new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(), roughness: 0.8 });
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      [edgeMat, coverMat, coverMat, coverMat, edgeMat, edgeMat]
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    return g;
  }

  addStackBook(-4.5, -2.4, 0.34, 2.7, 0.56, 3.6, 0x3b1714);
  const topStack = addStackBook(-4.35, -2.35, 0.18, 2.5, 0.44, 3.3, 0x172b22);
  topStack.position.y = 0.56;

  // Far-left corner leather pouch/book edge
  addStackBook(-5.1, 2.1, -0.45, 2.2, 0.38, 2.8, 0x4c2f1b);

  // ---------- HERO: 3D Tom Riddle's Diary ----------

  const DIARY_W = 2.65;
  const DIARY_D = 3.55;
  const PAGE_BLOCK_H = 0.38;

  const diaryGroup = new THREE.Group();
  diaryGroup.position.set(-0.2, 0.0, 0.05);
  scene.add(diaryGroup);

  const leatherMat = new THREE.MeshStandardMaterial({
    map: makeLeatherCoverTexture(),
    roughness: 0.48,
    metalness: 0.18,
  });
  const plainLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x12100e,
    roughness: 0.52,
    metalness: 0.16,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a55c,
    roughness: 0.28,
    metalness: 0.88,
  });
  const pageEdgeMat = new THREE.MeshStandardMaterial({
    map: makePageEdgeTexture(),
    roughness: 0.78,
  });

  // Back leather board
  const backBoard = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W, 0.07, DIARY_D),
    plainLeatherMat
  );
  backBoard.position.set(0, 0.035, 0);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  diaryGroup.add(backBoard);

  // Spine leather wall (hinge along x = -DIARY_W / 2)
  const spineWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, PAGE_BLOCK_H + 0.14, DIARY_D),
    plainLeatherMat
  );
  spineWall.position.set(-DIARY_W / 2 - 0.02, (PAGE_BLOCK_H + 0.14) / 2, 0);
  spineWall.castShadow = true;
  spineWall.receiveShadow = true;
  diaryGroup.add(spineWall);

  // Right-side thick stacked page block
  const rightPageBlock = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W - 0.14, PAGE_BLOCK_H, DIARY_D - 0.16),
    [pageEdgeMat, plainLeatherMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat]
  );
  rightPageBlock.position.set(0.02, 0.07 + PAGE_BLOCK_H / 2, 0);
  rightPageBlock.castShadow = true;
  rightPageBlock.receiveShadow = true;
  diaryGroup.add(rightPageBlock);

  // Left-side page block (fades in when cover swings open!)
  const leftPageBlock = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W - 0.14, PAGE_BLOCK_H * 0.72, DIARY_D - 0.16),
    [plainLeatherMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat]
  );
  leftPageBlock.position.set(-DIARY_W + 0.04, 0.07 + (PAGE_BLOCK_H * 0.72) / 2, 0);
  leftPageBlock.castShadow = true;
  leftPageBlock.receiveShadow = true;
  leftPageBlock.visible = false;
  diaryGroup.add(leftPageBlock);

  // Hinged Front Cover Pivot (along the spine!)
  const coverPivot = new THREE.Group();
  coverPivot.position.set(-DIARY_W / 2, 0.07 + PAGE_BLOCK_H, 0);
  diaryGroup.add(coverPivot);

  const frontCover = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W, 0.07, DIARY_D),
    [plainLeatherMat, plainLeatherMat, leatherMat, plainLeatherMat, plainLeatherMat, plainLeatherMat]
  );
  frontCover.position.set(DIARY_W / 2, 0.035, 0);
  frontCover.castShadow = true;
  frontCover.receiveShadow = true;
  coverPivot.add(frontCover);

  // Ornate brass filigree triangular corner guards on front cover
  function makeBrassCorner(x, z, rotY) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.46, 0);
    shape.lineTo(0, 0.46);
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.088, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    const mesh = new THREE.Mesh(geom, brassMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.08, z);
    mesh.castShadow = true;
    return mesh;
  }
  coverPivot.add(makeBrassCorner(DIARY_W - 0.01, -DIARY_D / 2 + 0.01, Math.PI / 2));
  coverPivot.add(makeBrassCorner(DIARY_W - 0.01, DIARY_D / 2 - 0.01, Math.PI));

  // Brass corner on bottom back board too
  const backCorner1 = makeBrassCorner(DIARY_W / 2 - 0.01, -DIARY_D / 2 + 0.01, Math.PI / 2);
  backCorner1.position.y = 0.075;
  diaryGroup.add(backCorner1);

  // ---------- LIVE CURVED 3D PARCHMENT PAGES ----------

  const LEFT_BASE = makeParchmentBaseCanvas(1024, 1280);
  const leftCanvas = document.createElement("canvas");
  leftCanvas.width = 1024; leftCanvas.height = 1280;
  const leftCtx = leftCanvas.getContext("2d");
  const leftTex = new THREE.CanvasTexture(leftCanvas);
  leftTex.colorSpace = THREE.SRGBColorSpace;
  leftTex.anisotropy = 4;

  const RIGHT_BASE = makeParchmentBaseCanvas(1024, 1280);
  const rightCanvas = document.createElement("canvas");
  rightCanvas.width = 1024; rightCanvas.height = 1280;
  const rightCtx = rightCanvas.getContext("2d");
  const rightTex = new THREE.CanvasTexture(rightCanvas);
  rightTex.colorSpace = THREE.SRGBColorSpace;
  rightTex.anisotropy = 4;

  // Build realistic curved arched page geometry
  function makeCurvedPageMesh(width, depth, isLeft, tex) {
    const geom = new THREE.PlaneGeometry(width, depth, 28, 12);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i); // -w/2 .. +w/2
      // Normalized distance from spine (0 at spine, 1 at outer edge)
      const u = isLeft ? 0.5 - lx / width : 0.5 + lx / width;
      const arch = Math.sin(u * Math.PI * 0.92) * 0.16;
      pos.setZ(i, arch);
    }
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    return mesh;
  }

  const rightPageMesh = makeCurvedPageMesh(DIARY_W - 0.18, DIARY_D - 0.22, false, rightTex);
  rightPageMesh.position.set(0.01, 0.07 + PAGE_BLOCK_H + 0.006, 0);
  diaryGroup.add(rightPageMesh);

  const leftPageMesh = makeCurvedPageMesh(DIARY_W - 0.18, DIARY_D - 0.22, true, leftTex);
  leftPageMesh.position.set(-DIARY_W + 0.06, 0.07 + PAGE_BLOCK_H * 0.72 + 0.006, 0);
  leftPageMesh.visible = false;
  diaryGroup.add(leftPageMesh);

  // Paint initial clean left & right diary pages
  function paintLeftPage() {
    leftCtx.drawImage(LEFT_BASE, 0, 0);
    const now = new Date();
    const month = now.toLocaleString("en-GB", { month: "long" });
    leftCtx.fillStyle = "rgba(58, 38, 18, 0.58)";
    leftCtx.font = "italic 34px 'IM Fell English', Georgia, serif";
    leftCtx.fillText(`${now.getDate()} ${month}`, 92, 118);

    leftCtx.strokeStyle = "rgba(88, 60, 28, 0.28)";
    leftCtx.lineWidth = 2;
    leftCtx.beginPath();
    leftCtx.moveTo(86, 146);
    leftCtx.lineTo(936, 146);
    leftCtx.stroke();

    // Subtle faint 1943 watermark
    leftCtx.fillStyle = "rgba(86, 58, 28, 0.14)";
    leftCtx.font = "112px 'IM Fell English', Georgia, serif";
    leftCtx.textAlign = "center";
    leftCtx.fillText("1943", 512, 630);
    leftCtx.textAlign = "left";

    // Subtle title echo from reference screenshot
    leftCtx.fillStyle = "rgba(58, 38, 18, 0.34)";
    leftCtx.font = "italic 32px 'Cormorant Garamond', Georgia, serif";
    leftCtx.textAlign = "center";
    leftCtx.fillText("Write upon the opposite leaf,", 512, 718);
    leftCtx.fillText("and wait for the ink to answer.", 512, 766);
    leftCtx.textAlign = "left";

    leftTex.needsUpdate = true;
  }

  function wrapLines(ctx, text, maxW) {
    const out = [];
    const paras = String(text || "").split("\n");
    for (const para of paras) {
      const words = para.split(/\s+/);
      let line = "";
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > maxW && line) {
          out.push(line);
          line = w;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out;
  }

  // Dynamic right-page ink painter
  const pageState = {
    mode: "blank", // "blank" | "draft" | "shining" | "sucking" | "riddle" | "fading"
    text: "",
    progress: 1, // 0..1 animation progress
    caretNorm: { x: 0.5, y: 0.45 },
  };

  function paintRightPage() {
    const W = 1024, H = 1280;
    rightCtx.drawImage(RIGHT_BASE, 0, 0);

    // Subtle printed header date line
    const now = new Date();
    const month = now.toLocaleString("en-GB", { month: "long" });
    rightCtx.fillStyle = "rgba(58, 38, 18, 0.48)";
    rightCtx.font = "italic 30px 'IM Fell English', Georgia, serif";
    rightCtx.textAlign = "right";
    rightCtx.fillText(`${month} ${now.getDate()}`, 932, 118);
    rightCtx.textAlign = "left";

    rightCtx.strokeStyle = "rgba(88, 60, 28, 0.24)";
    rightCtx.lineWidth = 2;
    rightCtx.beginPath();
    rightCtx.moveTo(86, 146);
    rightCtx.lineTo(936, 146);
    rightCtx.stroke();

    // Very subtle faint horizontal ledger lines
    rightCtx.strokeStyle = "rgba(96, 66, 30, 0.11)";
    rightCtx.lineWidth = 1.4;
    for (let y = 230; y < 1140; y += 64) {
      rightCtx.beginPath();
      rightCtx.moveTo(88, y);
      rightCtx.lineTo(934, y);
      rightCtx.stroke();
    }

    if (pageState.mode === "blank" || !pageState.text) {
      if (pageState.mode === "blank") {
        rightCtx.fillStyle = "rgba(72, 48, 22, 0.22)";
        rightCtx.font = "italic 36px 'Cormorant Garamond', Georgia, serif";
        rightCtx.textAlign = "center";
        rightCtx.fillText("The page waits...", 512, 590);
        rightCtx.textAlign = "left";
      }
      rightTex.needsUpdate = true;
      return;
    }

    const isRiddle = pageState.mode === "riddle" || pageState.mode === "fading";
    rightCtx.save();

    if (isRiddle) {
      rightCtx.font = "italic 50px 'Cormorant Garamond', Georgia, serif";
      const lines = wrapLines(rightCtx, pageState.text, 780);
      const lineH = 68;
      const startY = Math.max(290, 560 - (lines.length * lineH) / 2);

      let alpha = 1;
      let blur = 0;
      let dropY = 0;
      if (pageState.mode === "fading") {
        alpha = Math.max(0, 1 - pageState.progress);
        blur = pageState.progress * 7;
        dropY = pageState.progress * 10;
      }

      rightCtx.globalAlpha = alpha;
      rightCtx.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
      rightCtx.fillStyle = "#1a1008";
      rightCtx.shadowColor = "rgba(255, 196, 108, 0.36)";
      rightCtx.shadowBlur = pageState.mode === "riddle" ? 6 : 0;

      lines.forEach((line, i) => {
        rightCtx.fillText(line, 118, startY + i * lineH + dropY);
      });
    } else {
      // User's handwriting ink (draft, shining for 2s, or sucking into parchment!)
      rightCtx.font = "40px 'Homemade Apple', 'Cormorant Garamond', cursive";
      const lines = wrapLines(rightCtx, pageState.text, 760);
      const lineH = 68;
      const startY = Math.max(300, 560 - (lines.length * lineH) / 2);

      let alpha = 0.96;
      let blur = 0;
      let dropY = 0;
      let glow = 0;

      if (pageState.mode === "shining") {
        // Fresh ink glistens brightly in warm lantern light for 2 seconds!
        glow = 10 + Math.sin(pageState.progress * Math.PI * 2) * 5;
        alpha = 1;
      } else if (pageState.mode === "sucking") {
        // Sucked straight down into the paper fibers!
        const p = pageState.progress;
        alpha = Math.max(0, Math.pow(1 - p, 1.45));
        blur = p * 9;
        dropY = p * 18;
        glow = (1 - p) * 8;
      }

      rightCtx.globalAlpha = alpha;
      rightCtx.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
      rightCtx.fillStyle = "#120a05";
      if (glow > 0.5) {
        rightCtx.shadowColor = "rgba(255, 206, 118, 0.8)";
        rightCtx.shadowBlur = glow;
      }

      rightCtx.textAlign = "center";
      lines.forEach((line, i) => {
        rightCtx.fillText(line, 512, startY + i * lineH + dropY);
      });

      // Compute approximate caret coordinates in normalized page space (0..1) for the 3D scribbling quill!
      const lastIdx = Math.max(0, lines.length - 1);
      const lastLine = lines[lastIdx] || "";
      const tw = rightCtx.measureText(lastLine).width;
      const cx = (512 + tw / 2) / W;
      const cy = (startY + lastIdx * lineH) / H;
      pageState.caretNorm.x = Math.min(0.88, Math.max(0.14, cx));
      pageState.caretNorm.y = Math.min(0.84, Math.max(0.2, cy));

      rightCtx.textAlign = "left";
    }

    rightCtx.restore();
    rightTex.needsUpdate = true;
  }

  paintLeftPage();
  paintRightPage();

  // ---------- BLACK WROUGHT-IRON HEXAGONAL CANDLE LANTERN ----------

  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(3.2, 0, 1.45);
  scene.add(lanternGroup);

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x161412,
    roughness: 0.42,
    metalness: 0.86,
  });

  // Base
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.72, 0.14, 6), ironMat);
  lBase.position.y = 0.07;
  lBase.castShadow = true;
  lBase.receiveShadow = true;
  lanternGroup.add(lBase);

  // 6 Vertical iron ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 6), ironMat);
    rib.position.set(Math.cos(a) * 0.58, 0.9, Math.sin(a) * 0.58);
    rib.castShadow = true;
    lanternGroup.add(rib);
  }

  // Top frame + sloped hexagonal roof + ring
  const lRim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.08, 6), ironMat);
  lRim.position.y = 1.68;
  lRim.castShadow = true;
  lanternGroup.add(lRim);

  const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.52, 6), ironMat);
  lRoof.position.y = 1.98;
  lRoof.castShadow = true;
  lanternGroup.add(lRoof);

  // Melting wax pillar candle inside
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xf4e4c1,
    emissive: 0xffa642,
    emissiveIntensity: 0.42,
    roughness: 0.68,
  });
  const candlePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.95, 16), waxMat);
  candlePillar.position.y = 0.6;
  lanternGroup.add(candlePillar);

  // Flame teardrop
  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.36, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe8a6 })
  );
  flameMesh.position.y = 1.24;
  lanternGroup.add(flameMesh);

  // Warm additive halo sprite around flame
  const haloCanvas = document.createElement("canvas");
  haloCanvas.width = 128; haloCanvas.height = 128;
  const hctx = haloCanvas.getContext("2d");
  const hg = hctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  hg.addColorStop(0, "rgba(255, 224, 150, 0.95)");
  hg.addColorStop(0.35, "rgba(255, 152, 54, 0.38)");
  hg.addColorStop(1, "rgba(255, 120, 20, 0)");
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 128, 128);
  const flameHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(haloCanvas),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  );
  flameHalo.scale.set(2.2, 2.2, 1);
  flameHalo.position.y = 1.25;
  lanternGroup.add(flameHalo);

  // ---------- GLOSSY DARK GLASS INKWELL + SMALL BRASS EGG KNOB ----------

  const inkwellGroup = new THREE.Group();
  inkwellGroup.position.set(2.1, 0, -1.05);
  scene.add(inkwellGroup);

  const inkProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.54, 0.0),
    new THREE.Vector2(0.62, 0.22),
    new THREE.Vector2(0.6, 0.56),
    new THREE.Vector2(0.42, 0.78),
    new THREE.Vector2(0.28, 0.88),
    new THREE.Vector2(0.28, 1.06),
    new THREE.Vector2(0.34, 1.12),
    new THREE.Vector2(0.22, 1.14),
    new THREE.Vector2(0.18, 0.92),
  ];
  const inkwellMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e2416,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const inkwellBody = new THREE.Mesh(new THREE.LatheGeometry(inkProfile, 28), inkwellMat);
  inkwellBody.castShadow = true;
  inkwellBody.receiveShadow = true;
  inkwellGroup.add(inkwellBody);

  const inkCollar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 24), brassMat);
  inkCollar.rotation.x = Math.PI / 2;
  inkCollar.position.y = 1.04;
  inkwellGroup.add(inkCollar);

  // Small brass/gold paperweight egg beside the inkwell (straight from reference!)
  const brassEgg = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 18),
    new THREE.MeshStandardMaterial({ color: 0xbfa05c, roughness: 0.28, metalness: 0.82 })
  );
  brassEgg.scale.set(1.0, 0.84, 1.24);
  brassEgg.position.set(2.95, 0.19, -2.05);
  brassEgg.rotation.y = 0.5;
  brassEgg.castShadow = true;
  brassEgg.receiveShadow = true;
  scene.add(brassEgg);

  // ---------- 3D STRIPED FEATHER QUILL (flies from inkwell to scribble!) ----------

  const quillGroup = new THREE.Group();
  scene.add(quillGroup);

  // Curved shaft
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.45, -0.14),
    new THREE.Vector3(0.18, 1.05, -0.45),
    new THREE.Vector3(0.32, 1.75, -0.9),
  ]);
  const shaftMesh = new THREE.Mesh(
    new THREE.TubeGeometry(shaftCurve, 20, 0.022, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xe7d4b0, roughness: 0.4 })
  );
  shaftMesh.castShadow = true;
  quillGroup.add(shaftMesh);

  // Brass fountain nib at (0,0,0)
  const nibMesh = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.2, 6), brassMat);
  nibMesh.rotation.x = Math.PI;
  nibMesh.position.y = 0.08;
  quillGroup.add(nibMesh);

  // Curved hawk-banded feather vane
  const featherGeom = new THREE.PlaneGeometry(0.46, 1.48, 8, 18);
  const fPos = featherGeom.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const y = fPos.getY(i); // -0.74 .. +0.74
    const t = (y + 0.74) / 1.48;
    const widthScale = Math.sin(Math.pow(t, 0.75) * Math.PI);
    fPos.setX(i, x * widthScale);
    fPos.setZ(i, Math.pow(t, 1.4) * 0.14 - Math.abs(x) * 0.12);
  }
  featherGeom.computeVertexNormals();
  const featherMesh = new THREE.Mesh(
    featherGeom,
    new THREE.MeshStandardMaterial({
      map: makeFeatherTexture(),
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  featherMesh.position.set(0.22, 1.18, -0.52);
  featherMesh.rotation.set(-0.46, 0.22, -0.14);
  featherMesh.castShadow = true;
  quillGroup.add(featherMesh);

  // Resting pose tucked inside the inkwell!
  const quillRestPos = new THREE.Vector3(2.1, 0.85, -1.05);
  const quillRestRot = new THREE.Euler(0.24, -0.35, -0.38);
  quillGroup.position.copy(quillRestPos);
  quillGroup.rotation.copy(quillRestRot);

  // Quill animation target state
  const quillTargetPos = quillRestPos.clone();
  const quillTargetRot = quillRestRot.clone();
  let quillActive = false;
  let quillScribbling = false;
  let quillIdleTimer = null;

  function moveQuillToPageCaret(normX, normY) {
    // Map right-page UV (normX, normY) to world coordinates on the curved 3D right page!
    const pageW = DIARY_W - 0.18;
    const pageD = DIARY_D - 0.22;
    const localX = (normX - 0.5) * pageW;
    const localZ = (normY - 0.5) * pageD;
    const archY = Math.sin(normX * Math.PI * 0.92) * 0.16;

    const wx = diaryGroup.position.x + 0.01 + localX;
    const wy = 0.07 + PAGE_BLOCK_H + 0.01 + archY;
    const wz = diaryGroup.position.z + localZ;

    quillTargetPos.set(wx, wy, wz);
    quillTargetRot.set(-0.22, 0.48, -0.32);
    quillActive = true;
    quillScribbling = true;

    clearTimeout(quillIdleTimer);
    quillIdleTimer = setTimeout(() => {
      quillScribbling = false;
    }, 320);
  }

  function returnQuillToInkwell() {
    clearTimeout(quillIdleTimer);
    quillActive = false;
    quillScribbling = false;
    quillTargetPos.copy(quillRestPos);
    quillTargetRot.copy(quillRestRot);
  }

  // ---------- Floating Golden Dust Motes ----------

  const moteCount = 70;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 11;
    motePositions[i * 3 + 1] = 0.3 + Math.random() * 4.5;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xffcf82,
    size: 0.055,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(moteGeom, moteMat);
  scene.add(dustPoints);

  // ---------- Mood Lighting Colors ----------

  const MOOD_COLORS = {
    neutral: 0xffa94a,
    restless: 0xff9f38,
    heavy: 0xe67a3e,
    anxious: 0x8fbce6,
    empty: 0xaab2bd,
    tired: 0xe6a15c,
  };
  let targetLightColor = new THREE.Color(MOOD_COLORS.neutral);

  // ---------- Raycasting (Click 3D Diary to Open!) ----------

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const mouseParallax = { x: 0, y: 0 };
  let isOpen = false;
  let coverTargetAngle = 0;
  let coverCurrentAngle = 0;
  let flickerEnabled = true;

  window.addEventListener("mousemove", (e) => {
    mouseParallax.x = e.clientX / window.innerWidth - 0.5;
    mouseParallax.y = e.clientY / window.innerHeight - 0.5;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (!isOpen) {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([frontCover, backBoard, rightPageBlock], true);
      canvas.classList.toggle("pointer", hits.length > 0);
    } else {
      canvas.classList.remove("pointer");
    }
  });

  canvas.addEventListener("click", (e) => {
    if (isOpen) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([frontCover, backBoard, rightPageBlock], true);
    if (hits.length > 0 && onDiaryClick) {
      onDiaryClick();
    }
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // ---------- Main Render Loop ----------

  const clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    // Smooth hinged cover swing (0 closed -> +Math.PI swings UP & over to rest flat on the desk!)
    coverCurrentAngle += (coverTargetAngle - coverCurrentAngle) * 0.065;
    coverPivot.rotation.z = coverCurrentAngle;
    const openT = Math.min(1, Math.max(0, coverCurrentAngle / Math.PI));
    coverPivot.position.y = (0.07 + PAGE_BLOCK_H) * (1 - openT) + 0.07 * openT;
    const showLeft = coverCurrentAngle > 0.55;
    leftPageBlock.visible = showLeft;
    leftPageMesh.visible = showLeft;

    // Gentle diary center shift when opening so spread sits nicely centered!
    const targetDiaryX = isOpen ? 1.25 : -0.2;
    diaryGroup.position.x += (targetDiaryX - diaryGroup.position.x) * 0.055;

    // Smooth camera glide + subtle parallax
    const px = flickerEnabled ? mouseParallax.x * 0.45 : 0;
    const py = flickerEnabled ? mouseParallax.y * 0.32 : 0;
    const desiredCamPos = new THREE.Vector3(camTargetPos.x + px, camTargetPos.y - py * 0.6, camTargetPos.z + py * 0.35);
    camera.position.lerp(desiredCamPos, 0.05);
    camCurrentLook.lerp(camTargetLook, 0.06);
    camera.lookAt(camCurrentLook);

    // Smooth lantern flame flicker & mood color shift
    lanternLight.color.lerp(targetLightColor, 0.04);
    moteMat.color.lerp(targetLightColor, 0.04);
    if (flickerEnabled) {
      const flick = Math.sin(t * 7.2) * 0.9 + Math.sin(t * 17.5) * 0.45 + Math.cos(t * 3.1) * 0.6;
      lanternLight.intensity = 24 + flick * 1.4;
      flameMesh.scale.set(1 + Math.sin(t * 12) * 0.06, 1 + Math.cos(t * 15) * 0.1, 1);
      flameHalo.scale.setScalar(2.15 + Math.sin(t * 8) * 0.12);
    } else {
      lanternLight.intensity = 24;
    }

    // Soft overhead reading light ramps up smoothly when open so parchment ink is razor clear
    const targetReading = isOpen ? 8.5 : 0.0;
    readingLight.intensity += (targetReading - readingLight.intensity) * 0.06;

    // Live 3D quill flight + organic scribble bobbing!
    quillGroup.position.lerp(quillTargetPos, quillActive ? 0.16 : 0.07);
    if (quillActive && quillScribbling) {
      quillGroup.position.x += Math.sin(t * 38) * 0.018;
      quillGroup.position.z += Math.cos(t * 44) * 0.012;
      quillGroup.position.y += Math.abs(Math.sin(t * 28)) * 0.018;
      quillGroup.rotation.z = quillTargetRot.z + Math.sin(t * 32) * 0.06;
      quillGroup.rotation.x = quillTargetRot.x + Math.cos(t * 26) * 0.04;
    } else {
      quillGroup.rotation.x += (quillTargetRot.x - quillGroup.rotation.x) * 0.08;
      quillGroup.rotation.y += (quillTargetRot.y - quillGroup.rotation.y) * 0.08;
      quillGroup.rotation.z += (quillTargetRot.z - quillGroup.rotation.z) * 0.08;
    }

    // Drifting golden dust motes
    if (flickerEnabled) {
      const mArr = dustPoints.geometry.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        mArr[i * 3 + 1] += 0.0025;
        mArr[i * 3] += Math.sin(t * 0.5 + i) * 0.0012;
        if (mArr[i * 3 + 1] > 4.6) mArr[i * 3 + 1] = 0.25;
      }
      dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  animate();

  // ---------- Public Controller API ----------

  return {
    openDiary() {
      isOpen = true;
      coverTargetAngle = Math.PI - 0.05;
      camTargetPos.copy(camOpenPos);
      camTargetLook.copy(camOpenLook);
    },
    closeDiary() {
      isOpen = false;
      coverTargetAngle = 0;
      camTargetPos.copy(camClosedPos);
      camTargetLook.copy(camClosedLook);
      returnQuillToInkwell();
    },
    setMood(mood) {
      targetLightColor.setHex(MOOD_COLORS[mood] || MOOD_COLORS.neutral);
    },
    setFlicker(enabled) {
      flickerEnabled = Boolean(enabled);
    },
    setDraft(text) {
      pageState.mode = text ? "draft" : "blank";
      pageState.text = text;
      pageState.progress = 1;
      paintRightPage();
      if (text && isOpen) {
        moveQuillToPageCaret(pageState.caretNorm.x, pageState.caretNorm.y);
      } else {
        returnQuillToInkwell();
      }
    },
    setInkPhase(mode, text, progress = 1) {
      pageState.mode = mode;
      pageState.text = text;
      pageState.progress = progress;
      paintRightPage();
      if (mode !== "draft") {
        returnQuillToInkwell();
      }
    },
    refreshFonts() {
      paintLeftPage();
      paintRightPage();
    },
    returnQuill: returnQuillToInkwell,
  };
}
