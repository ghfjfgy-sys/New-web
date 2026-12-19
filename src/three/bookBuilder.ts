import * as THREE from 'three';
import { BindingFinish, BookItem } from '../types/bookstore';
import { BINDING_FINISHES } from '../data/books';

export interface Book3DParts {
  root: THREE.Group;
  frontPivot: THREE.Group;
  backCover: THREE.Mesh;
  spineGroup: THREE.Group;
  pageBlock: THREE.Mesh;
  emblemMesh: THREE.Mesh;
  ribbonMesh: THREE.Mesh;
  coverMaterial: THREE.MeshPhysicalMaterial;
  spineMaterial: THREE.MeshPhysicalMaterial;
  accentMaterial: THREE.MeshPhysicalMaterial;
  coverTexture: THREE.CanvasTexture;
  spineTexture: THREE.CanvasTexture;
  innerPageTexture: THREE.CanvasTexture;
  endpaperTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: BookItem['palette']['motif'],
  cx: number,
  cy: number,
  accent: string,
) {
  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 2.5;

  if (motif === 'astrolabe') {
    for (const r of [145, 118, 88, 52]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
      ctx.lineTo(cx + Math.cos(a) * 145, cy + Math.sin(a) * 145);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx + 22, cy - 18, 44, 0, Math.PI * 2);
    ctx.stroke();
  } else if (motif === 'arch') {
    ctx.strokeRect(cx - 115, cy - 145, 230, 290);
    ctx.beginPath();
    ctx.moveTo(cx - 82, cy + 120);
    ctx.lineTo(cx - 82, cy - 30);
    ctx.arc(cx, cy - 30, 82, Math.PI, 0, false);
    ctx.lineTo(cx + 82, cy + 120);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy + 120);
    ctx.lineTo(cx - 52, cy - 22);
    ctx.arc(cx, cy - 22, 52, Math.PI, 0, false);
    ctx.lineTo(cx + 52, cy + 120);
    ctx.stroke();
  } else if (motif === 'waves') {
    for (let row = -5; row <= 5; row++) {
      ctx.beginPath();
      for (let x = -130; x <= 130; x += 6) {
        const y = row * 20 + Math.sin(x * 0.032 + row * 0.45) * 24;
        if (x === -130) ctx.moveTo(cx + x, cy + y);
        else ctx.lineTo(cx + x, cy + y);
      }
      ctx.stroke();
    }
  } else if (motif === 'rosette') {
    ctx.strokeRect(cx - 130, cy - 165, 260, 330);
    ctx.strokeRect(cx - 118, cy - 153, 236, 306);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.strokeRect(-55, -55, 110, 110);
      ctx.restore();
    }
  } else if (motif === 'grid') {
    const step = 36;
    for (let x = -108; x <= 108; x += step) {
      ctx.beginPath();
      ctx.moveTo(cx + x, cy - 108);
      ctx.lineTo(cx + x, cy + 108);
      ctx.stroke();
    }
    for (let y = -108; y <= 108; y += step) {
      ctx.beginPath();
      ctx.moveTo(cx - 108, cy + y);
      ctx.lineTo(cx + 108, cy + y);
      ctx.stroke();
    }
  } else if (motif === 'prism') {
    for (let i = 0; i < 4; i++) {
      const s = 130 - i * 26;
      ctx.beginPath();
      ctx.moveTo(cx, cy - s);
      ctx.lineTo(cx + s * 0.88, cy + s * 0.65);
      ctx.lineTo(cx - s * 0.88, cy + s * 0.65);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (motif === 'compass') {
    ctx.beginPath();
    ctx.arc(cx, cy, 125, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const len = i % 2 === 0 ? 135 : 85;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, 110, 0.2, Math.PI * 1.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 78, -0.4, Math.PI * 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function createCoverTexture(
  book: BookItem,
  coverHex: string,
  accentHex: string,
  maxAnisotropy: number,
  onTextureLoaded?: () => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich cloth / leather grain background
  ctx.fillStyle = coverHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle linen weave texture
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.04)';
  for (let x = 0; x < canvas.width; x += 4) {
    ctx.fillRect(x, 0, 1, canvas.height);
  }

  // Outer foil border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
  ctx.lineWidth = 1;
  ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

  // Central motif illustration
  drawMotif(ctx, book.palette.motif, canvas.width / 2, 470, accentHex);

  // Editorial typography
  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.font = '600 32px "Fraunces", Georgia, serif';
  ctx.fillText(book.titleEn.toUpperCase(), canvas.width / 2, 165);

  ctx.font = '500 26px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(book.titleAr, canvas.width / 2, 222);

  ctx.font = '400 20px "IBM Plex Mono", monospace';
  ctx.fillText(book.authorEn.toUpperCase(), canvas.width / 2, 875);

  ctx.font = '400 18px "IBM Plex Sans Arabic", sans-serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText(`دار المدار · ${book.year}`, canvas.width / 2, 922);
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;

  if (book.coverImage) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        ctx.save();
        ctx.drawImage(img, 58, 58, canvas.width - 116, canvas.height - 116);
        // Subtle vignette & gold foil frame over uploaded artwork
        const scrim = ctx.createLinearGradient(0, canvas.height - 260, 0, canvas.height - 58);
        scrim.addColorStop(0, 'rgba(0,0,0,0)');
        scrim.addColorStop(1, 'rgba(0,0,0,0.68)');
        ctx.fillStyle = scrim;
        ctx.fillRect(58, canvas.height - 260, canvas.width - 116, 202);
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 2;
        ctx.strokeRect(58, 58, canvas.width - 116, canvas.height - 116);
        ctx.fillStyle = '#F7F5F0';
        ctx.textAlign = 'center';
        ctx.font = '600 26px "IBM Plex Sans Arabic", sans-serif';
        ctx.fillText(book.titleAr, canvas.width / 2, 888);
        ctx.font = '400 18px "IBM Plex Sans Arabic", sans-serif';
        ctx.fillStyle = accentHex;
        ctx.fillText(book.authorAr, canvas.width / 2, 928);
        ctx.restore();
        texture.needsUpdate = true;
        onTextureLoaded?.();
      } catch {
        // Ignore tainted canvas errors
      }
    };
    img.src = book.coverImage;
  }

  return texture;
}

function createSpineTexture(
  book: BookItem,
  spineHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = spineHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 28, canvas.width - 36, canvas.height - 56);

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 28px "Fraunces", Georgia, serif';
  ctx.fillText(book.titleEn.toUpperCase(), 0, 0);
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createInnerPageTexture(book: BookItem, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F6F1E6';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper shading near spine
  const grad = ctx.createLinearGradient(0, 0, 90, 0);
  grad.addColorStop(0, 'rgba(60,45,30,0.18)');
  grad.addColorStop(1, 'rgba(60,45,30,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 90, canvas.height);

  ctx.strokeStyle = '#C9B99B';
  ctx.lineWidth = 2;
  ctx.strokeRect(64, 64, canvas.width - 128, canvas.height - 128);

  ctx.fillStyle = '#2A241E';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(book.titleAr, canvas.width / 2, 230);

  ctx.font = '600 24px "Fraunces", Georgia, serif';
  ctx.fillStyle = '#6B5A45';
  ctx.fillText(book.titleEn, canvas.width / 2, 280);

  ctx.font = '500 22px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = '#3B332B';
  ctx.fillText(book.authorAr, canvas.width / 2, 350);

  // Excerpt lines wrapped manually
  ctx.font = '400 21px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillStyle = '#4A4036';
  const words = book.excerptAr.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > 520) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, idx) => {
    ctx.fillText(l, canvas.width / 2, 470 + idx * 40);
  });

  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#8C7A63';
  ctx.fillText(`ISBN ${book.isbn}`, canvas.width / 2, 860);
  ctx.fillText(`${book.pages} PAGES · AL-MADAR PRESS`, canvas.width / 2, 895);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

function createEndpaperTexture(endpaperHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = endpaperHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1.5;
  for (let y = 0; y <= 512; y += 32) {
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createPageEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#EFE9DA';
  ctx.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 3) {
    ctx.fillStyle = x % 6 === 0 ? 'rgba(90,72,50,0.12)' : 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 1, 512);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function buildProceduralBook(
  book: BookItem,
  finish: BindingFinish,
  maxAnisotropy: number,
  clickableTag?: string,
  onTextureLoaded?: () => void,
): Book3DParts {
  const finishSpec = BINDING_FINISHES.find((f) => f.id === finish);
  const coverHex = finish === 'original' || !finishSpec?.coverHex ? book.palette.coverHex : finishSpec.coverHex;
  const spineHex = finish === 'original' || !finishSpec?.coverHex ? book.palette.spineHex : finishSpec.coverHex;
  const accentHex = finish === 'original' || !finishSpec?.accentHex ? book.palette.accentHex : finishSpec.accentHex;

  const width = 1.68;
  const height = 2.34;
  const thickness = 0.28;
  const boardDepth = 0.032;

  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const coverTexture = createCoverTexture(book, coverHex, accentHex, maxAnisotropy, onTextureLoaded);
  const spineTexture = createSpineTexture(book, spineHex, accentHex, maxAnisotropy);
  const innerPageTexture = createInnerPageTexture(book, maxAnisotropy);
  const endpaperTexture = createEndpaperTexture(book.palette.endpaperHex, accentHex);
  const pageEdgeTexture = createPageEdgeTexture();
  textures.push(coverTexture, spineTexture, innerPageTexture, endpaperTexture, pageEdgeTexture);

  const coverMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: coverTexture,
    roughness: 0.62,
    metalness: 0.05,
    clearcoat: 0.14,
    clearcoatRoughness: 0.55,
  });

  const boardBaseMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(coverHex),
    roughness: 0.68,
    metalness: 0.06,
  });

  const spineMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: spineTexture,
    roughness: 0.55,
    metalness: 0.08,
  });

  const accentMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.92,
    roughness: 0.18,
    anisotropy: 0.8,
    clearcoat: 0.4,
  });

  const pageSideMaterial = new THREE.MeshStandardMaterial({
    map: pageEdgeTexture,
    roughness: 0.88,
    metalness: 0.0,
  });

  const innerPageMaterial = new THREE.MeshStandardMaterial({
    map: innerPageTexture,
    roughness: 0.85,
    metalness: 0.0,
  });

  const endpaperMaterial = new THREE.MeshStandardMaterial({
    map: endpaperTexture,
    roughness: 0.78,
    metalness: 0.02,
  });

  const ribbonMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(book.palette.ribbonHex),
    roughness: 0.52,
    metalness: 0.05,
  });

  materials.push(
    coverMaterial,
    boardBaseMaterial,
    spineMaterial,
    accentMaterial,
    pageSideMaterial,
    innerPageMaterial,
    endpaperMaterial,
    ribbonMaterial,
  );

  // 1. Back cover board
  const backGeo = new THREE.BoxGeometry(width, height, boardDepth);
  geometries.push(backGeo);
  const backCover = new THREE.Mesh(backGeo, [
    boardBaseMaterial,
    boardBaseMaterial,
    boardBaseMaterial,
    boardBaseMaterial,
    endpaperMaterial,
    boardBaseMaterial,
  ]);
  backCover.position.set(0, height / 2, -thickness / 2 + boardDepth / 2);
  backCover.castShadow = true;
  backCover.receiveShadow = true;
  root.add(backCover);

  // 2. Page block (with printed inner title page on front face)
  const pageW = width - 0.06;
  const pageH = height - 0.07;
  const pageD = thickness - boardDepth * 2 - 0.01;
  const pageGeo = new THREE.BoxGeometry(pageW, pageH, pageD);
  geometries.push(pageGeo);
  const pageBlock = new THREE.Mesh(pageGeo, [
    pageSideMaterial,
    pageSideMaterial,
    accentMaterial, // gilded top edge
    pageSideMaterial,
    innerPageMaterial, // front readable page when opened
    pageSideMaterial,
  ]);
  pageBlock.position.set(0.01, height / 2, 0);
  pageBlock.castShadow = true;
  pageBlock.receiveShadow = true;
  root.add(pageBlock);

  // 3. Curved Spine Group + 4 raised gold-foil ribs
  const spineGroup = new THREE.Group();
  spineGroup.position.set(-width / 2, height / 2, 0);
  const spineGeo = new THREE.CylinderGeometry(
    thickness / 2 + 0.008,
    thickness / 2 + 0.008,
    height,
    24,
    1,
    false,
    Math.PI * 0.5,
    Math.PI,
  );
  geometries.push(spineGeo);
  const spineMesh = new THREE.Mesh(spineGeo, spineMaterial);
  spineMesh.rotation.y = Math.PI * 0.5;
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;
  spineGroup.add(spineMesh);

  const ribGeo = new THREE.TorusGeometry(thickness / 2 + 0.012, 0.012, 8, 24, Math.PI);
  geometries.push(ribGeo);
  for (const ry of [-0.88, -0.38, 0.38, 0.88]) {
    const rib = new THREE.Mesh(ribGeo, accentMaterial);
    rib.position.y = ry;
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = Math.PI / 2;
    spineGroup.add(rib);
  }
  root.add(spineGroup);

  // 4. Hinged Front Cover Pivot (rotates open on Y around left spine edge)
  const frontPivot = new THREE.Group();
  frontPivot.position.set(-width / 2, height / 2, thickness / 2 - boardDepth / 2);

  const frontGeo = new THREE.BoxGeometry(width, height, boardDepth);
  geometries.push(frontGeo);
  const frontBoard = new THREE.Mesh(frontGeo, [
    boardBaseMaterial,
    boardBaseMaterial,
    boardBaseMaterial,
    boardBaseMaterial,
    coverMaterial, // front cover artwork
    endpaperMaterial, // inside endpaper
  ]);
  frontBoard.position.set(width / 2, 0, 0);
  frontBoard.castShadow = true;
  frontBoard.receiveShadow = true;
  frontPivot.add(frontBoard);

  // 5. Raised Metallic Medallion Emblem on front cover
  const emblemGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.014, 32);
  geometries.push(emblemGeo);
  const emblemMesh = new THREE.Mesh(emblemGeo, accentMaterial);
  emblemMesh.rotation.x = Math.PI / 2;
  emblemMesh.position.set(width / 2, -0.08, boardDepth / 2 + 0.008);
  emblemMesh.castShadow = true;
  frontPivot.add(emblemMesh);

  // 6. Brass Corner Protectors (4 corners on front cover)
  const cornerGeo = new THREE.BoxGeometry(0.14, 0.14, boardDepth + 0.008);
  geometries.push(cornerGeo);
  for (const [cx, cy] of [
    [width - 0.07, height / 2 - 0.07],
    [width - 0.07, -height / 2 + 0.07],
  ]) {
    const corner = new THREE.Mesh(cornerGeo, accentMaterial);
    corner.position.set(cx, cy, 0.002);
    frontPivot.add(corner);
  }

  root.add(frontPivot);

  // 7. Silk Ribbon Bookmark hanging out the bottom
  const ribbonShape = new THREE.Shape();
  ribbonShape.moveTo(-0.035, 0);
  ribbonShape.lineTo(0.035, 0);
  ribbonShape.lineTo(0.035, -0.34);
  ribbonShape.lineTo(0, -0.28);
  ribbonShape.lineTo(-0.035, -0.34);
  ribbonShape.closePath();
  const ribbonGeo = new THREE.ExtrudeGeometry(ribbonShape, {
    depth: 0.008,
    bevelEnabled: false,
  });
  geometries.push(ribbonGeo);
  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMaterial);
  ribbonMesh.position.set(0.24, 0.08, 0.02);
  ribbonMesh.rotation.x = 0.08;
  ribbonMesh.castShadow = true;
  root.add(ribbonMesh);

  if (clickableTag) {
    root.traverse((obj) => {
      obj.userData.bookId = clickableTag;
      obj.layers.enable(1);
    });
  }

  return {
    root,
    frontPivot,
    backCover,
    spineGroup,
    pageBlock,
    emblemMesh,
    ribbonMesh,
    coverMaterial,
    spineMaterial,
    accentMaterial,
    coverTexture,
    spineTexture,
    innerPageTexture,
    endpaperTexture,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
