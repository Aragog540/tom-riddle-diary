/* =====================================================================
   scene3d.js — Polished Three.js 3D Hogwarts Desk & Tom Riddle's Diary
   Fixed:
   - Zero cover/page clipping (pages stay flat beneath cover while closed)
   - Zero inkwell/page collision (clean desk spacing + subtle prop slide)
   - Smooth open center gutter (no black bar sticking up between pages)
   - Clean parchment lighting (zero shadow acne moire, soft lantern falloff)
   - Round glowing golden bokeh dust motes (no square pixels)
   - Movie-poster camera framing for both closed & open states
   ===================================================================== */

import * as THREE from "three";

export function createDiaryScene(canvas, { onDiaryClick, onHoverProp, onSoundCue } = {}) {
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
  renderer.toneMappingExposure = 1.22;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090503);
  scene.fog = new THREE.FogExp2(0x100805, 0.038);

  const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
  const camClosedPos = new THREE.Vector3(0.3, 8.2, 5.9);
  const camClosedLook = new THREE.Vector3(0.35, 0.1, -0.15);
  const camOpenPos = new THREE.Vector3(0.05, 6.75, 4.1);
  const camOpenLook = new THREE.Vector3(0.05, 0.15, 0.25);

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

    ctx.fillStyle = "#4d2511";
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = "#888";
    bctx.fillRect(0, 0, W, H);

    const planks = 7;
    const plankH = H / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * plankH;
      const hueShift = (Math.random() - 0.5) * 18;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + plankH);
      g.addColorStop(0, `rgb(${80 + hueShift}, ${38 + hueShift * 0.4}, ${18 + hueShift * 0.2})`);
      g.addColorStop(0.5, `rgb(${108 + hueShift}, ${55 + hueShift * 0.4}, ${24 + hueShift * 0.2})`);
      g.addColorStop(1, `rgb(${68 + hueShift}, ${32 + hueShift * 0.4}, ${14 + hueShift * 0.2})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y0, W, plankH);

      for (let i = 0; i < 90; i++) {
        const gy = y0 + Math.random() * plankH;
        const alpha = Math.random() * 0.16 + 0.03;
        ctx.strokeStyle = Math.random() > 0.35 ? `rgba(28, 12, 5, ${alpha})` : `rgba(160, 92, 44, ${alpha * 0.8})`;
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

      if (Math.random() > 0.4) {
        const kx = Math.random() * W;
        const ky = y0 + plankH * (0.25 + Math.random() * 0.5);
        const kr = 12 + Math.random() * 14;
        const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, kr * 2.4);
        kg.addColorStop(0, "rgba(24, 9, 4, 0.72)");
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

      ctx.fillStyle = "#160904";
      ctx.fillRect(0, y0, W, 5);
      ctx.fillStyle = "rgba(184, 108, 54, 0.14)";
      ctx.fillRect(0, y0 + 5, W, 2);

      bctx.fillStyle = "#080808";
      bctx.fillRect(0, y0, W, 6);
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.8, 1.5);

    const bumpMap = new THREE.CanvasTexture(bumpC);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(1.8, 1.5);

    return { map, bumpMap };
  }

  function makeLeatherCoverTexture() {
    const W = 768, H = 1024;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    const bg = ctx.createRadialGradient(W * 0.45, H * 0.38, 40, W * 0.5, H * 0.5, W * 0.9);
    bg.addColorStop(0, "#262320");
    bg.addColorStop(0.58, "#141210");
    bg.addColorStop(1, "#090807");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Fine leather grain
    for (let i = 0; i < 18000; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,235,205,0.036)" : "rgba(0,0,0,0.24)";
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle edge patina & spine groove
    ctx.fillStyle = "rgba(0,0,0,0.68)";
    ctx.fillRect(58, 0, 6, H);
    ctx.fillStyle = "rgba(201,171,109,0.1)";
    ctx.fillRect(64, 0, 2, H);

    ctx.strokeStyle = "rgba(186, 152, 96, 0.24)";
    ctx.lineWidth = 2;
    ctx.strokeRect(86, 46, W - 126, H - 92);

    // Embossed gold lettering
    ctx.save();
    ctx.translate(W * 0.52, H * 0.32);
    ctx.textAlign = "center";
    ctx.fillStyle = "#d4b472";
    ctx.shadowColor = "rgba(0,0,0,0.95)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.font = "600 44px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText("TOM MARVOLO RIDDLE", 0, 0);

    ctx.strokeStyle = "rgba(212,180,114,0.48)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-115, 30);
    ctx.lineTo(115, 30);
    ctx.stroke();

    ctx.font = "italic 30px 'IM Fell English', Georgia, serif";
    ctx.fillStyle = "rgba(212,180,114,0.72)";
    ctx.fillText("1943", 0, 72);
    ctx.restore();

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }

  function makePageEdgeTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cbb184";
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

  function makeParchmentBaseCanvas(W = 1024, H = 1280, isLeft = false) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");

    const g = ctx.createRadialGradient(W * 0.48, H * 0.42, 60, W * 0.5, H * 0.5, W * 0.88);
    g.addColorStop(0, "#ede0be");
    g.addColorStop(0.64, "#dac292");
    g.addColorStop(1, "#a78958");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    for (let i = 0; i < 36; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      const r = 24 + Math.random() * 100;
      const sg = ctx.createRadialGradient(x, y, 2, x, y, r);
      sg.addColorStop(0, `rgba(118, 82, 36, ${Math.random() * 0.12})`);
      sg.addColorStop(1, "rgba(118, 82, 36, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 3600; i++) {
      ctx.fillStyle = Math.random() > 0.45 ? "rgba(92,62,28,0.07)" : "rgba(255,248,228,0.07)";
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }

    // Soft baked center-gutter shadow along the spine edge!
    if (isLeft) {
      const gutter = ctx.createLinearGradient(W * 0.8, 0, W, 0);
      gutter.addColorStop(0, "rgba(38, 22, 8, 0)");
      gutter.addColorStop(0.7, "rgba(38, 22, 8, 0.22)");
      gutter.addColorStop(1, "rgba(20, 10, 4, 0.62)");
      ctx.fillStyle = gutter;
      ctx.fillRect(0, 0, W, H);
    } else {
      const gutter = ctx.createLinearGradient(0, 0, W * 0.2, 0);
      gutter.addColorStop(0, "rgba(20, 10, 4, 0.62)");
      gutter.addColorStop(0.3, "rgba(38, 22, 8, 0.22)");
      gutter.addColorStop(1, "rgba(38, 22, 8, 0)");
      ctx.fillStyle = gutter;
      ctx.fillRect(0, 0, W, H);
    }

    return c;
  }

  function makeFeatherTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#dfc699";
    ctx.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 512; y += 72) {
      ctx.fillStyle = "#5c2a14";
      ctx.beginPath();
      ctx.moveTo(0, y + 18);
      ctx.lineTo(256, y - 16);
      ctx.lineTo(256, y + 20);
      ctx.lineTo(0, y + 54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(42, 18, 8, 0.24)";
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

  function makeBokehTexture() {
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, "rgba(255, 244, 210, 1)");
    g.addColorStop(0.32, "rgba(255, 200, 118, 0.65)");
    g.addColorStop(0.7, "rgba(255, 165, 72, 0.14)");
    g.addColorStop(1, "rgba(255, 150, 50, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  // ---------- Lighting Setup (Warm Lantern Key + Soft Overhead Fill) ----------

  // Subtle cool moonlight fill (lifts eerily when lantern is snuffed out!)
  const moonAmbient = new THREE.AmbientLight(0x462d1c, 0.68);
  scene.add(moonAmbient);
  scene.add(new THREE.HemisphereLight(0xffd7a4, 0x1a0e07, 0.56));

  const rimLight = new THREE.DirectionalLight(0x8fa4c8, 0.48);
  rimLight.position.set(-5, 7, -4);
  scene.add(rimLight);

  // Soft overhead reading light (no harsh shadow cutoff!)
  const readingLight = new THREE.PointLight(0xffe5b8, 0.0, 14, 1.35);
  readingLight.position.set(0.1, 4.8, 1.1);
  scene.add(readingLight);

  // Warm lantern light — positioned slightly higher so it bathes the desk & pages cleanly
  const lanternLight = new THREE.PointLight(0xffaa4c, 26, 20, 1.45);
  lanternLight.position.set(4.1, 2.65, 1.4);
  lanternLight.castShadow = true;
  lanternLight.shadow.mapSize.width = 2048;
  lanternLight.shadow.mapSize.height = 2048;
  lanternLight.shadow.bias = -0.0006;
  lanternLight.shadow.normalBias = 0.045;
  lanternLight.shadow.radius = 5;
  scene.add(lanternLight);

  // ---------- Wooden Plank Desk ----------

  const woodTex = makeWoodTextures();
  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 22),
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

  const looseParchTex = new THREE.CanvasTexture(makeParchmentBaseCanvas(512, 320, false));
  looseParchTex.colorSpace = THREE.SRGBColorSpace;
  const looseGeom = new THREE.PlaneGeometry(2.15, 1.25, 12, 8);
  const lpPos = looseGeom.attributes.position;
  for (let i = 0; i < lpPos.count; i++) {
    lpPos.setZ(i, Math.sin(lpPos.getX(i) * 1.4) * 0.03 + Math.cos(lpPos.getY(i) * 2.1) * 0.015);
  }
  looseGeom.computeVertexNormals();
  const looseParch = new THREE.Mesh(
    looseGeom,
    new THREE.MeshStandardMaterial({ map: looseParchTex, roughness: 0.88, side: THREE.DoubleSide })
  );
  looseParch.rotation.x = -Math.PI / 2;
  looseParch.rotation.z = -0.18;
  looseParch.position.set(-0.55, 0.025, -2.25);
  looseParch.receiveShadow = true;
  scene.add(looseParch);

  // ---------- Stacked Ancient Books (Left Side) ----------

  function addStackBook(x, z, rotY, w, h, d, color) {
    const g = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.12 });
    const edgeMat = new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(), roughness: 0.82 });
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

  addStackBook(-6.0, -3.25, 0.34, 2.55, 0.52, 3.3, 0x3b1714);
  const topStack = addStackBook(-5.85, -3.2, 0.18, 2.35, 0.4, 3.0, 0x172b22);
  topStack.position.y = 0.52;
  addStackBook(-6.15, 2.55, -0.42, 2.1, 0.36, 2.6, 0x4c2f1b);

  // ---------- HERO: 3D Tom Riddle's Diary ----------

  const DIARY_W = 2.6;
  const DIARY_D = 3.45;
  const PAGE_BLOCK_H = 0.34;

  const diaryGroup = new THREE.Group();
  diaryGroup.position.set(-0.35, 0.0, 0.05);
  scene.add(diaryGroup);

  const leatherMat = new THREE.MeshStandardMaterial({
    map: makeLeatherCoverTexture(),
    roughness: 0.48,
    metalness: 0.18,
  });
  const plainLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x12100e,
    roughness: 0.54,
    metalness: 0.14,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a55c,
    roughness: 0.28,
    metalness: 0.88,
  });
  const pageEdgeMat = new THREE.MeshStandardMaterial({
    map: makePageEdgeTexture(),
    roughness: 0.8,
  });

  // Back board
  const backBoard = new THREE.Mesh(new THREE.BoxGeometry(DIARY_W, 0.065, DIARY_D), plainLeatherMat);
  backBoard.position.set(0, 0.0325, 0);
  backBoard.castShadow = true;
  backBoard.receiveShadow = true;
  diaryGroup.add(backBoard);

  // Spine wall — cleanly shrinks downward when open so it NEVER sticks up between pages!
  const spineWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, PAGE_BLOCK_H + 0.13, DIARY_D),
    plainLeatherMat
  );
  spineWall.position.set(-DIARY_W / 2 - 0.02, (PAGE_BLOCK_H + 0.13) / 2, 0);
  spineWall.castShadow = true;
  spineWall.receiveShadow = true;
  diaryGroup.add(spineWall);

  // Right thick stacked page block
  const rightPageBlock = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W - 0.12, PAGE_BLOCK_H, DIARY_D - 0.14),
    [pageEdgeMat, plainLeatherMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat]
  );
  rightPageBlock.position.set(0.02, 0.065 + PAGE_BLOCK_H / 2, 0);
  rightPageBlock.castShadow = true;
  rightPageBlock.receiveShadow = true;
  diaryGroup.add(rightPageBlock);

  // Left thick stacked page block (revealed smoothly when open)
  const leftPageBlock = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W - 0.12, PAGE_BLOCK_H * 0.88, DIARY_D - 0.14),
    [plainLeatherMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat, pageEdgeMat]
  );
  leftPageBlock.position.set(-DIARY_W + 0.04, 0.065 + (PAGE_BLOCK_H * 0.88) / 2, 0);
  leftPageBlock.castShadow = true;
  leftPageBlock.receiveShadow = true;
  leftPageBlock.visible = false;
  diaryGroup.add(leftPageBlock);

  // Hinged Front Cover Pivot
  const coverPivot = new THREE.Group();
  coverPivot.position.set(-DIARY_W / 2, 0.065 + PAGE_BLOCK_H, 0);
  diaryGroup.add(coverPivot);

  const frontCover = new THREE.Mesh(
    new THREE.BoxGeometry(DIARY_W, 0.075, DIARY_D),
    [plainLeatherMat, plainLeatherMat, leatherMat, plainLeatherMat, plainLeatherMat, plainLeatherMat]
  );
  frontCover.position.set(DIARY_W / 2, 0.0375, 0);
  frontCover.castShadow = true;
  frontCover.receiveShadow = true;
  coverPivot.add(frontCover);

  function makeBrassCorner(x, z, rotY) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(0.46, 0);
    shape.lineTo(0, 0.46);
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    const mesh = new THREE.Mesh(geom, brassMat);
    mesh.rotation.x = Math.PI / 2;
    mesh.rotation.z = rotY;
    mesh.position.set(x, 0.085, z);
    mesh.castShadow = true;
    return mesh;
  }
  coverPivot.add(makeBrassCorner(DIARY_W - 0.01, -DIARY_D / 2 + 0.01, Math.PI / 2));
  coverPivot.add(makeBrassCorner(DIARY_W - 0.01, DIARY_D / 2 - 0.01, Math.PI));

  // ---------- LIVE CURVED 3D PARCHMENT PAGES (ZERO SELF-SHADOW ACNE!) ----------

  const LEFT_BASE = makeParchmentBaseCanvas(1024, 1280, true);
  const leftCanvas = document.createElement("canvas");
  leftCanvas.width = 1024; leftCanvas.height = 1280;
  const leftCtx = leftCanvas.getContext("2d");
  const leftTex = new THREE.CanvasTexture(leftCanvas);
  leftTex.colorSpace = THREE.SRGBColorSpace;
  leftTex.anisotropy = 4;

  const RIGHT_BASE = makeParchmentBaseCanvas(1024, 1280, false);
  const rightCanvas = document.createElement("canvas");
  rightCanvas.width = 1024; rightCanvas.height = 1280;
  const rightCtx = rightCanvas.getContext("2d");
  const rightTex = new THREE.CanvasTexture(rightCanvas);
  rightTex.colorSpace = THREE.SRGBColorSpace;
  rightTex.anisotropy = 4;

  function makeCurvedPageMesh(width, depth, isLeft, tex) {
    const geom = new THREE.PlaneGeometry(width, depth, 28, 12);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const u = isLeft ? 0.5 - lx / width : 0.5 + lx / width;
      const arch = Math.sin(u * Math.PI * 0.94) * 0.13;
      pos.setZ(i, arch);
    }
    geom.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.castShadow = false; // Prevents shadow-acne stripes!
    mesh.receiveShadow = true;
    return mesh;
  }

  const rightPageMesh = makeCurvedPageMesh(DIARY_W - 0.14, DIARY_D - 0.18, false, rightTex);
  rightPageMesh.position.set(0.01, 0.065 + PAGE_BLOCK_H + 0.008, 0);
  rightPageMesh.visible = false; // Hidden while cover is closed — ZERO clipping!
  diaryGroup.add(rightPageMesh);

  const leftPageMesh = makeCurvedPageMesh(DIARY_W - 0.14, DIARY_D - 0.18, true, leftTex);
  leftPageMesh.position.set(-DIARY_W + 0.06, 0.065 + PAGE_BLOCK_H * 0.88 + 0.008, 0);
  leftPageMesh.visible = false;
  diaryGroup.add(leftPageMesh);

  function paintLeftPage() {
    leftCtx.drawImage(LEFT_BASE, 0, 0);
    const now = new Date();
    const month = now.toLocaleString("en-GB", { month: "long" });
    leftCtx.fillStyle = "rgba(42, 26, 12, 0.72)";
    leftCtx.font = "italic 36px 'IM Fell English', Georgia, serif";
    leftCtx.fillText(`${now.getDate()} ${month}`, 92, 118);

    leftCtx.strokeStyle = "rgba(82, 54, 24, 0.34)";
    leftCtx.lineWidth = 2;
    leftCtx.beginPath();
    leftCtx.moveTo(86, 148);
    leftCtx.lineTo(936, 148);
    leftCtx.stroke();

    leftCtx.fillStyle = "rgba(68, 44, 20, 0.24)";
    leftCtx.font = "116px 'IM Fell English', Georgia, serif";
    leftCtx.textAlign = "center";
    leftCtx.fillText("1943", 512, 620);

    leftCtx.fillStyle = "rgba(48, 30, 14, 0.48)";
    leftCtx.font = "italic 34px 'Cormorant Garamond', Georgia, serif";
    leftCtx.fillText("Write upon the opposite leaf,", 512, 712);
    leftCtx.fillText("and wait for the ink to answer.", 512, 762);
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
        } else line = test;
      }
      out.push(line);
    }
    return out;
  }

  const pageState = {
    mode: "blank",
    text: "",
    progress: 1,
    caretNorm: { x: 0.5, y: 0.45 },
  };

  function paintRightPage() {
    const W = 1024, H = 1280;
    rightCtx.drawImage(RIGHT_BASE, 0, 0);

    const now = new Date();
    const month = now.toLocaleString("en-GB", { month: "long" });
    rightCtx.fillStyle = "rgba(42, 26, 12, 0.62)";
    rightCtx.font = "italic 32px 'IM Fell English', Georgia, serif";
    rightCtx.textAlign = "right";
    rightCtx.fillText(`${month} ${now.getDate()}`, 932, 118);
    rightCtx.textAlign = "left";

    rightCtx.strokeStyle = "rgba(82, 54, 24, 0.28)";
    rightCtx.lineWidth = 2;
    rightCtx.beginPath();
    rightCtx.moveTo(86, 148);
    rightCtx.lineTo(936, 148);
    rightCtx.stroke();

    rightCtx.strokeStyle = "rgba(96, 66, 30, 0.13)";
    rightCtx.lineWidth = 1.4;
    for (let y = 232; y < 1140; y += 64) {
      rightCtx.beginPath();
      rightCtx.moveTo(88, y);
      rightCtx.lineTo(934, y);
      rightCtx.stroke();
    }

    if (pageState.mode === "blank" || !pageState.text) {
      if (pageState.mode === "blank") {
        rightCtx.fillStyle = "rgba(56, 36, 16, 0.36)";
        rightCtx.font = "italic 38px 'Cormorant Garamond', Georgia, serif";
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
      const lines = wrapLines(rightCtx, pageState.text, 770);
      const lineH = 68;
      const startY = Math.max(290, 560 - (lines.length * lineH) / 2);

      if (pageState.mode === "fading") {
        const alpha = Math.max(0, 1 - pageState.progress);
        const blur = pageState.progress * 7;
        const dropY = pageState.progress * 10;
        rightCtx.globalAlpha = alpha;
        rightCtx.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
        rightCtx.fillStyle = "#180e06";
        lines.forEach((line, i) => {
          rightCtx.fillText(line, 122, startY + i * lineH + dropY);
        });
      } else {
        // Continuous ink-drawing reveal: ink flows smoothly left-to-right across every line!
        const widths = lines.map((l) => Math.max(12, rightCtx.measureText(l).width));
        const totalW = widths.reduce((a, b) => a + b, 0) || 1;
        const drawDist = totalW * Math.min(1, Math.max(0, pageState.progress));

        let consumed = 0;
        lines.forEach((line, i) => {
          const lw = widths[i];
          const ly = startY + i * lineH;
          const lineDrawn = drawDist - consumed;
          consumed += lw;

          if (lineDrawn <= 0) return;

          if (lineDrawn >= lw) {
            // Fully drawn dry sepia ink
            rightCtx.save();
            rightCtx.fillStyle = "#180e06";
            rightCtx.shadowColor = "rgba(255, 196, 108, 0.14)";
            rightCtx.shadowBlur = 2;
            rightCtx.fillText(line, 122, ly);
            rightCtx.restore();
            return;
          }

          // Actively drawing line: crisp settled ink + soft feathered wet leading edge!
          const tipX = 122 + lineDrawn;
          const edgeW = 46;

          // 1. Settled ink behind the moving nib edge
          if (lineDrawn > edgeW * 0.4) {
            rightCtx.save();
            rightCtx.beginPath();
            rightCtx.rect(96, ly - 58, Math.max(0, tipX - 96 - edgeW * 0.5), 84);
            rightCtx.clip();
            rightCtx.fillStyle = "#180e06";
            rightCtx.fillText(line, 122, ly);
            rightCtx.restore();
          }

          // 2. Feathered wet-bleed strokes emerging continuously at the tip
          const bands = [
            { start: -edgeW * 0.65, end: -edgeW * 0.15, alpha: 0.72, blur: 1.6, glow: 5 },
            { start: -edgeW * 0.25, end: edgeW * 0.12, alpha: 0.42, blur: 3.2, glow: 9 },
          ];
          for (const b of bands) {
            rightCtx.save();
            rightCtx.beginPath();
            rightCtx.rect(tipX + b.start, ly - 60, b.end - b.start, 88);
            rightCtx.clip();
            rightCtx.globalAlpha = b.alpha;
            rightCtx.filter = `blur(${b.blur}px)`;
            rightCtx.fillStyle = "#130a04";
            rightCtx.shadowColor = "rgba(255, 196, 104, 0.72)";
            rightCtx.shadowBlur = b.glow;
            rightCtx.fillText(line, 122, ly);
            rightCtx.restore();
          }

          // 3. Subtle glistening ink head blooming as the invisible pen glides
          rightCtx.save();
          const dropG = rightCtx.createRadialGradient(tipX, ly - 14, 1, tipX, ly - 14, 18);
          dropG.addColorStop(0, "rgba(24, 13, 6, 0.36)");
          dropG.addColorStop(0.55, "rgba(255, 196, 104, 0.14)");
          dropG.addColorStop(1, "rgba(255, 196, 104, 0)");
          rightCtx.fillStyle = dropG;
          rightCtx.beginPath();
          rightCtx.arc(tipX, ly - 14, 18, 0, Math.PI * 2);
          rightCtx.fill();
          rightCtx.restore();
        });
      }
    } else {
      rightCtx.font = "40px 'Homemade Apple', 'Cormorant Garamond', cursive";
      const lines = wrapLines(rightCtx, pageState.text, 750);
      const lineH = 68;
      const startY = Math.max(300, 560 - (lines.length * lineH) / 2);

      let alpha = 0.96, blur = 0, dropY = 0, glow = 0;
      if (pageState.mode === "shining") {
        glow = 10 + Math.sin(pageState.progress * Math.PI * 2) * 5;
        alpha = 1;
      } else if (pageState.mode === "sucking") {
        const p = pageState.progress;
        alpha = Math.max(0, Math.pow(1 - p, 1.45));
        blur = p * 9;
        dropY = p * 18;
        glow = (1 - p) * 8;
      }

      rightCtx.globalAlpha = alpha;
      rightCtx.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px)` : "none";
      rightCtx.fillStyle = "#100804";
      if (glow > 0.5) {
        rightCtx.shadowColor = "rgba(255, 206, 118, 0.85)";
        rightCtx.shadowBlur = glow;
      }

      rightCtx.textAlign = "center";
      lines.forEach((line, i) => {
        rightCtx.fillText(line, 512, startY + i * lineH + dropY);
      });

      const lastIdx = Math.max(0, lines.length - 1);
      const lastLine = lines[lastIdx] || "";
      const tw = rightCtx.measureText(lastLine).width;
      pageState.caretNorm.x = Math.min(0.88, Math.max(0.16, (512 + tw / 2) / W));
      pageState.caretNorm.y = Math.min(0.84, Math.max(0.22, (startY + lastIdx * lineH) / H));
      rightCtx.textAlign = "left";
    }

    rightCtx.restore();
    rightTex.needsUpdate = true;
  }

  paintLeftPage();
  paintRightPage();

  // ---------- BLACK WROUGHT-IRON HEXAGONAL CANDLE LANTERN (Safely spaced right!) ----------

  const lanternGroup = new THREE.Group();
  const lanternClosedX = 3.55;
  const lanternOpenX = 4.45;
  lanternGroup.position.set(lanternClosedX, 0, 1.55);
  scene.add(lanternGroup);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.42, metalness: 0.86 });
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 6), ironMat);
  lBase.position.y = 0.07;
  lBase.castShadow = true;
  lBase.receiveShadow = true;
  lanternGroup.add(lBase);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.48, 6), ironMat);
    rib.position.set(Math.cos(a) * 0.54, 0.86, Math.sin(a) * 0.54);
    rib.castShadow = true;
    lanternGroup.add(rib);
  }

  const lRim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 6), ironMat);
  lRim.position.y = 1.62;
  lanternGroup.add(lRim);

  const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.48, 6), ironMat);
  lRoof.position.y = 1.9;
  lanternGroup.add(lRoof);

  // Top Brass Snuffer Ring (click to snuff out / relight!)
  const snufferRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 10, 20), brassMat);
  snufferRing.position.y = 2.22;
  lanternGroup.add(snufferRing);

  const snufferCap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.12, 12), brassMat);
  snufferCap.position.y = 2.13;
  lanternGroup.add(snufferCap);

  // Interactive Brass Dimmer Knob mounted on front-left face of the lantern base!
  const dimmerStem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 12), brassMat);
  dimmerStem.rotation.z = Math.PI / 2;
  dimmerStem.rotation.y = 0.5;
  dimmerStem.position.set(-0.56, 0.24, 0.28);
  lanternGroup.add(dimmerStem);

  const knobMat = new THREE.MeshStandardMaterial({
    color: 0xdab464,
    emissive: 0x000000,
    roughness: 0.24,
    metalness: 0.9,
  });
  const dimmerKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.11, 18), knobMat);
  dimmerKnob.rotation.z = Math.PI / 2;
  dimmerKnob.rotation.y = 0.5;
  dimmerKnob.position.set(-0.68, 0.24, 0.34);
  dimmerKnob.castShadow = true;
  lanternGroup.add(dimmerKnob);

  // Subtle notched ridge on knob so you literally see it turn as you scroll!
  const knobPointer = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.26), ironMat);
  knobPointer.position.set(-0.04, 0, 0);
  dimmerKnob.add(knobPointer);

  // Generous invisible hitbox so hovering/scrolling over the brass knob is effortless
  const knobHitbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 12, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  knobHitbox.position.copy(dimmerKnob.position);
  knobHitbox.userData.prop = "knob";
  lanternGroup.add(knobHitbox);

  // Switch hitbox covering candle, glass area, roof & top ring
  const lanternSwitchHit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.66, 0.66, 1.9, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  lanternSwitchHit.position.y = 1.32;
  lanternSwitchHit.userData.prop = "lanternSwitch";
  lanternGroup.add(lanternSwitchHit);

  // Rising wispy smoke particles when lantern is snuffed out
  const smokeCount = 24;
  const smokePositions = new Float32Array(smokeCount * 3);
  const smokeAges = new Float32Array(smokeCount);
  smokeAges.fill(99);
  const smokeGeom = new THREE.BufferGeometry();
  smokeGeom.setAttribute("position", new THREE.BufferAttribute(smokePositions, 3));
  const smokeMat = new THREE.PointsMaterial({
    map: makeBokehTexture(),
    color: 0x9aa2ad,
    size: 0.38,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const smokePoints = new THREE.Points(smokeGeom, smokeMat);
  lanternGroup.add(smokePoints);

  function triggerSmokePuff() {
    const arr = smokeGeom.attributes.position.array;
    for (let i = 0; i < smokeCount; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 0.14;
      arr[i * 3 + 1] = 1.15 + Math.random() * 0.18;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
      smokeAges[i] = Math.random() * 0.45;
    }
    smokeGeom.attributes.position.needsUpdate = true;
    smokeMat.opacity = 0.45;
  }

  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xf4e4c1,
    emissive: 0xffa642,
    emissiveIntensity: 0.46,
    roughness: 0.68,
  });
  const candlePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 16), waxMat);
  candlePillar.position.y = 0.58;
  lanternGroup.add(candlePillar);

  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.34, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe8a6 })
  );
  flameMesh.position.y = 1.18;
  lanternGroup.add(flameMesh);

  const flameHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeBokehTexture(),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  flameHalo.scale.set(2.3, 2.3, 1);
  flameHalo.position.y = 1.22;
  lanternGroup.add(flameHalo);

  // ---------- GLOSSY DARK GLASS INKWELL + BRASS EGG (Zero collision with diary!) ----------

  const inkwellGroup = new THREE.Group();
  const inkwellClosedX = 2.75;
  const inkwellOpenX = 3.85;
  inkwellGroup.position.set(inkwellClosedX, 0, -1.05);
  scene.add(inkwellGroup);

  const inkProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.5, 0.0),
    new THREE.Vector2(0.58, 0.22),
    new THREE.Vector2(0.56, 0.54),
    new THREE.Vector2(0.4, 0.74),
    new THREE.Vector2(0.26, 0.84),
    new THREE.Vector2(0.26, 1.0),
    new THREE.Vector2(0.32, 1.06),
    new THREE.Vector2(0.2, 1.08),
    new THREE.Vector2(0.17, 0.88),
  ];
  const inkwellBody = new THREE.Mesh(
    new THREE.LatheGeometry(inkProfile, 28),
    new THREE.MeshPhysicalMaterial({ color: 0x1e2416, roughness: 0.14, metalness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.12 })
  );
  inkwellBody.castShadow = true;
  inkwellBody.receiveShadow = true;
  inkwellGroup.add(inkwellBody);

  const inkCollar = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.042, 10, 24), brassMat);
  inkCollar.rotation.x = Math.PI / 2;
  inkCollar.position.y = 0.99;
  inkwellGroup.add(inkCollar);

  const brassEgg = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 24, 18),
    new THREE.MeshStandardMaterial({ color: 0xc2a25c, roughness: 0.26, metalness: 0.84 })
  );
  const eggClosedX = 3.55;
  const eggOpenX = 4.55;
  brassEgg.scale.set(1.0, 0.84, 1.24);
  brassEgg.position.set(eggClosedX, 0.18, -2.05);
  brassEgg.rotation.y = 0.5;
  brassEgg.castShadow = true;
  brassEgg.receiveShadow = true;
  brassEgg.userData.prop = "egg";
  scene.add(brassEgg);

  inkwellBody.userData.prop = "inkwell";
  inkCollar.userData.prop = "inkwell";

  // ---------- RICH HOGWARTS DESK DECORATIONS ----------

  // 1. Antique Brass Hourglass (positioned cleanly away from books; click to flip or drag to move!)
  const hourglassGroup = new THREE.Group();
  const hgClosedX = -2.85;
  const hgOpenX = -4.25;
  hourglassGroup.position.set(hgClosedX, 0.62, -0.15);
  scene.add(hourglassGroup);

  const hgFrame = new THREE.Group();
  hourglassGroup.add(hgFrame);

  const hgCapTop = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.09, 16), brassMat);
  hgCapTop.position.y = 0.56;
  hgCapTop.castShadow = true;
  hgFrame.add(hgCapTop);

  const hgCapBot = hgCapTop.clone();
  hgCapBot.position.y = -0.56;
  hgFrame.add(hgCapBot);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.12, 8), brassMat);
    rod.position.set(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3);
    rod.castShadow = true;
    hgFrame.add(rod);
  }

  const hgGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe6ea,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
  });
  const topBulb = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.52, 16), hgGlassMat);
  topBulb.rotation.x = Math.PI;
  topBulb.position.y = 0.27;
  hgFrame.add(topBulb);

  const botBulb = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.52, 16), hgGlassMat);
  botBulb.position.y = -0.27;
  hgFrame.add(botBulb);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe3b963, roughness: 0.85, emissive: 0x5c3e0d, emissiveIntensity: 0.22 });
  const topSand = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.26, 14), sandMat);
  topSand.rotation.x = Math.PI;
  topSand.position.y = 0.19;
  hgFrame.add(topSand);

  const botSand = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.22, 14), sandMat);
  botSand.position.y = -0.41;
  hgFrame.add(botSand);

  const hgHitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.45, 1.25, 10),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hgHitbox.userData.prop = "hourglass";
  hourglassGroup.add(hgHitbox);

  // 2. Rolled Parchment Scroll with Crimson Ribbon + Wax Seal Stamp (bottom-left foreground!)
  const scrollGroup = new THREE.Group();
  const scrollClosedX = -2.85;
  const scrollOpenX = -4.2;
  scrollGroup.position.set(scrollClosedX, 0.16, 1.65);
  scrollGroup.rotation.y = 0.48;
  scene.add(scrollGroup);

  const scrollPaper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 1.65, 18),
    new THREE.MeshStandardMaterial({ color: 0xdec89c, roughness: 0.86 })
  );
  scrollPaper.rotation.z = Math.PI / 2;
  scrollPaper.castShadow = true;
  scrollPaper.receiveShadow = true;
  scrollGroup.add(scrollPaper);

  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x6f1a18, roughness: 0.65 });
  const ribbonBand = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 8, 20), ribbonMat);
  ribbonBand.rotation.y = Math.PI / 2;
  scrollGroup.add(ribbonBand);

  scrollGroup.userData.prop = "scroll";
  scrollPaper.userData.prop = "scroll";
  ribbonBand.userData.prop = "scroll";

  // Crimson melted wax seal blob beside the scroll
  const waxBlob = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.22, 0.045, 14),
    new THREE.MeshStandardMaterial({ color: 0x7d1e1c, roughness: 0.35, metalness: 0.08 })
  );
  const sealClosedX = -2.1;
  const sealOpenX = -3.45;
  waxBlob.position.set(sealClosedX, 0.022, 2.25);
  waxBlob.receiveShadow = true;
  scene.add(waxBlob);

  // Antique Brass Wax Seal Stamp (click to press/thump!)
  const sealStampGroup = new THREE.Group();
  sealStampGroup.position.set(sealClosedX - 0.55, 0.0, 2.42);
  scene.add(sealStampGroup);

  const sealBase = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.12, 16), brassMat);
  sealBase.position.y = 0.06;
  sealBase.castShadow = true;
  sealStampGroup.add(sealBase);

  const sealHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.085, 0.42, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b1a12, roughness: 0.42 })
  );
  sealHandle.position.y = 0.32;
  sealHandle.castShadow = true;
  sealStampGroup.add(sealHandle);

  const sealKnob = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), brassMat);
  sealKnob.position.y = 0.55;
  sealKnob.castShadow = true;
  sealStampGroup.add(sealKnob);

  [sealBase, sealHandle, sealKnob].forEach((m) => { m.userData.prop = "seal"; });

  // 3. Vintage Brass Skeleton Key resting near the loose parchment slip
  const keyGroup = new THREE.Group();
  keyGroup.position.set(1.25, 0.04, -2.18);
  keyGroup.rotation.y = -0.62;
  scene.add(keyGroup);

  const keyBow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.032, 8, 18), brassMat);
  keyBow.rotation.x = Math.PI / 2;
  keyBow.castShadow = true;
  keyGroup.add(keyBow);

  const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), brassMat);
  keyShaft.rotation.z = Math.PI / 2;
  keyShaft.position.x = 0.48;
  keyShaft.castShadow = true;
  keyGroup.add(keyShaft);

  const keyTooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.14), brassMat);
  keyTooth1.position.set(0.76, 0, 0.08);
  keyGroup.add(keyTooth1);
  const keyTooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.11), brassMat);
  keyTooth2.position.set(0.64, 0, 0.065);
  keyGroup.add(keyTooth2);
  [keyBow, keyShaft, keyTooth1, keyTooth2].forEach((m) => { m.userData.prop = "key"; });

  // ---------- 3D STRIPED FEATHER QUILL ----------

  const quillGroup = new THREE.Group();
  scene.add(quillGroup);

  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.42, -0.13),
    new THREE.Vector3(0.16, 0.98, -0.42),
    new THREE.Vector3(0.28, 1.65, -0.84),
  ]);
  const shaftMesh = new THREE.Mesh(
    new THREE.TubeGeometry(shaftCurve, 20, 0.02, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xe7d4b0, roughness: 0.4 })
  );
  shaftMesh.castShadow = true;
  quillGroup.add(shaftMesh);

  const nibMesh = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18, 6), brassMat);
  nibMesh.rotation.x = Math.PI;
  nibMesh.position.y = 0.07;
  quillGroup.add(nibMesh);

  const featherGeom = new THREE.PlaneGeometry(0.44, 1.4, 8, 18);
  const fPos = featherGeom.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const y = fPos.getY(i);
    const t = (y + 0.7) / 1.4;
    fPos.setX(i, x * Math.sin(Math.pow(t, 0.75) * Math.PI));
    fPos.setZ(i, Math.pow(t, 1.4) * 0.12 - Math.abs(x) * 0.1);
  }
  featherGeom.computeVertexNormals();
  const featherMesh = new THREE.Mesh(
    featherGeom,
    new THREE.MeshStandardMaterial({ map: makeFeatherTexture(), roughness: 0.72, side: THREE.DoubleSide })
  );
  featherMesh.position.set(0.2, 1.12, -0.48);
  featherMesh.rotation.set(-0.46, 0.22, -0.14);
  featherMesh.castShadow = true;
  quillGroup.add(featherMesh);

  const quillRestRot = new THREE.Euler(0.22, -0.35, -0.36);
  quillGroup.position.set(inkwellClosedX, 0.82, -1.05);
  quillGroup.rotation.copy(quillRestRot);

  const quillTargetPos = new THREE.Vector3(inkwellClosedX, 0.82, -1.05);
  const quillTargetRot = quillRestRot.clone();
  const QUILL_RETURN_MS = 3000;
  let quillActive = false;
  let quillHasLanded = false;
  let quillScribbling = false;
  let quillIdleTimer = null;
  let quillReturnTimer = null;

  // Draft buffer: text waits until the quill physically lands on the page!
  let targetDraftText = "";
  let renderedDraftLen = 0;
  let lastCharStamp = 0;

  function computePageCaretWorld(text) {
    const W = 1024, H = 1280;
    rightCtx.save();
    rightCtx.font = "40px 'Homemade Apple', 'Cormorant Garamond', cursive";
    const lines = wrapLines(rightCtx, text || " ", 750);
    const lineH = 68;
    const startY = Math.max(300, 560 - (lines.length * lineH) / 2);
    const lastIdx = Math.max(0, lines.length - 1);
    const lastLine = lines[lastIdx] || "";
    const tw = rightCtx.measureText(lastLine).width;
    const normX = Math.min(0.88, Math.max(0.16, (512 + tw / 2) / W));
    const normY = Math.min(0.84, Math.max(0.22, (startY + lastIdx * lineH) / H));
    rightCtx.restore();

    const pageW = DIARY_W - 0.14;
    const pageD = DIARY_D - 0.18;
    const localX = (normX - 0.5) * pageW;
    const localZ = (normY - 0.5) * pageD;
    const archY = Math.sin(normX * Math.PI * 0.94) * 0.13;
    return {
      x: diaryGroup.position.x + 0.01 + localX,
      y: 0.065 + PAGE_BLOCK_H + 0.02 + archY,
      z: diaryGroup.position.z + localZ,
    };
  }

  function moveQuillToPageCaret(textForCaret) {
    const pos = computePageCaretWorld(textForCaret);
    quillTargetPos.set(pos.x, pos.y, pos.z);
    quillTargetRot.set(-0.22, 0.48, -0.32);

    if (!quillActive) {
      quillHasLanded = false;
    }
    quillActive = true;
    quillScribbling = true;

    clearTimeout(quillIdleTimer);
    quillIdleTimer = setTimeout(() => { quillScribbling = false; }, 320);

    // Return to the ink bottle after exactly 3 seconds of no typing!
    clearTimeout(quillReturnTimer);
    quillReturnTimer = setTimeout(() => {
      returnQuillToInkwell();
    }, QUILL_RETURN_MS);
  }

  function returnQuillToInkwell() {
    clearTimeout(quillIdleTimer);
    clearTimeout(quillReturnTimer);
    quillActive = false;
    quillHasLanded = false;
    quillScribbling = false;
    quillTargetPos.set(inkwellGroup.position.x, 0.82, inkwellGroup.position.z);
    quillTargetRot.copy(quillRestRot);
  }

  // ---------- Soft Round Golden Bokeh Dust Motes ----------

  const moteCount = 58;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 12;
    motePositions[i * 3 + 1] = 0.4 + Math.random() * 4.4;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  const moteGeom = new THREE.BufferGeometry();
  moteGeom.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: makeBokehTexture(),
    color: 0xffd28a,
    size: 0.16,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(moteGeom, moteMat);
  scene.add(dustPoints);

  // ---------- Mood Colors & Raycasting ----------

  const MOOD_COLORS = {
    neutral: 0xffaa4c,
    restless: 0xff9f38,
    heavy: 0xe67a3e,
    anxious: 0x8fbce6,
    empty: 0xaab2bd,
    tired: 0xe6a15c,
  };
  let targetLightColor = new THREE.Color(MOOD_COLORS.neutral);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const mouseParallax = { x: 0, y: 0 };
  let isOpen = false;
  let coverTargetAngle = 0;
  let coverCurrentAngle = 0;
  let flickerEnabled = true;

  // Interactive Lantern & Prop states
  let lanternOn = true;
  let lanternBrightness = 1.0; // 0.15 .. 1.9
  let knobAngle = 0;
  let knobTargetAngle = 0;
  let hoveredProp = null;
  let hourglassTargetRotZ = 0;
  let hourglassCurrentRotZ = 0;
  let hourglassSandPhase = 1.0;
  let eggWobble = 0;
  let sealPress = 0;
  let keySpin = 0;
  let dipTimer = 0;

  const PROP_LABELS = {
    diary: "Click to open the diary",
    knob: "Scroll to dim/brighten · Click to step",
    lanternSwitch: () => (lanternOn ? "Drag to move · Click to extinguish" : "Drag to move · Click to relight"),
    inkwell: "Drag to move · Click to dip quill",
    egg: "Drag to move · Click to wobble",
    hourglass: "Drag to move · Click to flip",
    seal: "Drag to move · Click to stamp",
    key: "Drag to move · Click to spin",
    scroll: "Drag to move the scroll",
  };

  // True 3D pick-and-place drag state on the wooden tabletop plane (y = 0)
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const dragIntersect = new THREE.Vector3();
  const dragOffset = new THREE.Vector3();
  const DRAGGABLES = {
    lanternSwitch: { obj: lanternGroup, baseY: 0, liftY: 0.42 },
    inkwell: { obj: inkwellGroup, baseY: 0, liftY: 0.36 },
    egg: { obj: brassEgg, baseY: 0.18, liftY: 0.32 },
    hourglass: { obj: hourglassGroup, baseY: 0.62, liftY: 0.38 },
    seal: { obj: sealStampGroup, baseY: 0, liftY: 0.34 },
    key: { obj: keyGroup, baseY: 0.04, liftY: 0.28 },
    scroll: { obj: scrollGroup, baseY: 0.16, liftY: 0.28 },
  };
  const manuallyMoved = new Set();
  let activeDrag = null; // { prop, obj, baseY, liftY, startX, startY, moved }

  function getInteractiveTargets() {
    const list = [
      knobHitbox, lanternSwitchHit, inkwellBody, brassEgg, hgHitbox,
      sealBase, sealHandle, sealKnob, keyBow, keyShaft, scrollPaper, ribbonBand,
    ];
    if (!isOpen) list.push(frontCover, backBoard, rightPageBlock);
    return list;
  }

  function resolveProp(hitObj) {
    if (hitObj.userData?.prop) return hitObj.userData.prop;
    if (hitObj === frontCover || hitObj === backBoard || hitObj === rightPageBlock) return "diary";
    return null;
  }

  function updateCanvasCursor(prop) {
    canvas.classList.toggle("grabbing", Boolean(activeDrag));
    canvas.classList.toggle("ns-resize", !activeDrag && prop === "knob");
    canvas.classList.toggle("grab", !activeDrag && Boolean(prop && DRAGGABLES[prop]));
    canvas.classList.toggle("pointer", !activeDrag && prop === "diary");
  }

  window.addEventListener("mousemove", (e) => {
    mouseParallax.x = e.clientX / window.innerWidth - 0.5;
    mouseParallax.y = e.clientY / window.innerHeight - 0.5;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    // If holding a 3D prop, move it smoothly across the wooden desk!
    if (activeDrag) {
      const dist = Math.hypot(e.clientX - activeDrag.startX, e.clientY - activeDrag.startY);
      if (dist > 5) {
        activeDrag.moved = true;
        manuallyMoved.add(activeDrag.prop);
      }
      if (activeDrag.moved && raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
        const clampedX = Math.max(-5.6, Math.min(5.6, dragIntersect.x + dragOffset.x));
        const clampedZ = Math.max(-3.1, Math.min(3.0, dragIntersect.z + dragOffset.z));
        activeDrag.obj.position.x = clampedX;
        activeDrag.obj.position.z = clampedZ;
        activeDrag.obj.position.y += (activeDrag.baseY + activeDrag.liftY - activeDrag.obj.position.y) * 0.35;
        if (activeDrag.prop === "lanternSwitch") {
          lanternLight.position.x = clampedX;
          lanternLight.position.z = clampedZ;
        }
      }
      if (onHoverProp) onHoverProp(null, 0, 0);
      updateCanvasCursor(null);
      return;
    }

    const hits = raycaster.intersectObjects(getInteractiveTargets(), true);
    const prop = hits.length > 0 ? resolveProp(hits[0].object) : null;
    hoveredProp = prop;
    updateCanvasCursor(prop);

    if (onHoverProp) {
      if (!prop) onHoverProp(null, 0, 0);
      else {
        const label = typeof PROP_LABELS[prop] === "function" ? PROP_LABELS[prop]() : PROP_LABELS[prop];
        onHoverProp(label, e.clientX, e.clientY);
      }
    }
  });

  // Grab a desk prop on pointerdown!
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(getInteractiveTargets(), true);
    if (!hits.length) return;
    const prop = resolveProp(hits[0].object);

    if (prop && DRAGGABLES[prop]) {
      const meta = DRAGGABLES[prop];
      if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
        dragOffset.set(meta.obj.position.x - dragIntersect.x, 0, meta.obj.position.z - dragIntersect.z);
        activeDrag = {
          prop,
          obj: meta.obj,
          baseY: meta.baseY,
          liftY: meta.liftY,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        updateCanvasCursor(prop);
      }
    } else if (prop === "diary" && !isOpen && onDiaryClick) {
      onDiaryClick();
    } else if (prop === "knob") {
      lanternBrightness = lanternBrightness > 1.2 ? 0.45 : lanternBrightness < 0.7 ? 1.0 : 1.65;
      knobTargetAngle += 0.9;
      if (!lanternOn) lanternOn = true;
      if (onSoundCue) onSoundCue("knob");
    }
  });

  // Drop prop onto wooden planks (or trigger click action if it wasn't dragged!)
  window.addEventListener("pointerup", (e) => {
    if (!activeDrag) return;
    const drag = activeDrag;
    activeDrag = null;
    drag.obj.position.y = drag.baseY;
    updateCanvasCursor(hoveredProp);

    if (drag.moved) {
      // Gentle thud/clink when placed down on the wooden desk
      if (onSoundCue) onSoundCue("clink");
      return;
    }

    // Quick click without dragging → trigger prop's signature action!
    if (drag.prop === "lanternSwitch") {
      lanternOn = !lanternOn;
      if (!lanternOn) {
        triggerSmokePuff();
        if (onSoundCue) onSoundCue("snuff");
      } else if (onSoundCue) onSoundCue("relight");
      if (onHoverProp) onHoverProp(PROP_LABELS.lanternSwitch(), e.clientX, e.clientY);
    } else if (drag.prop === "hourglass") {
      hourglassTargetRotZ += Math.PI;
      hourglassSandPhase = 0;
      if (onSoundCue) onSoundCue("flip");
    } else if (drag.prop === "egg") {
      eggWobble = 1.0;
      if (onSoundCue) onSoundCue("clink");
    } else if (drag.prop === "seal") {
      sealPress = 1.0;
      if (onSoundCue) onSoundCue("clink");
    } else if (drag.prop === "key") {
      keySpin = 1.0;
      if (onSoundCue) onSoundCue("clink");
    } else if (drag.prop === "inkwell") {
      dipTimer = 0.6;
      if (onSoundCue) onSoundCue("dip");
    }
  });

  // SCROLL over brass lantern knob adjusts brightness smoothly!
  window.addEventListener(
    "wheel",
    (e) => {
      if (hoveredProp !== "knob") return;
      e.preventDefault();
      const delta = -Math.sign(e.deltaY) * 0.14;
      lanternBrightness = Math.min(1.9, Math.max(0.18, lanternBrightness + delta));
      knobTargetAngle += delta * 2.4;
      if (!lanternOn && delta > 0) {
        lanternOn = true;
        if (onSoundCue) onSoundCue("relight");
      } else if (onSoundCue) {
        onSoundCue("knob");
      }
    },
    { passive: false }
  );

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

    // Smooth hinged cover swing (0 closed -> +Math.PI flat on desk!)
    coverCurrentAngle += (coverTargetAngle - coverCurrentAngle) * 0.06;
    coverPivot.rotation.z = coverCurrentAngle;
    const openT = Math.min(1, Math.max(0, coverCurrentAngle / Math.PI));
    coverPivot.position.y = (0.065 + PAGE_BLOCK_H) * (1 - openT) + 0.065 * openT;

    // Reveal right page only once cover lifts away (zero clipping while closed!)
    rightPageMesh.visible = coverCurrentAngle > 0.14;
    const archEase = Math.min(1, Math.max(0, (coverCurrentAngle - 0.14) / 0.8));
    rightPageMesh.scale.z = 0.05 + 0.95 * archEase;

    // Reveal left page cleanly once cover swings past vertical
    const showLeft = coverCurrentAngle > 1.35;
    leftPageBlock.visible = showLeft;
    leftPageMesh.visible = showLeft;
    const leftArch = Math.min(1, Math.max(0, (coverCurrentAngle - 1.35) / 1.1));
    leftPageMesh.scale.z = 0.05 + 0.95 * leftArch;

    // Drop spine wall down softly when open so gutter looks like a real valley crease!
    spineWall.scale.y = 1 - openT * 0.72;
    spineWall.position.y = ((PAGE_BLOCK_H + 0.13) * spineWall.scale.y) / 2;

    // Smoothly slide diary & unmoved props apart so NOTHING ever overlaps!
    const targetDiaryX = isOpen ? 1.0 : -0.35;
    diaryGroup.position.x += (targetDiaryX - diaryGroup.position.x) * 0.055;
    if (!manuallyMoved.has("inkwell")) inkwellGroup.position.x += ((isOpen ? inkwellOpenX : inkwellClosedX) - inkwellGroup.position.x) * 0.055;
    if (!manuallyMoved.has("lanternSwitch")) lanternGroup.position.x += ((isOpen ? lanternOpenX : lanternClosedX) - lanternGroup.position.x) * 0.055;
    if (!manuallyMoved.has("egg")) brassEgg.position.x += ((isOpen ? eggOpenX : eggClosedX) - brassEgg.position.x) * 0.055;
    if (!manuallyMoved.has("hourglass")) hourglassGroup.position.x += ((isOpen ? hgOpenX : hgClosedX) - hourglassGroup.position.x) * 0.055;
    if (!manuallyMoved.has("scroll")) scrollGroup.position.x += ((isOpen ? scrollOpenX : scrollClosedX) - scrollGroup.position.x) * 0.055;
    if (!manuallyMoved.has("seal")) {
      waxBlob.position.x += ((isOpen ? sealOpenX : sealClosedX) - waxBlob.position.x) * 0.055;
      sealStampGroup.position.x += (((isOpen ? sealOpenX : sealClosedX) - 0.55) - sealStampGroup.position.x) * 0.055;
    }
    lanternLight.position.x = lanternGroup.position.x;
    lanternLight.position.z = lanternGroup.position.z;

    // Brass knob rotation & hover glow highlight
    knobAngle += (knobTargetAngle - knobAngle) * 0.16;
    dimmerKnob.rotation.x = knobAngle;
    knobMat.emissive.setHex(hoveredProp === "knob" ? 0x6e4716 : 0x000000);

    // Interactive props micro-animations
    hourglassCurrentRotZ += (hourglassTargetRotZ - hourglassCurrentRotZ) * 0.09;
    hgFrame.rotation.z = hourglassCurrentRotZ;
    hourglassSandPhase = Math.min(1, hourglassSandPhase + 0.0025);
    topSand.scale.y = Math.max(0.12, 1 - hourglassSandPhase * 0.72);
    botSand.scale.y = Math.max(0.18, 0.25 + hourglassSandPhase * 0.75);

    if (eggWobble > 0.01) {
      eggWobble *= 0.94;
      brassEgg.rotation.z = Math.sin(t * 24) * eggWobble * 0.35;
      brassEgg.rotation.x = Math.cos(t * 19) * eggWobble * 0.22;
    } else {
      brassEgg.rotation.z *= 0.9;
      brassEgg.rotation.x *= 0.9;
    }

    if (sealPress > 0.01) {
      sealPress *= 0.88;
      sealStampGroup.position.y = Math.sin(sealPress * Math.PI) * 0.24;
    } else sealStampGroup.position.y = 0;

    if (keySpin > 0.01) {
      keySpin *= 0.93;
      keyGroup.rotation.y += keySpin * 0.22;
    }

    if (dipTimer > 0) {
      dipTimer -= 0.016;
      if (!quillActive) {
        quillTargetPos.set(inkwellGroup.position.x, 0.58, inkwellGroup.position.z);
      }
    } else if (!quillActive) {
      quillTargetPos.set(inkwellGroup.position.x, 0.82, inkwellGroup.position.z);
    }

    // Smoke curl animation after extinguishing the lantern
    if (smokeMat.opacity > 0.01) {
      const sArr = smokeGeom.attributes.position.array;
      for (let i = 0; i < smokeCount; i++) {
        smokeAges[i] += 0.018;
        sArr[i * 3 + 1] += 0.018;
        sArr[i * 3] += Math.sin(t * 2.5 + i) * 0.004;
      }
      smokeGeom.attributes.position.needsUpdate = true;
      smokeMat.opacity *= 0.985;
    }

    // Smooth camera glide + gentle mouse parallax
    const px = flickerEnabled ? mouseParallax.x * 0.36 : 0;
    const py = flickerEnabled ? mouseParallax.y * 0.24 : 0;
    camera.position.lerp(new THREE.Vector3(camTargetPos.x + px, camTargetPos.y - py * 0.45, camTargetPos.z + py * 0.28), 0.05);
    camCurrentLook.lerp(camTargetLook, 0.055);
    camera.lookAt(camCurrentLook);

    // Lantern brightness, on/off switch & moody moonlight fallback!
    lanternLight.color.lerp(targetLightColor, 0.04);
    moteMat.color.lerp(lanternOn ? targetLightColor : new THREE.Color(0x88a4cc), 0.04);
    const targetIntensity = lanternOn ? 26 * lanternBrightness : 0;
    const flick = flickerEnabled && lanternOn
      ? (Math.sin(t * 7.2) * 0.8 + Math.sin(t * 17.5) * 0.4 + Math.cos(t * 3.1) * 0.5) * lanternBrightness
      : 0;
    lanternLight.intensity += (Math.max(0, targetIntensity + flick * 1.1) - lanternLight.intensity) * 0.14;

    flameMesh.visible = lanternOn;
    flameHalo.visible = lanternOn;
    if (lanternOn) {
      const fScale = 0.45 + lanternBrightness * 0.55;
      flameMesh.scale.set(
        fScale * (1 + (flickerEnabled ? Math.sin(t * 12) * 0.05 : 0)),
        fScale * (1 + (flickerEnabled ? Math.cos(t * 15) * 0.09 : 0)),
        fScale
      );
      flameHalo.scale.setScalar((1.1 + lanternBrightness * 1.25) + (flickerEnabled ? Math.sin(t * 8) * 0.08 : 0));
      flameHalo.material.opacity = Math.min(0.95, 0.25 + lanternBrightness * 0.48);
      waxMat.emissiveIntensity = 0.12 + lanternBrightness * 0.36;
    } else {
      waxMat.emissiveIntensity *= 0.9;
    }

    // Cool moonlight rises gently if you turn off the lantern so the scene looks haunting, never pitch black
    const targetMoonAmp = lanternOn ? 0.62 : 0.42;
    moonAmbient.intensity += (targetMoonAmp - moonAmbient.intensity) * 0.06;
    moonAmbient.color.lerp(new THREE.Color(lanternOn ? 0x462d1c : 0x24334c), 0.05);
    rimLight.intensity += ((lanternOn ? 0.48 : 1.05) - rimLight.intensity) * 0.05;

    const targetRead = isOpen ? (lanternOn ? 6.5 + lanternBrightness * 5.0 : 4.2) : 0.0;
    readingLight.intensity += (targetRead - readingLight.intensity) * 0.06;
    readingLight.color.lerp(new THREE.Color(lanternOn ? 0xffe5b8 : 0xaec4e6), 0.05);

    // Live 3D quill flight + write ONLY after the nib reaches the page!
    const distToTarget = quillGroup.position.distanceTo(quillTargetPos);
    if (quillActive && !quillHasLanded && distToTarget < 0.22) {
      quillHasLanded = true;
    }

    const flyRate = quillActive ? (quillHasLanded ? 0.28 : 0.19) : 0.075;
    quillGroup.position.lerp(quillTargetPos, flyRate);

    // Reveal buffered draft text smoothly letter-by-letter once the quill nib lands!
    if (quillActive && quillHasLanded && pageState.mode !== "shining" && pageState.mode !== "sucking" && pageState.mode !== "riddle" && pageState.mode !== "fading") {
      if (renderedDraftLen < targetDraftText.length) {
        const nowMs = performance.now();
        if (nowMs - lastCharStamp >= 26) {
          lastCharStamp = nowMs;
          renderedDraftLen++;
          const slice = targetDraftText.slice(0, renderedDraftLen);
          pageState.mode = slice ? "draft" : "blank";
          pageState.text = slice;
          pageState.progress = 1;
          paintRightPage();
          const pos = computePageCaretWorld(slice);
          quillTargetPos.set(pos.x, pos.y, pos.z);
          quillScribbling = true;
          if (onSoundCue && slice[slice.length - 1] !== " ") onSoundCue("tick");
        }
      } else if (renderedDraftLen > targetDraftText.length) {
        renderedDraftLen = targetDraftText.length;
        pageState.mode = renderedDraftLen ? "draft" : "blank";
        pageState.text = targetDraftText;
        pageState.progress = 1;
        paintRightPage();
        const pos = computePageCaretWorld(targetDraftText);
        quillTargetPos.set(pos.x, pos.y, pos.z);
      }
    }

    const showScribble = quillActive && quillHasLanded && (quillScribbling || renderedDraftLen < targetDraftText.length);
    if (showScribble) {
      quillGroup.position.x += Math.sin(t * 38) * 0.016;
      quillGroup.position.z += Math.cos(t * 44) * 0.01;
      quillGroup.position.y += Math.abs(Math.sin(t * 28)) * 0.016;
      quillGroup.rotation.z = quillTargetRot.z + Math.sin(t * 32) * 0.055;
      quillGroup.rotation.x = quillTargetRot.x + Math.cos(t * 26) * 0.04;
    } else {
      quillGroup.rotation.x += (quillTargetRot.x - quillGroup.rotation.x) * 0.08;
      quillGroup.rotation.y += (quillTargetRot.y - quillGroup.rotation.y) * 0.08;
      quillGroup.rotation.z += (quillTargetRot.z - quillGroup.rotation.z) * 0.08;
    }

    // Soft floating bokeh dust motes
    if (flickerEnabled) {
      const mArr = dustPoints.geometry.attributes.position.array;
      for (let i = 0; i < moteCount; i++) {
        mArr[i * 3 + 1] += 0.002;
        mArr[i * 3] += Math.sin(t * 0.45 + i) * 0.001;
        if (mArr[i * 3 + 1] > 4.8) mArr[i * 3 + 1] = 0.35;
      }
      dustPoints.geometry.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  animate();

  return {
    openDiary() {
      isOpen = true;
      coverTargetAngle = Math.PI - 0.04;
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
    setMood(mood) { targetLightColor.setHex(MOOD_COLORS[mood] || MOOD_COLORS.neutral); },
    setFlicker(enabled) { flickerEnabled = Boolean(enabled); },
    setDraft(text) {
      targetDraftText = String(text || "");

      // Immediately clear Tom Riddle's reply when the user starts typing again!
      if (pageState.mode === "riddle" || pageState.mode === "fading") {
        renderedDraftLen = 0;
        pageState.mode = "blank";
        pageState.text = "";
        pageState.progress = 1;
        paintRightPage();
      }

      if (!targetDraftText) {
        renderedDraftLen = 0;
        pageState.mode = "blank";
        pageState.text = "";
        pageState.progress = 1;
        paintRightPage();
        clearTimeout(quillReturnTimer);
        quillReturnTimer = setTimeout(() => returnQuillToInkwell(), QUILL_RETURN_MS);
        return;
      }

      if (targetDraftText.length < renderedDraftLen) {
        // User deleted characters — sync immediately while quill stays poised!
        renderedDraftLen = targetDraftText.length;
        pageState.mode = "draft";
        pageState.text = targetDraftText;
        pageState.progress = 1;
        paintRightPage();
      }

      if (isOpen) {
        // Fly quill straight to the exact writing line FIRST; text prints once nib lands!
        const aimText = renderedDraftLen > 0 ? targetDraftText.slice(0, renderedDraftLen) : "";
        moveQuillToPageCaret(aimText);
      }
    },
    setInkPhase(mode, text, progress = 1) {
      if (mode !== "draft") {
        targetDraftText = "";
        renderedDraftLen = 0;
        returnQuillToInkwell();
      }
      pageState.mode = mode;
      pageState.text = text;
      pageState.progress = progress;
      paintRightPage();
    },
    refreshFonts() { paintLeftPage(); paintRightPage(); },
    returnQuill: returnQuillToInkwell,
  };
}
