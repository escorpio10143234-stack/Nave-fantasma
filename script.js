// ==========================================
// 1. CONFIGURACIÓN BASE DE THREE.JS
// ==========================================
const canvas = document.getElementById('game-canvas');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.05, 4500);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

let gameState = 'INTRO';

// ==========================================
// 2. ESCENA FASE 1
// ==========================================
const introGroup = new THREE.Group();
scene.add(introGroup);

const INITIAL_Z = 24;
const TARGET_Z = 6.2;
camera.position.set(0, 1.5, INITIAL_Z);
camera.lookAt(0, 0, 0);

const spaceSun = new THREE.DirectionalLight(0xffffff, 2.5);
spaceSun.position.set(18, 10, 16);
introGroup.add(spaceSun);
introGroup.add(new THREE.AmbientLight(0x182848, 0.7));

function createEarthTextures() {
    const mapCanvas = document.createElement('canvas');
    mapCanvas.width = 1024;
    mapCanvas.height = 512;
    const ctx = mapCanvas.getContext('2d');

    const oceanGrad = ctx.createLinearGradient(0, 0, 0, 512);
    oceanGrad.addColorStop(0, '#0a2e5c');
    oceanGrad.addColorStop(0.5, '#0d478a');
    oceanGrad.addColorStop(1, '#0a2e5c');
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 65; i++) {
        const cx = Math.random() * 1024;
        const cy = 60 + Math.random() * 392;
        const radius = 25 + Math.random() * 75;
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 2; a += 0.3) {
            const r = radius * (0.65 + Math.random() * 0.65);
            const x = cx + Math.cos(a) * r * 1.4;
            const y = cy + Math.sin(a) * r;
            if (a === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = i % 3 === 0 ? '#3a6b35' : (i % 2 === 0 ? '#4d7c3e' : '#8c7a53');
        ctx.fill();
    }

    ctx.fillStyle = '#eef6fc';
    ctx.fillRect(0, 0, 1024, 28);
    ctx.fillRect(0, 484, 1024, 28);

    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 1024;
    cloudCanvas.height = 512;
    const cCtx = cloudCanvas.getContext('2d');
    for (let i = 0; i < 180; i++) {
        const x = Math.random() * 1024;
        const y = Math.random() * 512;
        const w = 40 + Math.random() * 120;
        const h = 10 + Math.random() * 25;
        cCtx.fillStyle = `rgba(255, 255, 255, ${0.15 + Math.random() * 0.35})`;
        cCtx.beginPath();
        cCtx.ellipse(x, y, w, h, (Math.random() - 0.5) * 0.3, 0, Math.PI * 2);
        cCtx.fill();
    }

    return {
        earthMap: new THREE.CanvasTexture(mapCanvas),
        cloudMap: new THREE.CanvasTexture(cloudCanvas)
    };
}

const { earthMap, cloudMap } = createEarthTextures();

const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.5, 64, 64),
    new THREE.MeshStandardMaterial({ map: earthMap, roughness: 0.65, metalness: 0.1 })
);
introGroup.add(earthMesh);

const cloudsMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.62, 64, 64),
    new THREE.MeshStandardMaterial({ map: cloudMap, transparent: true, opacity: 0.85, depthWrite: false })
);
introGroup.add(cloudsMesh);

const atmoMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5.95, 64, 64),
    new THREE.MeshBasicMaterial({
        color: 0x3898ff,
        transparent: true,
        opacity: 0.22,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending
    })
);
introGroup.add(atmoMesh);

// ==========================================
// 3. ESCENA FASE 2
// ==========================================
const earthGameGroup = new THREE.Group();
earthGameGroup.visible = false;
scene.add(earthGameGroup);

const daySunLight = new THREE.DirectionalLight(0xfff2d6, 3.0);
daySunLight.position.set(500, 800, -350);
daySunLight.castShadow = true;
daySunLight.shadow.mapSize.set(1024, 1024);
daySunLight.shadow.camera.near = 100;
daySunLight.shadow.camera.far = 2500;
daySunLight.shadow.camera.left = -1200;
daySunLight.shadow.camera.right = 1200;
daySunLight.shadow.camera.top = 1200;
daySunLight.shadow.camera.bottom = -1200;
daySunLight.shadow.bias = -0.0005;
earthGameGroup.add(daySunLight);

const skyHemiLight = new THREE.HemisphereLight(0x8ecae6, 0x2a3b2e, 1.4);
earthGameGroup.add(skyHemiLight);

const fillLight = new THREE.DirectionalLight(0x4a7fb5, 0.5);
fillLight.position.set(-400, 300, 400);
earthGameGroup.add(fillLight);

function makeNoise2D(seed = 1) {
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    let s = seed;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 255; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];

    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + (b - a) * t;
    const grad = (h, x, y) => {
        const g = h & 7;
        const u = g < 4 ? x : y;
        const v = g < 4 ? y : x;
        return ((g & 1) ? -u : u) + ((g & 2) ? -2 * v : 2 * v);
    };

    return function noise(x, y) {
        const X = Math.floor(x) & 255;
        const Y = Math.floor(y) & 255;
        x -= Math.floor(x);
        y -= Math.floor(y);
        const u = fade(x);
        const v = fade(y);
        const A = perm[X] + Y;
        const B = perm[X + 1] + Y;
        return lerp(
            lerp(grad(perm[A], x, y), grad(perm[B], x - 1, y), u),
            lerp(grad(perm[A + 1], x, y - 1), grad(perm[B + 1], x - 1, y - 1), u),
            v
        ) * 0.5;
    };
}

function fbm(noise, x, y, octaves = 4) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < octaves; i++) {
        sum += noise(x * freq, y * freq) * amp;
        norm += amp;
        amp *= 0.5;
        freq *= 2.0;
    }
    return sum / norm;
}

function createDetailedTerrainTexture() {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const noise = makeNoise2D(1337);

    const sand   = [196, 176, 132];
    const grass1 = [ 78, 110,  56];
    const grass2 = [ 56,  86,  42];
    const rock1  = [110, 102,  92];
    const rock2  = [ 78,  72,  66];
    const snow   = [235, 240, 246];
    const dirt   = [120,  96,  70];

    const mix = (a, b, t) => [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    ];
    const smoothstep = (e0, e1, x) => {
        const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
        return t * t * (3 - 2 * t);
    };

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n1 = fbm(noise, x * 0.004, y * 0.004, 5);
            const n2 = fbm(noise, x * 0.02,  y * 0.02,  3);
            const n3 = fbm(noise, x * 0.08,  y * 0.08,  2);
            const elev = n1 * 0.6 + n2 * 0.3 + n3 * 0.1;
            const e = (elev + 0.5);

            let col;
            if (e < 0.28) {
                col = mix(sand, dirt, smoothstep(0.18, 0.28, e));
            } else if (e < 0.55) {
                const t = smoothstep(0.28, 0.55, e);
                col = mix(mix(grass1, grass2, n3 * 0.5 + 0.5), rock1, t * 0.25);
            } else if (e < 0.78) {
                const t = smoothstep(0.55, 0.78, e);
                col = mix(rock1, rock2, t);
            } else {
                const t = smoothstep(0.78, 0.95, e);
                col = mix(rock2, snow, t);
            }

            const micro = 1 + (n3 - 0.5) * 0.18;
            const idx = (y * size + x) * 4;
            data[idx]     = Math.min(255, col[0] * micro);
            data[idx + 1] = Math.min(255, col[1] * micro);
            data[idx + 2] = Math.min(255, col[2] * micro);
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.encoding = THREE.sRGBEncoding;
    return tex;
}

function createTerrainRoughnessTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const noise = makeNoise2D(42);

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const n = fbm(noise, x * 0.02, y * 0.02, 4);
            const rough = 0.55 + n * 0.45;
            const idx = (y * size + x) * 4;
            const v = Math.min(255, Math.max(0, rough * 255));
            data[idx] = data[idx + 1] = data[idx + 2] = v;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    return tex;
}

function createTerrainNormalTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const noise = makeNoise2D(7);

    const height = (x, y) => fbm(noise, x * 0.03, y * 0.03, 4);
    const strength = 2.5;

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const hL = height(x - 1, y);
            const hR = height(x + 1, y);
            const hD = height(x, y - 1);
            const hU = height(x, y + 1);
            const dx = (hR - hL) * strength;
            const dy = (hU - hD) * strength;
            const nx = -dx, ny = -dy, nz = 1;
            const len = Math.hypot(nx, ny, nz) || 1;
            const idx = (y * size + x) * 4;
            data[idx]     = ((nx / len) * 0.5 + 0.5) * 255;
            data[idx + 1] = ((ny / len) * 0.5 + 0.5) * 255;
            data[idx + 2] = ((nz / len) * 0.5 + 0.5) * 255;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    return tex;
}

const terrainSize = 8000;
const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 300, 300);
terrainGeo.rotateX(-Math.PI / 2);

const posAttr = terrainGeo.attributes.position;
const colors = new Float32Array(posAttr.count * 3);
const cCoast = new THREE.Color(0xa89466);
const cGrass = new THREE.Color(0x4a703e);
const cRock  = new THREE.Color(0x6e665c);
const cSnow  = new THREE.Color(0xf0f6fa);

const WATER_LEVEL = -245;

function getTerrainHeightAt(x, z) {
    const macro = Math.sin(x * 0.0018) * Math.cos(z * 0.0018) * 155;
    const detail = Math.sin(x * 0.007 + z * 0.005) * 48 + Math.cos(x * 0.015 - z * 0.012) * 16;
    const ridge = Math.sin(x * 0.035 + z * 0.021) * 9 + Math.cos(x * 0.058 - z * 0.047) * 4;
    return macro + detail + ridge - 280;
}

for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const macro = Math.sin(x * 0.0018) * Math.cos(z * 0.0018) * 155;
    const detail = Math.sin(x * 0.007 + z * 0.005) * 48 + Math.cos(x * 0.015 - z * 0.012) * 16;
    const ridge = Math.sin(x * 0.035 + z * 0.021) * 9 + Math.cos(x * 0.058 - z * 0.047) * 4;
    const y = macro + detail + ridge;
    posAttr.setY(i, y);

    const col = new THREE.Color();
    if (y < -28) col.copy(cCoast).lerp(cGrass, THREE.MathUtils.smoothstep(y, -80, -28));
    else if (y < 42) col.copy(cGrass);
    else if (y < 115) col.copy(cGrass).lerp(cRock, THREE.MathUtils.smoothstep(y, 42, 115));
    else col.copy(cRock).lerp(cSnow, THREE.MathUtils.smoothstep(y, 115, 160));

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
}
terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
terrainGeo.computeVertexNormals();

const terrainTexture  = createDetailedTerrainTexture();
const terrainRoughness = createTerrainRoughnessTexture();
const terrainNormal   = createTerrainNormalTexture();

const terrainMesh = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
        map: terrainTexture,
        roughnessMap: terrainRoughness,
        normalMap: terrainNormal,
        normalScale: new THREE.Vector2(1.4, 1.4),
        vertexColors: true,
        roughness: 1.0,
        metalness: 0.05,
    })
);
terrainMesh.position.y = -280;
terrainMesh.receiveShadow = true;
earthGameGroup.add(terrainMesh);

function createWaterNormalTexture() {
    const size = 512;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const noise = makeNoise2D(99);

    const height = (x, y) =>
        Math.sin(x * 0.08 + y * 0.05) * 0.5 +
        fbm(noise, x * 0.04, y * 0.04, 3) * 0.6;

    const strength = 3.0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const hL = height(x - 1, y);
            const hR = height(x + 1, y);
            const hD = height(x, y - 1);
            const hU = height(x, y + 1);
            const dx = (hR - hL) * strength;
            const dy = (hU - hD) * strength;
            const nx = -dx, ny = -dy, nz = 1;
            const len = Math.hypot(nx, ny, nz) || 1;
            const idx = (y * size + x) * 4;
            data[idx]     = ((nx / len) * 0.5 + 0.5) * 255;
            data[idx + 1] = ((ny / len) * 0.5 + 0.5) * 255;
            data[idx + 2] = ((nz / len) * 0.5 + 0.5) * 255;
            data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(60, 60);
    return tex;
}

const waterNormal1 = createWaterNormalTexture();

const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0a3a5e,
    normalMap: waterNormal1,
    normalScale: new THREE.Vector2(0.9, 0.9),
    emissive: 0x02121f,
    emissiveIntensity: 0.4,
    roughness: 0.12,
    metalness: 0.9,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 1.2,
});

const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(terrainSize, terrainSize, 128, 128).rotateX(-Math.PI / 2),
    waterMat
);
waterMesh.position.y = WATER_LEVEL;
waterMesh.receiveShadow = true;
earthGameGroup.add(waterMesh);

// ==========================================
// 4. F-22
// ==========================================
function createF22CamoTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#8b929a';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#555c65';
    for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.ellipse(Math.random() * 512, Math.random() * 512,
            35 + Math.random() * 65, 20 + Math.random() * 45,
            Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }
    return new THREE.CanvasTexture(c);
}

function createRedBlackCamoTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#18181b';
    for (let i = 0; i < 24; i++) {
        ctx.beginPath();
        ctx.ellipse(Math.random() * 512, Math.random() * 512,
            35 + Math.random() * 65, 20 + Math.random() * 45,
            Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
    }
    return new THREE.CanvasTexture(c);
}

const playerCamoTex = createF22CamoTexture();
const redBlackCamoTex = createRedBlackCamoTexture();

const f22Mat = new THREE.MeshStandardMaterial({ map: playerCamoTex, metalness: 0.65, roughness: 0.35 });
const f22DarkMat = new THREE.MeshStandardMaterial({ color: 0x262a30, metalness: 0.8, roughness: 0.4 });
const enemyJetMat = new THREE.MeshStandardMaterial({ map: redBlackCamoTex, metalness: 0.65, roughness: 0.35 });
const enemyJetDarkMat = new THREE.MeshStandardMaterial({ color: 0x111113, metalness: 0.8, roughness: 0.4 });

function buildF22Airframe(bodyMat, darkMat, includeFlame = false) {
    const ship = new THREE.Group();

    const nGeo = new THREE.ConeGeometry(0.85, 4.6, 4);
    nGeo.rotateX(-Math.PI / 2);
    nGeo.rotateZ(Math.PI / 4);
    nGeo.scale(1.25, 0.48, 1);
    const nMesh = new THREE.Mesh(nGeo, bodyMat);
    nMesh.position.set(0, 0, -2.8);
    ship.add(nMesh);

    const fMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.68, 4.8), bodyMat);
    fMesh.position.set(0, -0.02, 0.8);
    ship.add(fMesh);

    const iGeo = new THREE.BoxGeometry(0.55, 0.65, 2.6);
    const lIntake = new THREE.Mesh(iGeo, darkMat);
    lIntake.position.set(-1.15, -0.08, -0.3);
    lIntake.rotation.y = 0.12;
    ship.add(lIntake);

    const rIntake = new THREE.Mesh(iGeo, darkMat);
    rIntake.position.set(1.15, -0.08, -0.3);
    rIntake.rotation.y = -0.12;
    ship.add(rIntake);

    const wShape = new THREE.Shape();
    wShape.moveTo(0, 0);
    wShape.lineTo(3.9, 1.35);
    wShape.lineTo(3.9, 2.35);
    wShape.lineTo(0, 2.85);
    wShape.closePath();

    const wExtrude = new THREE.ExtrudeGeometry(wShape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02 });
    wExtrude.rotateX(Math.PI / 2);

    const rWing = new THREE.Mesh(wExtrude, bodyMat);
    rWing.position.set(0.95, 0.02, -0.4);
    ship.add(rWing);

    const lWing = rWing.clone();
    lWing.scale.x = -1;
    lWing.position.set(-0.95, 0.02, -0.4);
    ship.add(lWing);

    const tShape = new THREE.Shape();
    tShape.moveTo(0, 0);
    tShape.lineTo(1.75, 0.65);
    tShape.lineTo(1.75, 1.25);
    tShape.lineTo(0, 1.45);
    tShape.closePath();

    const tGeo = new THREE.ExtrudeGeometry(tShape, { depth: 0.08, bevelEnabled: false });
    tGeo.rotateX(Math.PI / 2);

    const rStab = new THREE.Mesh(tGeo, bodyMat);
    rStab.position.set(0.85, -0.02, 2.5);
    ship.add(rStab);

    const lStab = rStab.clone();
    lStab.scale.x = -1;
    lStab.position.set(-0.85, -0.02, 2.5);
    ship.add(lStab);

    const vGeo = new THREE.BoxGeometry(0.1, 1.75, 1.55);
    const lVFin = new THREE.Mesh(vGeo, bodyMat);
    lVFin.position.set(-0.95, 0.78, 2.55);
    lVFin.rotation.z = 0.42;
    lVFin.rotation.x = -0.22;
    ship.add(lVFin);

    const rVFin = new THREE.Mesh(vGeo, bodyMat);
    rVFin.position.set(0.95, 0.78, 2.55);
    rVFin.rotation.z = -0.42;
    rVFin.rotation.x = -0.22;
    ship.add(rVFin);

    const nozGeo = new THREE.BoxGeometry(0.72, 0.42, 0.7);
    const lNoz = new THREE.Mesh(nozGeo, darkMat);
    lNoz.position.set(-0.48, -0.02, 3.35);
    ship.add(lNoz);

    const rNoz = new THREE.Mesh(nozGeo, darkMat);
    rNoz.position.set(0.48, -0.02, 3.35);
    ship.add(rNoz);

    let flames = null;
    if (includeFlame) {
        const abMat = new THREE.MeshBasicMaterial({ color: 0xff8800 });
        const flGeo = new THREE.ConeGeometry(0.28, 2.3, 12);
        flGeo.rotateX(Math.PI / 2);

        const lFl = new THREE.Mesh(flGeo, abMat);
        lFl.position.set(-0.48, -0.02, 4.6);
        ship.add(lFl);

        const rFl = new THREE.Mesh(flGeo, abMat);
        rFl.position.set(0.48, -0.02, 4.6);
        ship.add(rFl);
        flames = { leftFlame: lFl, rightFlame: rFl };
    }

    ship.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    return { group: ship, flames };
}

const playerShip = new THREE.Group();
playerShip.rotation.order = 'YXZ';
earthGameGroup.add(playerShip);

const playerAirframe = buildF22Airframe(f22Mat, f22DarkMat, true);
playerShip.add(playerAirframe.group);
const leftFlame = playerAirframe.flames.leftFlame;
const rightFlame = playerAirframe.flames.rightFlame;

// ==========================================
// 4B. CABINA DETALLADA (VISIÓN LIMPIA)
// ==========================================
const cockpitInterior = new THREE.Group();
cockpitInterior.position.set(0, 0.48, -0.92);
playerShip.add(cockpitInterior);

const metalFrameMat = new THREE.MeshStandardMaterial({ color: 0x464e59, metalness: 0.75, roughness: 0.35 });
const darkPanelMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.65, roughness: 0.45 });

// --- Textura procedural del marco de cabina con remaches y paneles ---
function createCabinFrameTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#3a4048';
    ctx.fillRect(0, 0, 512, 512);

    // Paneles
    ctx.strokeStyle = '#22262c';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
        ctx.strokeRect(20 + i * 120, 30, 100, 200);
        ctx.strokeRect(20 + i * 120, 260, 100, 220);
    }

    // Remaches
    ctx.fillStyle = '#1a1d22';
    for (let x = 30; x < 512; x += 45) {
        for (let y = 20; y < 512; y += 45) {
            ctx.beginPath();
            ctx.arc(x, y, 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    // Líneas de unión
    ctx.strokeStyle = '#5a626c';
    ctx.lineWidth = 1;
    for (let y = 0; y < 512; y += 80) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
    }

    // Desgaste sutil
    for (let i = 0; i < 100; i++) {
        ctx.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.1})`;
        ctx.beginPath();
        ctx.arc(Math.random() * 512, Math.random() * 512, Math.random() * 8, 0, Math.PI * 2);
        ctx.fill();
    }

    return new THREE.CanvasTexture(c);
}

const cabinFrameTex = createCabinFrameTexture();
const cabinFrameMat = new THREE.MeshStandardMaterial({ map: cabinFrameTex, metalness: 0.7, roughness: 0.4 });

// --- Marco superior (arco) con textura de remaches ---
const topArch = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.035, 10, 32, Math.PI * 0.85),
    cabinFrameMat
);
topArch.rotation.z = Math.PI * 0.075;
topArch.position.set(0, -0.02, -0.18);
cockpitInterior.add(topArch);

// --- Marco frontal (lateral) para dar sensación de cabina ---
const frontFrameMat = cabinFrameMat;
const leftFrontFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.05), frontFrameMat);
leftFrontFrame.position.set(-0.62, -0.05, -0.55);
leftFrontFrame.rotation.z = 0.15;
cockpitInterior.add(leftFrontFrame);

const rightFrontFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.05), frontFrameMat);
rightFrontFrame.position.set(0.62, -0.05, -0.55);
rightFrontFrame.rotation.z = -0.15;
cockpitInterior.add(rightFrontFrame);

// --- Cables colgando del techo (4 cables curvos) ---
function createCable(start, end, sag) {
    const mid = start.clone().add(end).multiplyScalar(0.5);
    mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([start, mid, end]);
    const geo = new THREE.TubeGeometry(curve, 20, 0.012, 6, false);
    const mat = new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.5, roughness: 0.7 });
    return new THREE.Mesh(geo, mat);
}

const cable1 = createCable(new THREE.Vector3(-0.5, 0.35, -0.3), new THREE.Vector3(-0.3, 0.1, -0.6), 0.15);
const cable2 = createCable(new THREE.Vector3(0.5, 0.35, -0.3), new THREE.Vector3(0.3, 0.1, -0.6), 0.15);
const cable3 = createCable(new THREE.Vector3(-0.35, 0.35, -0.5), new THREE.Vector3(-0.15, 0.15, -0.75), 0.12);
const cable4 = createCable(new THREE.Vector3(0.35, 0.35, -0.5), new THREE.Vector3(0.15, 0.15, -0.75), 0.12);
cockpitInterior.add(cable1, cable2, cable3, cable4);

// --- HUD glass (cristal sutil) ---
const hudGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.25, 0.16),
    new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.05, side: THREE.DoubleSide })
);
hudGlass.position.set(0, 0.04, -0.44);
cockpitInterior.add(hudGlass);

const hudStrutGeo = new THREE.BoxGeometry(0.013, 0.15, 0.03);
const hudStrutL = new THREE.Mesh(hudStrutGeo, metalFrameMat);
hudStrutL.position.set(-0.13, 0.03, -0.43);
hudStrutL.rotation.z = -0.14;
cockpitInterior.add(hudStrutL);

const hudStrutR = hudStrutL.clone();
hudStrutR.position.x = 0.13;
hudStrutR.rotation.z = 0.14;
cockpitInterior.add(hudStrutR);

// --- Panel principal con textura y botones ---
const mainDash = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.16), darkPanelMat);
mainDash.position.set(0, -0.17, -0.45);
mainDash.rotation.x = -0.20;
cockpitInterior.add(mainDash);

// Botones iluminados en el panel
const btnGeo = new THREE.BoxGeometry(0.025, 0.012, 0.02);
const btnRedMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
const btnGreenMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
const btnAmberMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });

for (let i = 0; i < 6; i++) {
    const btn = new THREE.Mesh(btnGeo, i % 3 === 0 ? btnRedMat : (i % 3 === 1 ? btnGreenMat : btnAmberMat));
    btn.position.set(-0.22 + i * 0.088, -0.07, -0.37);
    btn.rotation.x = -0.20;
    cockpitInterior.add(btn);
}

// Palancas en el panel
const leverBaseGeo = new THREE.CylinderGeometry(0.008, 0.012, 0.05, 8);
const leverBaseL = new THREE.Mesh(leverBaseGeo, metalFrameMat);
leverBaseL.position.set(-0.25, -0.08, -0.40);
leverBaseL.rotation.x = -0.20;
cockpitInterior.add(leverBaseL);

const leverBaseR = new THREE.Mesh(leverBaseGeo, metalFrameMat);
leverBaseR.position.set(0.25, -0.08, -0.40);
leverBaseR.rotation.x = -0.20;
cockpitInterior.add(leverBaseR);

// --- MFD izquierdo / UFC / MFD derecho (ya existentes) ---
function createLeftMFDTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#071424';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#1b4f72';
    ctx.lineWidth = 2;
    for (let i = 30; i < 240; i += 40) ctx.strokeRect(i, i, 256 - i * 1.5, 256 - i * 1.5);
    ctx.strokeStyle = '#2ecc71';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(40, 210);
    ctx.lineTo(110, 130);
    ctx.lineTo(190, 150);
    ctx.lineTo(220, 60);
    ctx.stroke();
    ctx.fillStyle = '#00ff88';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('NAV / TACT', 16, 26);
    return new THREE.CanvasTexture(c);
}

function createUFCTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 220;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1f242b';
    ctx.fillRect(0, 0, 256, 220);
    ctx.fillStyle = '#090c10';
    ctx.fillRect(24, 14, 208, 36);
    ctx.fillStyle = '#52d681';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('F-22 // LMB MSL', 32, 38);
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
            ctx.fillStyle = '#363d47';
            ctx.fillRect(36 + col * 64, 62 + row * 36, 52, 26);
            ctx.strokeStyle = '#788596';
            ctx.strokeRect(36 + col * 64, 62 + row * 36, 52, 26);
        }
    }
    return new THREE.CanvasTexture(c);
}

// --- Indicador de fuerza G dinámico ---
const gForceCanvas = document.createElement('canvas');
gForceCanvas.width = 128;
gForceCanvas.height = 128;
const gForceCtx = gForceCanvas.getContext('2d');
const gForceTexture = new THREE.CanvasTexture(gForceCanvas);

function updateGForceTexture(gValue) {
    const ctx = gForceCtx;
    ctx.fillStyle = '#0a1a0a';
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#1b4f72';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, 112, 112);

    // Barra vertical
    const barHeight = 60;
    const barY = 108;
    const barX = 20;
    const barWidth = 12;
    ctx.fillStyle = '#0f2a1a';
    ctx.fillRect(barX, barY - barHeight, barWidth, barHeight);

    const fillAmount = Math.min(1, Math.max(0, (gValue + 2) / 8)); // rango -2 a 6 G
    const fillHeight = fillAmount * barHeight;
    ctx.fillStyle = gValue > 4 ? '#ff3b3b' : (gValue > 2 ? '#ffaa00' : '#00ff88');
    ctx.fillRect(barX, barY - fillHeight, barWidth, fillHeight);

    // Texto
    ctx.fillStyle = '#00ff88';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('G', 44, 26);
    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(gValue.toFixed(1), 44, 60);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText('FUERZA', 44, 80);
    ctx.fillText('G', 44, 96);

    gForceTexture.needsUpdate = true;
}

// Panel de fuerza G (esquina inferior derecha, fuera del centro de visión)
const gForcePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.09, 0.09),
    new THREE.MeshBasicMaterial({ map: gForceTexture, side: THREE.DoubleSide })
);
gForcePanel.position.set(0.30, -0.18, -0.42);
gForcePanel.rotation.y = -0.25;
gForcePanel.rotation.x = -0.15;
cockpitInterior.add(gForcePanel);

// --- Asiento visible en la parte inferior ---
const seatBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x2a1e16, roughness: 0.85, metalness: 0.1 })
);
seatBack.position.set(0, -0.32, -0.10);
seatBack.rotation.x = -0.15;
cockpitInterior.add(seatBack);

const seatCushion = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.06, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x2a1e16, roughness: 0.85, metalness: 0.1 })
);
seatCushion.position.set(0, -0.42, -0.02);
cockpitInterior.add(seatCushion);

// --- MFD izquierdo / UFC / MFD derecho ---
const leftMFD = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.135),
    new THREE.MeshBasicMaterial({ map: createLeftMFDTexture() })
);
leftMFD.position.set(-0.185, -0.125, -0.368);
leftMFD.rotation.y = 0.14;
leftMFD.rotation.x = -0.20;
cockpitInterior.add(leftMFD);

const ufcMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.135),
    new THREE.MeshBasicMaterial({ map: createUFCTexture() })
);
ufcMesh.position.set(0, -0.125, -0.372);
ufcMesh.rotation.x = -0.20;
cockpitInterior.add(ufcMesh);

const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas.getContext('2d');
const cockpitRadarTexture = new THREE.CanvasTexture(radarCanvas);

const tpRadarCanvas = document.getElementById('tp-radar-canvas');
const tpRadarCtx = tpRadarCanvas ? tpRadarCanvas.getContext('2d') : null;

const rightRadarMFD = new THREE.Mesh(
    new THREE.PlaneGeometry(0.145, 0.135),
    new THREE.MeshBasicMaterial({ map: cockpitRadarTexture })
);
rightRadarMFD.position.set(0.185, -0.125, -0.368);
rightRadarMFD.rotation.y = -0.14;
rightRadarMFD.rotation.x = -0.20;
cockpitInterior.add(rightRadarMFD);

const sideConsoleGeo = new THREE.BoxGeometry(0.18, 0.08, 0.48);
const leftSide = new THREE.Mesh(sideConsoleGeo, darkPanelMat);
leftSide.position.set(-0.37, -0.21, -0.20);
leftSide.rotation.z = -0.15;
cockpitInterior.add(leftSide);

const rightSide = new THREE.Mesh(sideConsoleGeo, darkPanelMat);
rightSide.position.set(0.37, -0.21, -0.20);
rightSide.rotation.z = 0.15;
cockpitInterior.add(rightSide);

const stickBase = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.10, 10), darkPanelMat);
stickBase.position.set(0.14, -0.22, -0.28);
cockpitInterior.add(stickBase);

const stickGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.058, 0.042), darkPanelMat);
stickGrip.position.set(0.14, -0.16, -0.28);
cockpitInterior.add(stickGrip);

const fireButton = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
fireButton.position.set(0.125, -0.14, -0.28);
cockpitInterior.add(fireButton);

cockpitInterior.visible = false;

// ==========================================
// 5. PORTAAVIONES
// ==========================================
const carriers = [];
const alliedCarriers = [];
const enemies = [];
const allies = [];
const enemyBullets = [];
const carrierMissilesEnemy = [];

const carrierHullMat = new THREE.MeshStandardMaterial({ color: 0x525c68, metalness: 0.72, roughness: 0.38 });
const carrierDeckMat = new THREE.MeshStandardMaterial({ color: 0x2f353f, metalness: 0.45, roughness: 0.72 });
const allyHullMat = new THREE.MeshStandardMaterial({ color: 0x456282, metalness: 0.72, roughness: 0.35 });
const allyDeckMat = new THREE.MeshStandardMaterial({ color: 0x28323e, metalness: 0.48, roughness: 0.72 });
const gunMetalMat = new THREE.MeshStandardMaterial({ color: 0x949ea8, metalness: 0.82, roughness: 0.28 });
const gunRibMat = new THREE.MeshStandardMaterial({ color: 0x23272d, metalness: 0.85, roughness: 0.35 });
const capMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.6, roughness: 0.55 });

const CARRIER_SCALE = 1.4;

function createTripleCannonTurret(scale = 1) {
    const turretBase = new THREE.Group();

    const pedestal = new THREE.Mesh(
        new THREE.BoxGeometry(3.2 * scale, 1.7 * scale, 3.2 * scale),
        gunMetalMat
    );
    pedestal.position.y = 0.85 * scale;
    turretBase.add(pedestal);

    const cradlePivot = new THREE.Group();
    cradlePivot.position.set(0, 1.85 * scale, 0);
    turretBase.add(cradlePivot);

    const housing = new THREE.Mesh(
        new THREE.BoxGeometry(2.8 * scale, 1.45 * scale, 2.5 * scale),
        gunMetalMat
    );
    cradlePivot.add(housing);

    const barrelTips = [];
    [-0.78 * scale, 0, 0.78 * scale].forEach(xOff => {
        const barrel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.17 * scale, 0.24 * scale, 6.8 * scale, 10).rotateX(Math.PI / 2),
            gunMetalMat
        );
        barrel.position.set(xOff, 0.12 * scale, -3.9 * scale);
        cradlePivot.add(barrel);

        const collar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28 * scale, 0.28 * scale, 0.45 * scale, 10).rotateX(Math.PI / 2),
            gunRibMat
        );
        collar.position.set(xOff, 0.12 * scale, -1.2 * scale);
        cradlePivot.add(collar);

        const tip = new THREE.Object3D();
        tip.position.set(xOff, 0.12 * scale, -7.3 * scale);
        cradlePivot.add(tip);
        barrelTips.push(tip);
    });

    turretBase.userData = { cradlePivot, scale, barrelTips };
    return turretBase;
}

function createFrontMissileLauncher(scale = 1) {
    const launcher = new THREE.Group();

    const baseRing = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7 * scale, 2.0 * scale, 1.1 * scale, 16),
        gunMetalMat
    );
    baseRing.position.y = 0.55 * scale;
    launcher.add(baseRing);

    const pivot = new THREE.Group();
    pivot.position.set(0, 1.35 * scale, 0);
    launcher.add(pivot);

    const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45 * scale, 1.65 * scale, 1.8 * scale, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2),
        gunMetalMat
    );
    shield.position.y = 0.2 * scale;
    pivot.add(shield);

    const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32 * scale, 0.42 * scale, 7.2 * scale, 14).rotateX(Math.PI / 2),
        gunMetalMat
    );
    tube.position.set(0, 0.25 * scale, -3.5 * scale);
    pivot.add(tube);

    const hoodCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38 * scale, 0.36 * scale, 1.0 * scale, 14).rotateX(Math.PI / 2),
        capMat
    );
    hoodCap.position.set(0, 0.25 * scale, -6.85 * scale);
    pivot.add(hoodCap);

    const tip = new THREE.Object3D();
    tip.position.set(0, 0.25 * scale, -7.4 * scale);
    pivot.add(tip);

    launcher.userData = { pivot, scale, tip };
    return launcher;
}

function createCentralIslandStructure(hullMat, isAlly) {
    const islandGroup = new THREE.Group();

    const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(7.2, 13.5, 24), hullMat);
    baseBlock.position.set(0, 6.75, 0);
    islandGroup.add(baseBlock);

    const upperBlock = new THREE.Mesh(new THREE.BoxGeometry(8.6, 5.2, 16), hullMat);
    upperBlock.position.set(0.6, 15.8, -1);
    islandGroup.add(upperBlock);

    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(9.8, 2.2, 11), hullMat);
    bridgeDeck.position.set(1.1, 19.2, -1.5);
    islandGroup.add(bridgeDeck);

    const mastBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.5, 3.2), hullMat);
    mastBase.position.set(0, 23.2, -2);
    islandGroup.add(mastBase);

    const crossYard1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 0.6), gunMetalMat);
    crossYard1.position.set(0, 25.2, -2);
    islandGroup.add(crossYard1);

    const crossYard2 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.4, 0.5), gunMetalMat);
    crossYard2.position.set(0, 27.6, -2);
    islandGroup.add(crossYard2);

    const mastSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 6.5, 8), gunMetalMat);
    mastSpire.position.set(0, 31.2, -2);
    islandGroup.add(mastSpire);

    const dome1 = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), gunMetalMat);
    dome1.position.set(0, 21.3, 1.8);
    islandGroup.add(dome1);

    const dome2 = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), gunMetalMat);
    dome2.position.set(0, 21.1, -4.5);
    islandGroup.add(dome2);

    const radarBar = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.55, 0.7),
        new THREE.MeshBasicMaterial({ color: isAlly ? 0x38bdf8 : 0x00ff88 })
    );
    radarBar.position.set(0, 28.6, -2);
    islandGroup.add(radarBar);

    return { islandGroup, radarBar };
}

function createParkedAircraft(mat, accentColor) {
    const jet = new THREE.Group();
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.6, 4).rotateX(-Math.PI / 2), mat);
    nose.scale.set(1.2, 0.4, 1);
    nose.position.z = -1.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 2.8), mat);
    body.position.z = 0.6;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 1.25), mat);
    wing.position.z = 0.3;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 0.2), new THREE.MeshBasicMaterial({ color: accentColor }));
    tip.position.z = 0.8;
    jet.add(nose, body, wing, tip);
    return jet;
}

function carrierFitsTerrain(carrier, position) {
    const he = carrier.userData.halfExtents;
    const samplesX = [-he.x, 0, he.x];
    const samplesZ = [-he.z, -he.z / 2, 0, he.z / 2, he.z];
    for (const sx of samplesX) {
        for (const sz of samplesZ) {
            const p = new THREE.Vector3(sx, 0, sz).applyMatrix4(
                new THREE.Matrix4().compose(position, carrier.quaternion, new THREE.Vector3(1, 1, 1))
            );
            if (getTerrainHeightAt(p.x, p.z) > WATER_LEVEL - 8) return false;
        }
    }
    return true;
}

function checkCarrierCollisionAt(carrier, testPosition) {
    if (!carrierFitsTerrain(carrier, testPosition)) return true;
    const allCarriers = [...carriers, ...alliedCarriers];
    const he = carrier.userData.halfExtents;
    for (const other of allCarriers) {
        if (other === carrier) continue;
        if (other.userData.sinking) continue;
        const localInOther = testPosition.clone().applyMatrix4(other.matrixWorld.clone().invert());
        const oHe = other.userData.halfExtents;
        if (Math.abs(localInOther.x) < he.x + oHe.x &&
            Math.abs(localInOther.z) < he.z + oHe.z) {
            return true;
        }
    }
    return false;
}

function carrierOverlapsAnother(position, halfExtents, excludeCarrier = null) {
    const allCarriers = [...carriers, ...alliedCarriers];
    for (const other of allCarriers) {
        if (other === excludeCarrier) continue;
        if (other.userData.sinking) continue;
        const localInOther = position.clone().applyMatrix4(other.matrixWorld.clone().invert());
        const oHe = other.userData.halfExtents;
        if (Math.abs(localInOther.x) < halfExtents.x + oHe.x &&
            Math.abs(localInOther.z) < halfExtents.z + oHe.z) {
            return true;
        }
    }
    return false;
}

let destinationMarker = null;
let destinationPoint = null;

function setDestinationPoint(point) {
    destinationPoint = point.clone();
    if (!destinationMarker) {
        const ringGeo = new THREE.RingGeometry(18, 22, 32);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xff9900, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
        destinationMarker = new THREE.Mesh(ringGeo, ringMat);
        destinationMarker.rotation.x = -Math.PI / 2;
        destinationMarker.position.y = WATER_LEVEL + 5;

        const beamGeo = new THREE.CylinderGeometry(1.5, 1.5, 200, 8, 1, true);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.y = 100;
        destinationMarker.add(beam);

        earthGameGroup.add(destinationMarker);
    }
    destinationMarker.position.set(point.x, WATER_LEVEL + 5, point.z);
    destinationMarker.visible = true;

    showReinforcementMessage('PUNTO DE DESTINO MARCADO [U]');
}

function markDestinationFromCamera() {
    if (gameState !== 'PLAYING') return;
    camera.updateMatrixWorld(true);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const target = camera.position.clone().addScaledVector(forward, 600);
    target.y = WATER_LEVEL;
    setDestinationPoint(target);
}

function createAlliedCarrier(x, z, headingY = 0) {
    const heBase = new THREE.Vector3(19 * CARRIER_SCALE, 11 * CARRIER_SCALE, 66 * CARRIER_SCALE);
    let pos = new THREE.Vector3(x, WATER_LEVEL, z);
    const euler = new THREE.Euler(0, headingY, 0);
    const quat = new THREE.Quaternion().setFromEuler(euler);
    let ok = false;
    for (let attempt = 0; attempt < 30; attempt++) {
        const fake = { userData: { halfExtents: heBase }, quaternion: quat };
        if (carrierFitsTerrain(fake, pos) && !carrierOverlapsAnother(pos, heBase)) {
            ok = true;
            break;
        }
        pos = new THREE.Vector3(
            playerShip.position.x + (Math.random() - 0.5) * 2000,
            WATER_LEVEL,
            playerShip.position.z + 400 + Math.random() * 800
        );
    }
    if (!ok) {
        pos = new THREE.Vector3(playerShip.position.x, WATER_LEVEL, playerShip.position.z + 3000);
    }

    const carrier = new THREE.Group();
    carrier.rotation.order = 'YXZ';

    const hull = new THREE.Mesh(new THREE.BoxGeometry(30, 9.5, 118), allyHullMat);
    hull.position.y = 3.8;
    carrier.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(21, 24, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2), allyHullMat);
    bow.scale.set(1.0, 0.48, 1.0);
    bow.position.set(0, 5.2, -70);
    carrier.add(bow);

    const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(38, 1.5, 130), allyDeckMat);
    mainDeck.position.y = 9.0;
    carrier.add(mainDeck);

    const centerLine = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 118), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    centerLine.position.set(0, 9.8, 0);
    carrier.add(centerLine);

    const { islandGroup, radarBar } = createCentralIslandStructure(allyHullMat, true);
    islandGroup.position.set(0, 9.75, 0);
    carrier.add(islandGroup);

    for (let i = 0; i < 6; i++) {
        const parked = createParkedAircraft(f22Mat, 0x38bdf8);
        parked.position.set(11.5, 10.1, -36 + i * 12);
        parked.rotation.y = -0.35;
        carrier.add(parked);
    }

    const frontLauncher = createFrontMissileLauncher(1.1);
    frontLauncher.position.set(0, 9.75, -54);
    carrier.add(frontLauncher);

    const turretFront = createTripleCannonTurret(1.0);
    turretFront.position.set(0, 9.75, -36);
    carrier.add(turretFront);

    const turretSideLeft = createTripleCannonTurret(0.95);
    turretSideLeft.position.set(-9.5, 9.75, 0);
    carrier.add(turretSideLeft);

    const turretSideRight = createTripleCannonTurret(0.95);
    turretSideRight.position.set(9.5, 9.75, 0);
    carrier.add(turretSideRight);

    carrier.scale.setScalar(CARRIER_SCALE);
    carrier.position.copy(pos);
    carrier.rotation.y = headingY;
    carrier.userData = {
        radarBar,
        frontLauncher,
        turrets: [turretFront, turretSideLeft, turretSideRight],
        speed: 0,
        hp: 40,
        sinking: false,
        sinkTimer: 0,
        turretCooldown: 0,
        missileCooldown: 0,
        isAlly: true,
        halfExtents: new THREE.Vector3(19 * CARRIER_SCALE, 11 * CARRIER_SCALE, 66 * CARRIER_SCALE)
    };

    carrier.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    carrier.updateMatrixWorld(true);

    earthGameGroup.add(carrier);
    alliedCarriers.push(carrier);
    return carrier;
}

const allyFormationPositions = [];
for (let i = 0; i < 12; i++) {
    const row = Math.floor(i / 4);
    const col = i % 4;
    allyFormationPositions.push({ x: (col - 1.5) * 260, z: 200 + row * 260, heading: 0 });
}
allyFormationPositions.forEach(fp => {
    createAlliedCarrier(fp.x, fp.z, fp.heading);
});

let activeCarrier = alliedCarriers[0];
let isRestingOnCarrier = false;
let carrierControlMode = false;
let justTookOffCooldown = 0;

let carrierStation = 'none';

let deckLookYaw = 0;
let deckLookPitch = 0.06;

let enemyCarrierSpawnTimer = 0;
let allyCarrierSpawnTimer = 0;
let enemyJetEmergencyTimer = 0;

const MAX_REINFORCEMENT_CALLS = 10;
const REINFORCEMENT_COOLDOWN_MS = 60000;
const REINFORCEMENTS_PER_CARRIER = 20;
let reinforcementCallsLeft = MAX_REINFORCEMENT_CALLS;
let reinforcementCooldownStart = 0;

const carrierStatusTag = document.getElementById('carrier-status-tag');

function updateCarrierTagUI() {
    if (!carrierStatusTag) return;
    if (isRestingOnCarrier) {
        carrierStatusTag.classList.remove('hidden');
        if (carrierStation === 'guns') {
            carrierStatusTag.textContent = 'TORRETAS [LMB RÁFAGA] // [2 MISIL] // [0 CUBIERTA] // [BACKSPACE DESPEGAR]';
        } else if (carrierStation === 'missile') {
            carrierStatusTag.textContent = 'MISIL PESADO [RMB DISPARAR] // [1 TORRETAS] // [0 CUBIERTA] // [BACKSPACE DESPEGAR]';
        } else if (carrierControlMode) {
            carrierStatusTag.textContent = 'CUBIERTA [W/S AVANZAR] [A/D GIRAR] // [1 TORRETAS] [2 MISIL] // [BACKSPACE DESPEGAR]';
        } else {
            carrierStatusTag.textContent = 'EN PISTA // [BACKSPACE] DESPEGAR';
        }
    } else {
        carrierStatusTag.classList.add('hidden');
    }
}

function createCarrierShip(x, z, headingY) {
    const heBase = new THREE.Vector3(18 * CARRIER_SCALE, 11 * CARRIER_SCALE, 60 * CARRIER_SCALE);
    let pos = new THREE.Vector3(x, WATER_LEVEL, z);
    const euler = new THREE.Euler(0, headingY, 0);
    const quat = new THREE.Quaternion().setFromEuler(euler);
    let ok = false;
    for (let attempt = 0; attempt < 30; attempt++) {
        const fake = { userData: { halfExtents: heBase }, quaternion: quat };
        if (carrierFitsTerrain(fake, pos) && !carrierOverlapsAnother(pos, heBase)) {
            ok = true;
            break;
        }
        pos = new THREE.Vector3(
            playerShip.position.x + (Math.random() - 0.5) * 900,
            WATER_LEVEL,
            playerShip.position.z - 350 - Math.random() * 350
        );
    }
    if (!ok) {
        pos = new THREE.Vector3(playerShip.position.x + (Math.random() - 0.5) * 2000, WATER_LEVEL, playerShip.position.z - 3000);
    }

    const carrier = new THREE.Group();

    const hull = new THREE.Mesh(new THREE.BoxGeometry(28, 9.5, 108), carrierHullMat);
    hull.position.y = 3.8;
    carrier.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(19.5, 22, 4).rotateY(Math.PI / 4).rotateX(-Math.PI / 2), carrierHullMat);
    bow.scale.set(1.0, 0.48, 1.0);
    bow.position.set(0, 5.2, -64);
    carrier.add(bow);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 1.5, 118), carrierDeckMat);
    deck.position.y = 9.0;
    carrier.add(deck);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 104), new THREE.MeshBasicMaterial({ color: 0xf4d03f }));
    stripe.position.set(0, 9.8, 0);
    carrier.add(stripe);

    const { islandGroup, radarBar } = createCentralIslandStructure(carrierHullMat, false);
    islandGroup.position.set(0, 9.75, 0);
    carrier.add(islandGroup);

    for (let i = 0; i < 5; i++) {
        const parked = createParkedAircraft(enemyJetMat, 0xff2a2a);
        parked.position.set(-10.5, 10.1, -30 + i * 12);
        parked.rotation.y = 0.35;
        carrier.add(parked);
    }

    const frontLauncher = createFrontMissileLauncher(1.05);
    frontLauncher.position.set(0, 9.75, -48);
    carrier.add(frontLauncher);

    const turretE1 = createTripleCannonTurret(0.95);
    turretE1.position.set(0, 9.75, -32);
    carrier.add(turretE1);

    const turretEL = createTripleCannonTurret(0.9);
    turretEL.position.set(-9, 9.75, 0);
    carrier.add(turretEL);

    const turretER = createTripleCannonTurret(0.9);
    turretER.position.set(9, 9.75, 0);
    carrier.add(turretER);

    carrier.scale.setScalar(CARRIER_SCALE);
    carrier.position.copy(pos);
    carrier.rotation.y = headingY;

    carrier.userData = {
        hp: 16,
        sinking: false,
        sinkTimer: 0,
        radarBar,
        frontLauncher,
        turrets: [turretE1, turretEL, turretER],
        waveActive: false,
        spawnedInWave: 0,
        spawnTimer: 20,
        activeWaveJets: [],
        turretCooldown: 0,
        isAlly: false,
        halfExtents: new THREE.Vector3(18 * CARRIER_SCALE, 11 * CARRIER_SCALE, 60 * CARRIER_SCALE)
    };

    carrier.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    carrier.updateMatrixWorld(true);

    earthGameGroup.add(carrier);
    carriers.push(carrier);
    return carrier;
}

function launchJetFromCarrier(carrier, slotIndex) {
    const built = buildF22Airframe(enemyJetMat, enemyJetDarkMat, false);
    const jet = built.group;

    const fireTail = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 3.2, 10).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.9 })
    );
    fireTail.position.set(0, 0.2, 3.8);
    fireTail.visible = false;
    jet.add(fireTail);

    const spreadX = (slotIndex - 2) * 18;
    const spreadZ = -Math.abs(slotIndex - 2) * 10;
    const deckPos = new THREE.Vector3(spreadX, 26 + slotIndex * 4, -25 + spreadZ).applyMatrix4(carrier.matrixWorld);
    jet.position.copy(deckPos);

    jet.userData = {
        hp: 3,
        speed: 1.6 + Math.random() * 0.3,
        fireCooldown: 40 + Math.random() * 40,
        falling: false,
        fallVy: 0,
        fireTail,
        parentCarrier: carrier,
        aimNoiseTimer: 0,
        aimNoise: new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.4),
        separation: new THREE.Vector3()
    };

    earthGameGroup.add(jet);
    enemies.push(jet);
    carrier.userData.activeWaveJets.push(jet);
}

function callAllyReinforcements() {
    if (gameState !== 'PLAYING') return;

    const now = performance.now();

    if (reinforcementCallsLeft <= 0) {
        showReinforcementMessage('SIN REFUERZOS DISPONIBLES');
        return;
    }

    if (reinforcementCooldownStart > 0) {
        const elapsed = now - reinforcementCooldownStart;
        if (elapsed < REINFORCEMENT_COOLDOWN_MS) {
            const remaining = Math.ceil((REINFORCEMENT_COOLDOWN_MS - elapsed) / 1000);
            showReinforcementMessage(`RECARGANDO: ${remaining}s`);
            return;
        }
    }

    reinforcementCallsLeft--;
    reinforcementCooldownStart = now;

    const activeAllyCarriersForReinforcements = alliedCarriers.filter(c => !c.userData.sinking);
    const totalToSpawn = activeAllyCarriersForReinforcements.length * REINFORCEMENTS_PER_CARRIER;

    if (totalToSpawn === 0) {
        showReinforcementMessage('SIN PORTAVIONES ALIADOS');
        return;
    }

    for (let cIdx = 0; cIdx < activeAllyCarriersForReinforcements.length; cIdx++) {
        const carrier = activeAllyCarriersForReinforcements[cIdx];
        const spawnOrigin = carrier.position;

        for (let i = 0; i < REINFORCEMENTS_PER_CARRIER; i++) {
            const built = buildF22Airframe(f22Mat, f22DarkMat, false);
            const wingman = built.group;

            const fireTail = new THREE.Mesh(
                new THREE.ConeGeometry(0.7, 2.8, 10).rotateX(Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.9 })
            );
            fireTail.position.set(0, 0.2, 3.4);
            fireTail.visible = false;
            wingman.add(fireTail);

            const row = Math.floor(i / 5);
            const col = i % 5;
            wingman.position.copy(spawnOrigin).add(new THREE.Vector3(
                (col - 2) * 14,
                22 + row * 8,
                -25 - row * 14
            ));

            wingman.userData = {
                hp: 4,
                speed: 1.6,
                fireCooldown: 30 + i * 2,
                falling: false,
                fallVy: 0,
                landing: false,
                landedOnCarrier: false,
                fireTail,
                formationOffset: new THREE.Vector3(
                    (col - 2) * 16,
                    4 + row * 3,
                    18 + row * 12
                ),
                wobblePhase: Math.random() * Math.PI * 2,
                wobbleAmp: 0.6 + Math.random() * 0.6,
                separation: new THREE.Vector3()
            };

            earthGameGroup.add(wingman);
            allies.push(wingman);
        }
    }

    const remainingCalls = reinforcementCallsLeft;
    showReinforcementMessage(`+${totalToSpawn} REFUERZOS (${remainingCalls}/10)`);
}

let reinforcementMsgTimeout = null;
function showReinforcementMessage(text) {
    let msgEl = document.getElementById('reinforcement-msg');
    if (!msgEl) {
        msgEl = document.createElement('div');
        msgEl.id = 'reinforcement-msg';
        msgEl.style.cssText = `
            position: fixed;
            top: 80px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 20, 30, 0.9);
            border: 1px solid #38bdf8;
            color: #7dd3fc;
            padding: 10px 20px;
            font-family: 'Orbitron', sans-serif;
            font-size: 0.85rem;
            letter-spacing: 0.12em;
            z-index: 100;
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.3s ease;
        `;
        document.body.appendChild(msgEl);
    }
    msgEl.textContent = text;
    msgEl.style.opacity = '1';
    if (reinforcementMsgTimeout) clearTimeout(reinforcementMsgTimeout);
    reinforcementMsgTimeout = setTimeout(() => {
        msgEl.style.opacity = '0';
    }, 2000);
}

function orderAlliesToLandOnCarriers() {
    allies.forEach((ally, idx) => {
        if (ally.userData.falling) return;
        ally.userData.landing = true;
        ally.userData.landedOnCarrier = false;
        ally.userData.assignedCarrier = alliedCarriers[idx % alliedCarriers.length] || activeCarrier;
    });
}

const enemyFormationPositions = [];
for (let i = 0; i < 15; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    enemyFormationPositions.push({ x: (col - 2) * 260, z: -600 - row * 260, heading: Math.PI });
}
enemyFormationPositions.forEach(fp => {
    createCarrierShip(fp.x, fp.z, fp.heading);
});

// ==========================================
// 6. ARMAS / PROYECTILES
// ==========================================
const playerBullets = [];
const heavyMissiles = [];
const explosions = [];

const bulletGeo = new THREE.CylinderGeometry(0.09, 0.09, 6.2, 6);
bulletGeo.rotateX(Math.PI / 2);
const playerBulletMat = new THREE.MeshBasicMaterial({ color: 0xffe600 });
const allyBulletMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
const enemyBulletMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
const carrierBulletMat = new THREE.MeshBasicMaterial({ color: 0x9cfcff });
const enemyCarrierBulletMat = new THREE.MeshBasicMaterial({ color: 0xff7700 });

const missileBodyGeo = new THREE.CylinderGeometry(0.22, 0.26, 3.0, 10);
missileBodyGeo.rotateX(Math.PI / 2);
const missileNoseGeo = new THREE.ConeGeometry(0.24, 0.8, 10);
missileNoseGeo.rotateX(-Math.PI / 2);
const missileBodyMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.7, roughness: 0.3 });
const missileTipMat = new THREE.MeshBasicMaterial({ color: 0xff3b00 });

let lastShot = 0;
let lastMissileTime = 0;
let lastTurretBurstTime = 0;
let score = 0;
let playerHP = 100;

const scoreEl = document.getElementById('score-val');
const hpBarFill = document.getElementById('hp-bar-fill');
const crosshairEl = document.getElementById('crosshair');

function checkAircraftCollisions(pos, radius = 2.5, ignoreAllyCarriers = false) {
    const terrainY = getTerrainHeightAt(pos.x, pos.z);
    if (pos.y < terrainY + radius) return 'terrain';
    if (pos.y < WATER_LEVEL + radius) return 'water';

    if (!ignoreAllyCarriers) {
        for (const ac of alliedCarriers) {
            if (ac.userData.sinking) continue;
            const local = pos.clone().applyMatrix4(ac.matrixWorld.clone().invert());
            const he = ac.userData.halfExtents;
            if (Math.abs(local.x) < he.x && Math.abs(local.z) < he.z &&
                local.y > -he.y - 4 && local.y < he.y + 10) {
                return 'carrier_ally';
            }
        }
    }

    for (const c of carriers) {
        if (c.userData.sinking) continue;
        const local = pos.clone().applyMatrix4(c.matrixWorld.clone().invert());
        const he = c.userData.halfExtents;
        if (Math.abs(local.x) < he.x && Math.abs(local.z) < he.z &&
            local.y > -he.y - 4 && local.y < he.y + 10) {
            return 'carrier_enemy';
        }
    }
    return null;
}

function aimTurretAtWorldDir(turret, worldDir, carrier) {
    const pivot = turret.userData.cradlePivot;
    const localDir = worldDir.clone().transformDirection(carrier.matrixWorld.clone().invert()).normalize();
    turret.rotation.y = Math.atan2(-localDir.x, -localDir.z);
    const horizDist = Math.hypot(localDir.x, localDir.z);
    const elev = Math.atan2(localDir.y, Math.max(0.001, horizDist));
    pivot.rotation.x = THREE.MathUtils.clamp(elev, -0.35, 0.9);
}

function aimTurretAt(turret, targetPos, carrier) {
    const worldPos = new THREE.Vector3();
    turret.getWorldPosition(worldPos);
    const dir = new THREE.Vector3().subVectors(targetPos, worldPos).normalize();
    aimTurretAtWorldDir(turret, dir, carrier);
}

function fireTurretBurst(carrier, turret, targetPos, countPlayerKill = false) {
    const tips = turret.userData.barrelTips;
    carrier.updateMatrixWorld(true);
    const shotMat = carrier.userData.isAlly ? carrierBulletMat : enemyCarrierBulletMat;
    tips.forEach(tip => {
        tip.updateMatrixWorld(true);
        const startPos = new THREE.Vector3();
        tip.getWorldPosition(startPos);
        const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
        dir.x += (Math.random() - 0.5) * 0.03;
        dir.y += (Math.random() - 0.5) * 0.03;
        dir.z += (Math.random() - 0.5) * 0.03;
        dir.normalize();
        const b = new THREE.Mesh(bulletGeo, shotMat);
        b.position.copy(startPos);
        b.lookAt(startPos.clone().add(dir));
        b.userData = {
            velocity: dir.multiplyScalar(9.0),
            life: 100,
            fromCarrier: carrier,
            countPlayerKill
        };
        earthGameGroup.add(b);
        playerBullets.push(b);
    });
}

function fireCarrierMissile(carrier, targetPos) {
    const launcher = carrier.userData.frontLauncher;
    carrier.updateMatrixWorld(true);
    launcher.userData.tip.updateMatrixWorld(true);
    const startPos = new THREE.Vector3();
    launcher.userData.tip.getWorldPosition(startPos);

    const missile = new THREE.Group();
    const body = new THREE.Mesh(missileBodyGeo, missileBodyMat);
    const nose = new THREE.Mesh(missileNoseGeo, missileTipMat);
    nose.position.z = -1.85;
    const exhaust = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 1.5, 8).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff9900 })
    );
    exhaust.position.z = 2.2;
    missile.add(body, nose, exhaust);
    missile.position.copy(startPos);

    const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
    missile.lookAt(startPos.clone().add(dir));
    missile.userData = {
        velocity: dir.multiplyScalar(7.4),
        life: 220,
        fromFrontLauncher: carrier.userData.isAlly,
        fromCarrier: carrier
    };

    earthGameGroup.add(missile);
    heavyMissiles.push(missile);
}

function fireFrontCarrierMissile() {
    if (gameState !== 'PLAYING' || !activeCarrier || carrierStation !== 'missile') return;
    const now = performance.now();
    if (now - lastMissileTime < 550) return;
    lastMissileTime = now;

    camera.updateMatrixWorld(true);
    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const aimPoint = camera.position.clone().addScaledVector(camForward, 420);
    fireCarrierMissile(activeCarrier, aimPoint);
}

function fireHeavyMissileFromPlayer() {
    if (gameState !== 'PLAYING') return;
    const now = performance.now();
    if (now - lastMissileTime < 550) return;
    lastMissileTime = now;

    playerShip.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const missile = new THREE.Group();
    const body = new THREE.Mesh(missileBodyGeo, missileBodyMat);
    const nose = new THREE.Mesh(missileNoseGeo, missileTipMat);
    nose.position.z = -1.85;
    const exhaust = new THREE.Mesh(
        new THREE.ConeGeometry(0.2, 1.5, 8).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xff9900 })
    );
    exhaust.position.z = 2.2;
    missile.add(body, nose, exhaust);

    const startPos = new THREE.Vector3(0, -0.25, -2.6).applyMatrix4(playerShip.matrixWorld);
    missile.position.copy(startPos);

    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const aimPoint = camera.position.clone().addScaledVector(camForward, 360);
    const dir = new THREE.Vector3().subVectors(aimPoint, startPos).normalize();
    missile.lookAt(startPos.clone().add(dir));
    missile.userData = { velocity: dir.multiplyScalar(6.8), life: 180, fromFrontLauncher: false };

    earthGameGroup.add(missile);
    heavyMissiles.push(missile);
}

function firePlayerCannons() {
    if (gameState !== 'PLAYING') return;
    const now = performance.now();
    if (now - lastShot < 115) return;
    lastShot = now;

    playerShip.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const aimPoint = camera.position.clone().addScaledVector(camForward, 320);

    [-1.15, 1.15].forEach(offsetX => {
        const bullet = new THREE.Mesh(bulletGeo, playerBulletMat);
        const startPos = new THREE.Vector3(offsetX, 0.05, -2.5).applyMatrix4(playerShip.matrixWorld);
        bullet.position.copy(startPos);
        const dir = new THREE.Vector3().subVectors(aimPoint, startPos).normalize();
        bullet.lookAt(startPos.clone().add(dir));
        bullet.userData = { velocity: dir.multiplyScalar(9.5), life: 100 };
        earthGameGroup.add(bullet);
        playerBullets.push(bullet);
    });
}

function triggerBlastRadiusAt(centerPos, maxJetsToKill = 3, radius = 95, oneShotCarrier = false) {
    spawnExplosion(centerPos, 0xff4400, 3.0);

    let killedJets = 0;
    for (let j = enemies.length - 1; j >= 0; j--) {
        const enemy = enemies[j];
        if (enemy.userData.falling) continue;
        if (enemy.position.distanceTo(centerPos) <= radius && killedJets < maxJetsToKill) {
            killedJets++;
            spawnExplosion(enemy.position, 0xff6600, 1.6);
            startEnemyFallAnimation(enemy, true);
        }
    }

    for (let cIdx = 0; cIdx < carriers.length; cIdx++) {
        const c = carriers[cIdx];
        if (c.userData.sinking) continue;
        const cCenter = c.position.clone().add(new THREE.Vector3(0, 10, 0));
        if (cCenter.distanceTo(centerPos) <= radius) {
            if (oneShotCarrier) {
                c.userData.hp = 0;
                startCarrierSinkAnimation(c);
            } else {
                c.userData.hp -= 8;
                if (c.userData.hp <= 0) startCarrierSinkAnimation(c);
            }
        }
    }
}

function startEnemyFallAnimation(enemy, countPlayerKill = false) {
    if (enemy.userData.falling) return;
    enemy.userData.falling = true;
    enemy.userData.fallVy = -0.35;
    enemy.userData.fireTail.visible = true;
    if (countPlayerKill) {
        score++;
        scoreEl.textContent = score;
    }
}

function startAllyFallAnimation(ally) {
    if (ally.userData.falling) return;
    ally.userData.falling = true;
    ally.userData.fallVy = -0.35;
    ally.userData.fireTail.visible = true;
}

function startCarrierSinkAnimation(carrier) {
    if (carrier.userData.sinking) return;
    carrier.userData.sinking = true;
    carrier.userData.sinkTimer = 0;
    spawnExplosion(carrier.position.clone().add(new THREE.Vector3(0, 10, 0)), 0xff4400, 2.8);
    score += 5;
    scoreEl.textContent = score;
}

function startAllyCarrierSinkAnimation(carrier) {
    if (carrier.userData.sinking) return;
    carrier.userData.sinking = true;
    carrier.userData.sinkTimer = 0;
    spawnExplosion(carrier.position.clone().add(new THREE.Vector3(0, 10, 0)), 0x38bdf8, 3.2);

    if (carrier === activeCarrier && carrierControlMode) {
        carrierControlMode = false;
        carrierStation = 'none';
        isRestingOnCarrier = false;
        respawnOnAnotherCarrier();
    }
}

function fireEnemyWeapon(enemyJet, targetPos) {
    const bullet = new THREE.Mesh(bulletGeo, enemyBulletMat);
    bullet.position.copy(enemyJet.position);

    const dir = new THREE.Vector3().subVectors(targetPos, enemyJet.position).normalize();
    dir.x += (Math.random() - 0.5) * 0.03;
    dir.y += (Math.random() - 0.5) * 0.03;
    dir.z += (Math.random() - 0.5) * 0.03;
    dir.normalize();

    bullet.lookAt(bullet.position.clone().add(dir));
    bullet.userData = { velocity: dir.multiplyScalar(5.2), life: 130 };
    earthGameGroup.add(bullet);
    enemyBullets.push(bullet);
}

function spawnExplosion(pos, color = 0xff6600, scale = 1) {
    const count = Math.round(32 * scale);
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vels = [];
    for (let i = 0; i < count; i++) {
        positions[i * 3] = pos.x;
        positions[i * 3 + 1] = pos.y;
        positions[i * 3 + 2] = pos.z;
        vels.push(new THREE.Vector3(
            (Math.random() - 0.5) * 2.6 * scale,
            (Math.random() - 0.5) * 2.6 * scale,
            (Math.random() - 0.5) * 2.6 * scale
        ));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 1.2 * scale, transparent: true }));
    points.userData = { vels, age: 0, maxAge: 32 };
    earthGameGroup.add(points);
    explosions.push(points);
}

// ==========================================
// 7. RADAR Y MIRA
// ==========================================
const RADAR_RANGE = 800;

function updateCrosshairTargetLock() {
    camera.updateMatrixWorld(true);
    const camOrigin = camera.position;
    const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    let lockedOnEnemy = false;
    const toTarget = new THREE.Vector3();

    for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.userData.falling) continue;
        toTarget.subVectors(e.position, camOrigin);
        const dist = toTarget.length();
        if (dist > 0 && dist < 560) {
            toTarget.divideScalar(dist);
            if (camDir.dot(toTarget) > 0.9965) { lockedOnEnemy = true; break; }
        }
    }

    if (!lockedOnEnemy) {
        for (let i = 0; i < carriers.length; i++) {
            const c = carriers[i];
            if (c.userData.sinking) continue;
            const cCenter = c.position.clone().add(new THREE.Vector3(0, 10, 0));
            toTarget.subVectors(cCenter, camOrigin);
            const dist = toTarget.length();
            if (dist > 0 && dist < 720) {
                toTarget.divideScalar(dist);
                if (camDir.dot(toTarget) > 0.992) { lockedOnEnemy = true; break; }
            }
        }
    }

    crosshairEl.classList.toggle('locked', lockedOnEnemy);
}

function drawRadarOnContext(ctx, w, h, maxRange) {
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#051a12';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 255, 136, 0.35)';
    ctx.lineWidth = 1;
    [0.36, 0.72, 0.96].forEach(ratio => {
        ctx.beginPath();
        ctx.arc(cx, cy, (w / 2) * ratio, 0, Math.PI * 2);
        ctx.stroke();
    });

    ctx.fillStyle = '#00ff88';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4.5);
    ctx.lineTo(cx - 3.2, cy + 3.2);
    ctx.lineTo(cx + 3.2, cy + 3.2);
    ctx.closePath();
    ctx.fill();

    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const yawAngle = Math.atan2(forward.x, forward.z);
    const scaleRadius = (w / 2) * 0.9;

    alliedCarriers.forEach(ac => {
        const dx = ac.position.x - playerShip.position.x;
        const dz = ac.position.z - playerShip.position.z;
        if (Math.hypot(dx, dz) < maxRange) {
            const relX = dx * Math.cos(yawAngle) - dz * Math.sin(yawAngle);
            const relZ = dx * Math.sin(yawAngle) + dz * Math.cos(yawAngle);
            const rx = cx - (relX / maxRange) * scaleRadius;
            const ry = cy - (relZ / maxRange) * scaleRadius;
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(rx - 2.8, ry - 2.8, 5.6, 5.6);
        }
    });

    carriers.forEach(c => {
        if (c.userData.sinking) return;
        const dx = c.position.x - playerShip.position.x;
        const dz = c.position.z - playerShip.position.z;
        if (Math.hypot(dx, dz) < maxRange) {
            const relX = dx * Math.cos(yawAngle) - dz * Math.sin(yawAngle);
            const relZ = dx * Math.sin(yawAngle) + dz * Math.cos(yawAngle);
            const rx = cx - (relX / maxRange) * scaleRadius;
            const ry = cy - (relZ / maxRange) * scaleRadius;
            ctx.fillStyle = '#ff9900';
            ctx.fillRect(rx - 2.5, ry - 2.5, 5, 5);
        }
    });

    allies.forEach(ally => {
        if (ally.userData.falling) return;
        const dx = ally.position.x - playerShip.position.x;
        const dz = ally.position.z - playerShip.position.z;
        if (Math.hypot(dx, dz) < maxRange) {
            const relX = dx * Math.cos(yawAngle) - dz * Math.sin(yawAngle);
            const relZ = dx * Math.sin(yawAngle) + dz * Math.cos(yawAngle);
            const rx = cx - (relX / maxRange) * scaleRadius;
            const ry = cy - (relZ / maxRange) * scaleRadius;
            ctx.fillStyle = '#60a5fa';
            ctx.beginPath();
            ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    enemies.forEach(enemy => {
        if (enemy.userData.falling) return;
        const dx = enemy.position.x - playerShip.position.x;
        const dz = enemy.position.z - playerShip.position.z;
        if (Math.hypot(dx, dz) < maxRange) {
            const relX = dx * Math.cos(yawAngle) - dz * Math.sin(yawAngle);
            const relZ = dx * Math.sin(yawAngle) + dz * Math.cos(yawAngle);
            const rx = cx - (relX / maxRange) * scaleRadius;
            const ry = cy - (relZ / maxRange) * scaleRadius;
            ctx.fillStyle = '#ff3333';
            ctx.beginPath();
            ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    if (destinationPoint) {
        const dx = destinationPoint.x - playerShip.position.x;
        const dz = destinationPoint.z - playerShip.position.z;
        if (Math.hypot(dx, dz) < maxRange) {
            const relX = dx * Math.cos(yawAngle) - dz * Math.sin(yawAngle);
            const relZ = dx * Math.sin(yawAngle) + dz * Math.cos(yawAngle);
            const rx = cx - (relX / maxRange) * scaleRadius;
            const ry = cy - (relZ / maxRange) * scaleRadius;
            ctx.strokeStyle = '#ff9900';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(rx, ry, 4, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}

function updateRadar() {
    drawRadarOnContext(radarCtx, radarCanvas.width, radarCanvas.height, RADAR_RANGE);
    cockpitRadarTexture.needsUpdate = true;
    if (tpRadarCtx && tpRadarCanvas) {
        drawRadarOnContext(tpRadarCtx, tpRadarCanvas.width, tpRadarCanvas.height, RADAR_RANGE);
    }
}

// ==========================================
// 8. CONTROLES
// ==========================================
const introUI = document.getElementById('intro-ui');
const progressCircle = document.getElementById('progress-circle');
const warpFlash = document.getElementById('warp-flash');
const gameHud = document.getElementById('game-hud');
const gameoverUI = document.getElementById('gameover-ui');
const camModeVal = document.getElementById('cam-mode-val');
const speedVal = document.getElementById('speed-val');
const altVal = document.getElementById('alt-val');

const CIRCUMFERENCE = 2 * Math.PI * 52;
const HOLD_DURATION = 2000;
let isHolding = false;
let holdProgress = 0;

let isFirstPerson = false;
let isMouseDown = false;
let isRightMouseDown = false;
let isPointerLocked = false;
let mouseX = 0;
let mouseY = 0;
let keyTurnSmooth = 0;
let shipSpeed = 2.2;
const FIXED_PLANE_SPEED = 2.2;

let yaw = 0;
let pitch = 0;
let roll = 0;
const keys = {};

// Zoom al apuntar con misil
let targetFov = 62;
const BASE_FOV_FIRST = 58;
const BASE_FOV_THIRD = 62;
const ZOOM_FOV = 38;

window.addEventListener('contextmenu', (e) => {
    if (gameState === 'PLAYING') e.preventDefault();
});

function lockCursor() {
    if (gameState === 'PLAYING' && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
    }
}

document.addEventListener('pointerlockchange', () => {
    isPointerLocked = (document.pointerLockElement === canvas);
    if (!isPointerLocked) { mouseX = 0; mouseY = 0; }
});

introUI.addEventListener('mousedown', (e) => {
    if (gameState === 'INTRO' && e.button === 0) {
        isHolding = true;
        document.body.classList.add('holding');
    }
});
window.addEventListener('mouseup', (e) => {
    isHolding = false;
    if (e.button === 0) isMouseDown = false;
    if (e.button === 2) isRightMouseDown = false;
    document.body.classList.remove('holding');
});
introUI.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameState === 'INTRO') {
        isHolding = true;
        document.body.classList.add('holding');
    }
}, { passive: false });
window.addEventListener('touchend', () => {
    isHolding = false;
    document.body.classList.remove('holding');
});

window.addEventListener('mousemove', (e) => {
    if (isPointerLocked) {
        if (carrierStation !== 'none') {
            deckLookYaw -= e.movementX * 0.0028;
            deckLookPitch = THREE.MathUtils.clamp(deckLookPitch - e.movementY * 0.0028, -0.6, 0.9);
        } else if (carrierControlMode) {
            deckLookYaw -= e.movementX * 0.0028;
            deckLookPitch = THREE.MathUtils.clamp(deckLookPitch - e.movementY * 0.0028, -0.55, 0.85);
        } else {
            mouseX = THREE.MathUtils.clamp(mouseX + e.movementX * 0.0022, -1, 1);
            mouseY = THREE.MathUtils.clamp(mouseY + e.movementY * 0.0022, -1, 1);
        }
    } else {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        mouseX = nx;
        mouseY = ny;
        if (carrierStation !== 'none' || carrierControlMode) {
            deckLookYaw = -nx * Math.PI;
            deckLookPitch = THREE.MathUtils.clamp(-ny * 0.65, -0.45, 0.75);
        }
    }
});

window.addEventListener('mousedown', (e) => {
    if (gameState === 'PLAYING') {
        lockCursor();
        if (e.button === 0) {
            isMouseDown = true;
            if (carrierStation === 'guns') {
            } else if (carrierStation === 'missile') {
            } else if (!carrierControlMode) {
                firePlayerCannons();
            }
        } else if (e.button === 2) {
            e.preventDefault();
            isRightMouseDown = true;
            if (carrierStation === 'missile') {
                fireFrontCarrierMissile();
            } else if (!carrierControlMode) {
                fireHeavyMissileFromPlayer();
            }
        }
    }
});

window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (gameState === 'PLAYING') {
        if (e.code === 'KeyC' && !carrierControlMode) switchCamera();
        if (e.code === 'Enter') { e.preventDefault(); callAllyReinforcements(); }
        if (e.code === 'Space') { e.preventDefault(); orderAlliesToLandOnCarriers(); }
        if (e.code === 'KeyU') { e.preventDefault(); markDestinationFromCamera(); }

        if (e.code === 'Backspace' && isRestingOnCarrier) {
            e.preventDefault();
            isRestingOnCarrier = false;
            carrierControlMode = false;
            carrierStation = 'none';
            justTookOffCooldown = 90;
            shipSpeed = FIXED_PLANE_SPEED;
            pitch = 0.12;
            roll = 0;
            const deckY = activeCarrier.position.y + 9.8 * CARRIER_SCALE;
            playerShip.position.y = deckY + 10;
            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(playerShip.quaternion).normalize();
            playerShip.position.addScaledVector(forward, 15);
            cockpitInterior.visible = isFirstPerson;
            updateCarrierTagUI();
        }

        if (isRestingOnCarrier && carrierControlMode) {
            if (e.code === 'Digit1') {
                carrierStation = 'guns';
                updateCarrierTagUI();
            } else if (e.code === 'Digit2') {
                carrierStation = 'missile';
                updateCarrierTagUI();
            } else if (e.code === 'Digit0' || e.code === 'Escape') {
                carrierStation = 'none';
                updateCarrierTagUI();
            }
        }
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

function switchCamera() {
    isFirstPerson = !isFirstPerson;
    camModeVal.textContent = isFirstPerson ? '1RA PERSONA' : '3RA PERSONA';
    document.body.classList.toggle('first-person', isFirstPerson);
    cockpitInterior.visible = isFirstPerson && !carrierControlMode;
    targetFov = isFirstPerson ? BASE_FOV_FIRST : BASE_FOV_THIRD;
    camera.fov = targetFov;
    camera.updateProjectionMatrix();
}

function respawnOnAnotherCarrier() {
    playerHP = 100;
    hpBarFill.style.width = '100%';
    hpBarFill.style.backgroundColor = '#00ff88';

    let candidates = alliedCarriers.filter(c => c !== activeCarrier && !c.userData.sinking);
    if (candidates.length === 0) {
        if (activeCarrier && !activeCarrier.userData.sinking) {
            candidates = [activeCarrier];
        } else {
            candidates.push(createAlliedCarrier(
                playerShip.position.x + (Math.random() - 0.5) * 900,
                playerShip.position.z - 400,
                0
            ));
        }
    }

    const nextCarrier = candidates[Math.floor(Math.random() * candidates.length)];
    activeCarrier = nextCarrier;

    const deckY = 9.8 * CARRIER_SCALE;
    const launchPos = new THREE.Vector3(0, deckY + 5, 28 * CARRIER_SCALE).applyMatrix4(nextCarrier.matrixWorld);
    playerShip.position.copy(launchPos);
    yaw = nextCarrier.rotation.y;
    pitch = 0.04;
    roll = 0;
    shipSpeed = FIXED_PLANE_SPEED;
    isRestingOnCarrier = false;
    carrierControlMode = false;
    carrierStation = 'none';
    justTookOffCooldown = 90;
    cockpitInterior.visible = isFirstPerson;
    updateCarrierTagUI();

    spawnExplosion(launchPos, 0x38bdf8, 1.4);
    warpFlash.style.opacity = '0.7';
    setTimeout(() => { warpFlash.style.opacity = '0'; }, 260);
}

function startEarthMission() {
    gameState = 'PLAYING';
    document.body.classList.remove('holding');
    warpFlash.style.opacity = '1';
    introUI.style.opacity = '0';
    introUI.style.pointerEvents = 'none';

    setTimeout(() => {
        introGroup.visible = false;
        earthGameGroup.visible = true;
        scene.background = new THREE.Color(0x6eb5e5);
        scene.fog = new THREE.FogExp2(0x8ecae6, 0.00045);
        yaw = 0; pitch = 0; roll = 0;
        mouseX = 0; mouseY = 0;
        keyTurnSmooth = 0;
        playerShip.position.set(0, 75, 0);
        targetFov = isFirstPerson ? BASE_FOV_FIRST : BASE_FOV_THIRD;
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
        warpFlash.style.opacity = '0';
        gameHud.classList.remove('hidden');
        lockCursor();
    }, 450);
}

document.getElementById('restart-btn').addEventListener('click', () => {
    playerHP = 100; score = 0;
    yaw = 0; pitch = 0; roll = 0;
    mouseX = 0; mouseY = 0;
    keyTurnSmooth = 0;
    scoreEl.textContent = '0';
    hpBarFill.style.width = '100%';
    hpBarFill.style.backgroundColor = '#00ff88';
    playerShip.position.set(0, 75, 0);
    gameoverUI.classList.add('hidden');
    gameState = 'PLAYING';
    lockCursor();
});

// ==========================================
// 9. BUCLE
// ==========================================
let lastTime = performance.now();

function applySeparation(entity, neighbors, minDist = 22, strength = 0.06) {
    const sep = new THREE.Vector3();
    let count = 0;
    for (const other of neighbors) {
        if (other === entity) continue;
        if (other.userData.falling) continue;
        const d = entity.position.distanceTo(other.position);
        if (d > 0.001 && d < minDist) {
            sep.add(entity.position.clone().sub(other.position).multiplyScalar(1 / d));
            count++;
        }
    }
    if (count > 0) {
        sep.divideScalar(count);
        entity.position.addScaledVector(sep, strength);
    }
    entity.userData.separation.copy(sep);
}

function animate(now) {
    requestAnimationFrame(animate);
    const delta = now - lastTime;
    lastTime = now;

    if (gameState === 'INTRO') {
        earthMesh.rotation.y += 0.0018;
        cloudsMesh.rotation.y += 0.0024;
        if (isHolding) {
            holdProgress += delta / HOLD_DURATION;
            if (holdProgress >= 1) { holdProgress = 1; startEarthMission(); }
        } else {
            holdProgress = Math.max(0, holdProgress - delta / (HOLD_DURATION * 0.6));
        }
        progressCircle.style.strokeDashoffset = CIRCUMFERENCE - (holdProgress * CIRCUMFERENCE);
        const ease = Math.pow(holdProgress, 2.1);
        camera.position.z = INITIAL_Z - (INITIAL_Z - TARGET_Z) * ease;
        camera.position.y = 1.5 * (1 - ease);
        camera.fov = 60 + (ease * 40);
        camera.updateProjectionMatrix();
        if (holdProgress > 0.35) {
            const shake = (holdProgress - 0.35) * 0.12;
            camera.position.x = (Math.random() - 0.5) * shake;
            camera.position.y += (Math.random() - 0.5) * shake;
        } else {
            camera.position.x = 0;
        }
        warpFlash.style.opacity = holdProgress > 0.78 ? (holdProgress - 0.78) / 0.22 : 0;
    } else if (gameState === 'PLAYING') {
        waterNormal1.offset.x += 0.0018;
        waterNormal1.offset.y += 0.0012;
        if (justTookOffCooldown > 0) justTookOffCooldown--;

        alliedCarriers.forEach(ac => {
            if (ac.userData.radarBar) ac.userData.radarBar.rotation.y += 0.06;
        });

        const activeEnemyJets = enemies.filter(e => !e.userData.falling).length;
        enemyJetEmergencyTimer++;
        if (activeEnemyJets < 8 && enemyJetEmergencyTimer > 180) {
            enemyJetEmergencyTimer = 0;
            const activeEnemyCs = carriers.filter(c => !c.userData.sinking);
            if (activeEnemyCs.length > 0) {
                const randomCarrier = activeEnemyCs[Math.floor(Math.random() * activeEnemyCs.length)];
                launchJetFromCarrier(randomCarrier, Math.floor(Math.random() * 6));
            }
        }

        let landedCarrier = null;
        if (justTookOffCooldown === 0) {
            for (const ac of alliedCarriers) {
                if (ac.userData.sinking) continue;
                const localPos = playerShip.position.clone().applyMatrix4(ac.matrixWorld.clone().invert());
                const deckTopY = 9.8 * CARRIER_SCALE;
                if (Math.abs(localPos.x) < 19 * CARRIER_SCALE && Math.abs(localPos.z) < 66 * CARRIER_SCALE &&
                    localPos.y >= deckTopY - 2 && localPos.y <= deckTopY + 12) {
                    landedCarrier = ac;
                    break;
                }
            }
        }

        if (landedCarrier) {
            if (!isRestingOnCarrier) {
                isRestingOnCarrier = true;
                carrierControlMode = true;
                carrierStation = 'none';
                activeCarrier = landedCarrier;
                deckLookYaw = 0;
                deckLookPitch = 0.06;
                shipSpeed = 0;
                cockpitInterior.visible = false;
                updateCarrierTagUI();
            }

            if (playerHP < 100) {
                playerHP = Math.min(100, playerHP + 0.5);
                hpBarFill.style.width = playerHP + '%';
                if (playerHP >= 40) hpBarFill.style.backgroundColor = '#00ff88';
            }

            if (activeCarrier && activeCarrier.userData.sinking) {
                carrierControlMode = false;
                carrierStation = 'none';
                isRestingOnCarrier = false;
                respawnOnAnotherCarrier();
            } else if (carrierControlMode) {
                let carrierSpeed = 0;
                if (keys['KeyW']) carrierSpeed = 5.8;
                if (keys['KeyS']) carrierSpeed = -3.8;
                if (keys['KeyA']) landedCarrier.rotation.y += 0.036;
                if (keys['KeyD']) landedCarrier.rotation.y -= 0.036;

                if (carrierSpeed !== 0) {
                    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(landedCarrier.quaternion).normalize();
                    const testPos = landedCarrier.position.clone().addScaledVector(forward, -carrierSpeed);
                    if (!checkCarrierCollisionAt(landedCarrier, testPos)) {
                        landedCarrier.translateZ(-carrierSpeed);
                    } else if (carrierSpeed < 0) {
                        landedCarrier.translateZ(-carrierSpeed);
                    }
                }

                const deckWorldPos = new THREE.Vector3(0, 11.4 * CARRIER_SCALE, 22 * CARRIER_SCALE).applyMatrix4(landedCarrier.matrixWorld);
                playerShip.position.copy(deckWorldPos);
                yaw = landedCarrier.rotation.y;
                pitch = 0;
                roll = 0;
                playerShip.rotation.set(0, yaw, 0);
                shipSpeed = carrierSpeed * 2.4;

                if (carrierStation === 'guns') {
                    camera.updateMatrixWorld(true);
                    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
                    landedCarrier.userData.turrets.forEach(t => {
                        aimTurretAtWorldDir(t, camForward, landedCarrier);
                    });

                    if (isMouseDown) {
                        const tNow = performance.now();
                        if (tNow - lastTurretBurstTime > 110) {
                            lastTurretBurstTime = tNow;
                            const aimPoint = camera.position.clone().addScaledVector(camForward, 600);
                            landedCarrier.userData.turrets.forEach(t => {
                                fireTurretBurst(landedCarrier, t, aimPoint, true);
                            });
                        }
                    }
                } else if (carrierStation === 'missile') {
                    camera.updateMatrixWorld(true);
                    const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
                    const launcher = landedCarrier.userData.frontLauncher;
                    if (launcher && launcher.userData.pivot) {
                        const localDir = camForward.clone().transformDirection(landedCarrier.matrixWorld.clone().invert()).normalize();
                        launcher.rotation.y = Math.atan2(-localDir.x, -localDir.z);
                        const horizDist = Math.hypot(localDir.x, localDir.z);
                        const elev = Math.atan2(localDir.y, Math.max(0.001, horizDist));
                        launcher.userData.pivot.rotation.x = THREE.MathUtils.clamp(elev, -0.2, 0.75);
                    }
                }
            } else {
                const deckY = landedCarrier.position.y + 11.4 * CARRIER_SCALE;
                playerShip.position.y = deckY;
                pitch = 0.02;
                roll = 0;
                playerShip.rotation.set(pitch, yaw, roll);
            }
        } else {
            if (isRestingOnCarrier) {
                isRestingOnCarrier = false;
                carrierControlMode = false;
                carrierStation = 'none';
                cockpitInterior.visible = isFirstPerson;
                updateCarrierTagUI();
            }

            shipSpeed = FIXED_PLANE_SPEED;

            if (isPointerLocked) { mouseX *= 0.94; mouseY *= 0.94; }

            let targetKeyTurn = 0;
            if (keys['KeyA']) targetKeyTurn += 1;
            if (keys['KeyD']) targetKeyTurn -= 1;
            keyTurnSmooth += (targetKeyTurn - keyTurnSmooth) * 0.065;

            let targetKeyPitch = 0;
            if (keys['KeyW']) targetKeyPitch += 0.35;
            if (keys['KeyS']) targetKeyPitch -= 0.35;

            const yawRate = (-mouseX * 0.017) + (keyTurnSmooth * 0.017);
            const targetRoll = (-mouseX * 0.45) + (keyTurnSmooth * 0.85);
            yaw += yawRate;
            const targetPitch = THREE.MathUtils.clamp(-mouseY * 0.55 + targetKeyPitch, -0.65, 0.65);
            pitch += (targetPitch - pitch) * 0.08;
            roll += (targetRoll - roll) * 0.08;

            playerShip.rotation.set(pitch, yaw, roll);
            stickGrip.rotation.z = roll * 0.35;
            stickGrip.rotation.x = pitch * 0.35;

            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(playerShip.quaternion).normalize();
            playerShip.position.addScaledVector(forward, shipSpeed);

            const colPlayer = checkAircraftCollisions(playerShip.position, 3.0, true);
            if (colPlayer) {
                spawnExplosion(playerShip.position, 0xff6600, 2.5);
                respawnOnAnotherCarrier();
            } else if (playerShip.position.y < WATER_LEVEL + 18) {
                playerShip.position.y = WATER_LEVEL + 18;
                pitch = Math.max(pitch, 0.05);
            }
        }

        speedVal.textContent = Math.round(shipSpeed * 850);
        altVal.textContent = Math.max(10, Math.round((playerShip.position.y - WATER_LEVEL) * 10));

        const flameScale = (shipSpeed / 1.1) * (0.85 + Math.random() * 0.3);
        leftFlame.scale.set(1, 1, flameScale);
        rightFlame.scale.set(1, 1, flameScale);

        waterMesh.position.x = playerShip.position.x;
        waterMesh.position.z = playerShip.position.z;
        terrainTexture.offset.x = -playerShip.position.x * 0.00015;
        terrainTexture.offset.y = playerShip.position.z * 0.00015;

        if (isMouseDown && !carrierControlMode) firePlayerCannons();

        // ==== ZOOM AL APUNTAR CON MISIL ====
        const baseFov = isFirstPerson ? BASE_FOV_FIRST : BASE_FOV_THIRD;
        const desiredFov = (isRightMouseDown && !carrierControlMode) ? ZOOM_FOV : baseFov;
        camera.fov += (desiredFov - camera.fov) * 0.12;
        camera.updateProjectionMatrix();

        // ==== ACTUALIZAR INDICADOR DE G ====
        const gForce = 1 + (Math.abs(pitch) * 2.5 + Math.abs(roll) * 2.0);
        updateGForceTexture(gForce);

        // ==== CÁMARAS ====
        if (carrierControlMode && activeCarrier) {
            const lookEuler = new THREE.Euler(deckLookPitch, activeCarrier.rotation.y + Math.PI + deckLookYaw, 0, 'YXZ');
            const lookQuat = new THREE.Quaternion().setFromEuler(lookEuler);

            if (carrierStation === 'guns') {
                const turret = activeCarrier.userData.turrets[0];
                if (turret) {
                    activeCarrier.updateMatrixWorld(true);
                    turret.updateMatrixWorld(true);
                    const localCamPos = new THREE.Vector3(0, 5.5, 9.0);
                    const finalCamPos = localCamPos.applyMatrix4(turret.matrixWorld);
                    camera.position.lerp(finalCamPos, 0.35);
                    camera.quaternion.slerp(lookQuat, 0.35);
                }
            } else if (carrierStation === 'missile') {
                const launcher = activeCarrier.userData.frontLauncher;
                if (launcher) {
                    activeCarrier.updateMatrixWorld(true);
                    launcher.updateMatrixWorld(true);
                    const localCamPos = new THREE.Vector3(0, 7.5, -10.5);
                    const finalCamPos = localCamPos.applyMatrix4(launcher.matrixWorld);
                    camera.position.lerp(finalCamPos, 0.35);
                    camera.quaternion.slerp(lookQuat, 0.35);
                }
            } else {
                const bowPos = new THREE.Vector3(0, 20, -85 * CARRIER_SCALE).applyMatrix4(activeCarrier.matrixWorld);
                camera.position.lerp(bowPos, 0.25);
                camera.quaternion.slerp(lookQuat, 0.25);
            }
        } else if (isFirstPerson) {
            const cockpitCamPos = new THREE.Vector3(0, 0.51, -0.96).applyMatrix4(playerShip.matrixWorld);
            camera.position.copy(cockpitCamPos);
            camera.quaternion.copy(playerShip.quaternion);
        } else {
            const chaseOffset = new THREE.Vector3(0, 2.2, 8.6).applyMatrix4(playerShip.matrixWorld);
            camera.position.lerp(chaseOffset, 0.2);
            const lookTarget = new THREE.Vector3(0, 0.2, -16).applyMatrix4(playerShip.matrixWorld);
            camera.lookAt(lookTarget);
        }

        updateCrosshairTargetLock();

        // --- PORTAAVIONES ENEMIGOS ---
        for (let cIdx = carriers.length - 1; cIdx >= 0; cIdx--) {
            const carrier = carriers[cIdx];
            if (carrier.userData.radarBar) carrier.userData.radarBar.rotation.y += 0.06;

            if (carrier.userData.sinking) {
                carrier.userData.sinkTimer++;
                carrier.position.y -= 0.09;
                carrier.rotation.z += 0.0018;
                carrier.rotation.x += 0.0012;
                if (carrier.userData.sinkTimer % 8 === 0) {
                    spawnExplosion(carrier.position.clone().add(new THREE.Vector3(
                        (Math.random() - 0.5) * 18, 10, (Math.random() - 0.5) * 60)), 0xff5500, 1.4);
                }
                if (carrier.userData.sinkTimer > 150) {
                    earthGameGroup.remove(carrier);
                    carriers.splice(cIdx, 1);
                }
                continue;
            }

            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(carrier.quaternion).normalize();
            const testPos = carrier.position.clone().addScaledVector(forward, 2.08);
            if (!checkCarrierCollisionAt(carrier, testPos)) {
                carrier.translateZ(-2.08);
            }

            carrier.userData.activeWaveJets = carrier.userData.activeWaveJets.filter(j => enemies.includes(j) && !j.userData.falling);

            if (!carrier.userData.waveActive) {
                carrier.userData.waveActive = true;
                carrier.userData.spawnedInWave = 0;
                carrier.userData.spawnTimer = 20;
            } else if (carrier.userData.spawnedInWave < 6) {
                carrier.userData.spawnTimer--;
                if (carrier.userData.spawnTimer <= 0) {
                    launchJetFromCarrier(carrier, carrier.userData.spawnedInWave);
                    carrier.userData.spawnedInWave++;
                    carrier.userData.spawnTimer = 24;
                }
            } else if (carrier.userData.activeWaveJets.length === 0) {
                carrier.userData.waveActive = false;
                carrier.userData.spawnedInWave = 0;
            }

            carrier.userData.turretCooldown = (carrier.userData.turretCooldown || 0) - 1;
            if (carrier.userData.turretCooldown <= 0) {
                let targetAllyCarrier = null;
                let bestD = 900;
                for (const ac of alliedCarriers) {
                    if (ac.userData.sinking) continue;
                    const d = carrier.position.distanceTo(ac.position);
                    if (d < bestD) { bestD = d; targetAllyCarrier = ac; }
                }
                if (targetAllyCarrier) {
                    const launcher = carrier.userData.frontLauncher;
                    carrier.updateMatrixWorld(true);
                    launcher.userData.tip.updateMatrixWorld(true);
                    const startPos = new THREE.Vector3();
                    launcher.userData.tip.getWorldPosition(startPos);
                    const missile = new THREE.Group();
                    const body = new THREE.Mesh(missileBodyGeo, missileBodyMat);
                    const nose = new THREE.Mesh(missileNoseGeo, missileTipMat);
                    nose.position.z = -1.85;
                    const exhaust = new THREE.Mesh(
                        new THREE.ConeGeometry(0.2, 1.5, 8).rotateX(Math.PI / 2),
                        new THREE.MeshBasicMaterial({ color: 0xff9900 })
                    );
                    exhaust.position.z = 2.2;
                    missile.add(body, nose, exhaust);
                    missile.position.copy(startPos);
                    const targetPos = targetAllyCarrier.position.clone().add(new THREE.Vector3(0, 10, 0));
                    const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
                    missile.lookAt(startPos.clone().add(dir));
                    missile.userData = {
                        velocity: dir.multiplyScalar(4.5),
                        life: 260,
                        fromCarrier: carrier,
                        target: targetAllyCarrier
                    };
                    earthGameGroup.add(missile);
                    carrierMissilesEnemy.push(missile);
                    carrier.userData.turretCooldown = 160 + Math.random() * 80;
                }
            }
        }

        // --- PORTAAVIONES ALIADOS ---
        for (let acIdx = alliedCarriers.length - 1; acIdx >= 0; acIdx--) {
            const ac = alliedCarriers[acIdx];
            if (ac.userData.radarBar) ac.userData.radarBar.rotation.y += 0.06;

            if (ac.userData.sinking) {
                ac.userData.sinkTimer++;
                ac.position.y -= 0.09;
                ac.rotation.z += 0.0018;
                ac.rotation.x += 0.0012;
                if (ac.userData.sinkTimer % 10 === 0) {
                    spawnExplosion(ac.position.clone().add(new THREE.Vector3(
                        (Math.random() - 0.5) * 18, 10, (Math.random() - 0.5) * 60)), 0x38bdf8, 1.4);
                }
                if (ac.userData.sinkTimer > 150) {
                    earthGameGroup.remove(ac);
                    alliedCarriers.splice(acIdx, 1);
                }
                continue;
            }

            if (destinationPoint && !(ac === activeCarrier && carrierControlMode)) {
                const toDest = new THREE.Vector3().subVectors(destinationPoint, ac.position);
                toDest.y = 0;
                const distDest = toDest.length();
                if (distDest > 60) {
                    toDest.normalize();
                    const targetYaw = Math.atan2(toDest.x, toDest.z);
                    let deltaYaw = targetYaw - ac.rotation.y;
                    while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
                    while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
                    ac.rotation.y += THREE.MathUtils.clamp(deltaYaw, -0.02, 0.02);
                    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(ac.quaternion).normalize();
                    const testPos = ac.position.clone().addScaledVector(forward, 2.08);
                    if (!checkCarrierCollisionAt(ac, testPos)) {
                        ac.translateZ(-2.08);
                    }
                }
            } else if (ac !== activeCarrier || !carrierControlMode) {
                const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(ac.quaternion).normalize();
                const testPos = ac.position.clone().addScaledVector(forward, 2.08);
                if (!checkCarrierCollisionAt(ac, testPos)) {
                    ac.translateZ(-2.08);
                }
            }

            if (ac === activeCarrier && carrierControlMode) continue;

            ac.userData.turretCooldown = (ac.userData.turretCooldown || 0) - 1;
            if (ac.userData.turretCooldown <= 0) {
                let nearestEnemy = null;
                let bestD = 450;
                for (const e of enemies) {
                    if (e.userData.falling) continue;
                    const d = ac.position.distanceTo(e.position);
                    if (d < bestD) { bestD = d; nearestEnemy = e; }
                }
                if (nearestEnemy) {
                    ac.userData.turrets.forEach(t => {
                        aimTurretAt(t, nearestEnemy.position, ac);
                        fireTurretBurst(ac, t, nearestEnemy.position, false);
                    });
                    ac.userData.turretCooldown = 70 + Math.random() * 30;
                }
            }

            ac.userData.missileCooldown = (ac.userData.missileCooldown || 0) - 1;
            if (ac.userData.missileCooldown <= 0) {
                let missileTarget = null;
                let bestMissileD = 700;
                for (const c of carriers) {
                    if (c.userData.sinking) continue;
                    const d = ac.position.distanceTo(c.position);
                    if (d < bestMissileD) { bestMissileD = d; missileTarget = c; }
                }
                if (!missileTarget) {
                    for (const e of enemies) {
                        if (e.userData.falling) continue;
                        const d = ac.position.distanceTo(e.position);
                        if (d < bestMissileD) { bestMissileD = d; missileTarget = e; }
                    }
                }
                if (missileTarget) {
                    const targetPos = missileTarget.position.clone().add(new THREE.Vector3(0, 10, 0));
                    fireCarrierMissile(ac, targetPos);
                    ac.userData.missileCooldown = 480 + Math.random() * 240;
                }
            }
        }

        // --- ALIADOS ---
        for (let aIdx = allies.length - 1; aIdx >= 0; aIdx--) {
            const ally = allies[aIdx];

            if (ally.userData.falling) {
                ally.userData.fallVy -= 0.018;
                ally.position.y += ally.userData.fallVy;
                ally.rotation.z += 0.06;
                ally.rotation.x += 0.025;
                ally.userData.fireTail.scale.setScalar(0.85 + Math.random() * 0.4);
                if (ally.position.y <= WATER_LEVEL + 2) {
                    spawnExplosion(ally.position, 0xff3300, 2.2);
                    earthGameGroup.remove(ally);
                    allies.splice(aIdx, 1);
                }
                continue;
            }

            if (ally.userData.landing) {
                const targetCarrier = ally.userData.assignedCarrier || activeCarrier;
                if (!targetCarrier || targetCarrier.userData.sinking) {
                    ally.userData.landing = false;
                    continue;
                }
                const padOffset = new THREE.Vector3((aIdx - 1) * 8, 11.4 * CARRIER_SCALE, (aIdx - 1) * 14);
                const padWorld = padOffset.applyMatrix4(targetCarrier.matrixWorld);
                const toPad = new THREE.Vector3().subVectors(padWorld, ally.position);
                const distPad = toPad.length();
                if (distPad > 4) {
                    toPad.normalize();
                    const targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), toPad);
                    ally.quaternion.slerp(targetQuat, 0.08);
                    ally.translateZ(-Math.min(ally.userData.speed * 1.2, Math.max(0.45, distPad * 0.04)));
                } else {
                    ally.position.lerp(padWorld, 0.25);
                    ally.quaternion.slerp(targetCarrier.quaternion, 0.2);
                    ally.userData.landedOnCarrier = true;
                }
                continue;
            }

            applySeparation(ally, allies, 24, 0.05);
            applySeparation(ally, enemies, 26, 0.03);

            let targetEnemy = null;
            let bestDist = RADAR_RANGE;
            enemies.forEach(e => {
                if (e.userData.falling) return;
                const dFromPlayer = playerShip.position.distanceTo(e.position);
                if (dFromPlayer <= RADAR_RANGE) {
                    const dFromAlly = ally.position.distanceTo(e.position);
                    if (dFromAlly < bestDist) { bestDist = dFromAlly; targetEnemy = e; }
                }
            });

            if (targetEnemy) {
                const aimPoint = targetEnemy.position.clone().add(targetEnemy.userData.separation.clone().multiplyScalar(0.4));
                const dir = new THREE.Vector3().subVectors(aimPoint, ally.position).normalize();
                const targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
                ally.quaternion.slerp(targetQuat, 0.045);
                ally.translateZ(-ally.userData.speed);

                ally.userData.fireCooldown--;
                if (ally.userData.fireCooldown <= 0 && bestDist < 340) {
                    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(ally.quaternion);
                    const toTarget = new THREE.Vector3().subVectors(targetEnemy.position, ally.position).normalize();
                    const dot = forward.dot(toTarget);
                    if (dot > 0.93) {
                        const b = new THREE.Mesh(bulletGeo, allyBulletMat);
                        b.position.copy(ally.position);
                        const dirShot = toTarget.clone();
                        dirShot.x += (Math.random() - 0.5) * 0.06;
                        dirShot.y += (Math.random() - 0.5) * 0.06;
                        dirShot.z += (Math.random() - 0.5) * 0.06;
                        dirShot.normalize();
                        b.lookAt(b.position.clone().add(dirShot));
                        b.userData = { velocity: dirShot.multiplyScalar(9.0), life: 85, fromAlly: true };
                        earthGameGroup.add(b);
                        playerBullets.push(b);
                    }
                    ally.userData.fireCooldown = 35 + Math.random() * 20;
                }
            } else {
                const leaderTarget = ally.userData.formationOffset.clone().applyMatrix4(playerShip.matrixWorld);
                ally.userData.wobblePhase += 0.03;
                const wobble = new THREE.Vector3(
                    Math.sin(ally.userData.wobblePhase) * ally.userData.wobbleAmp,
                    Math.cos(ally.userData.wobblePhase * 1.3) * ally.userData.wobbleAmp * 0.5,
                    Math.cos(ally.userData.wobblePhase) * ally.userData.wobbleAmp
                );
                leaderTarget.add(wobble);
                const toLeader = new THREE.Vector3().subVectors(leaderTarget, ally.position);
                const distLeader = toLeader.length();
                if (distLeader > 2) {
                    toLeader.normalize();
                    const targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), toLeader);
                    ally.quaternion.slerp(targetQuat, 0.05);
                    ally.translateZ(-Math.max(ally.userData.speed, shipSpeed * 1.15));
                } else {
                    ally.quaternion.slerp(playerShip.quaternion, 0.06);
                }
            }

            const colA = checkAircraftCollisions(ally.position, 2.5, true);
            if (colA === 'terrain') {
                spawnExplosion(ally.position, 0xff6600, 2.0);
                startAllyFallAnimation(ally);
            }
        }

        // --- BALAS JUGADOR Y ALIADOS ---
        for (let i = playerBullets.length - 1; i >= 0; i--) {
            const b = playerBullets[i];
            b.position.add(b.userData.velocity);
            b.userData.life--;
            let hit = false;

            const canDamageCarrier = !b.userData.fromAlly && (!b.userData.fromCarrier || b.userData.countPlayerKill);
            if (canDamageCarrier) {
                for (let cIdx = 0; cIdx < carriers.length; cIdx++) {
                    const c = carriers[cIdx];
                    if (c.userData.sinking) continue;
                    if (b.position.distanceTo(c.position.clone().add(new THREE.Vector3(0, 9, 0))) < 30) {
                        hit = true;
                        c.userData.hp--;
                        spawnExplosion(b.position, 0xffaa00, 0.8);
                        if (c.userData.hp <= 0) startCarrierSinkAnimation(c);
                        break;
                    }
                }
            }

            if (!hit) {
                for (let j = enemies.length - 1; j >= 0; j--) {
                    const enemy = enemies[j];
                    if (enemy.userData.falling) continue;
                    if (b.position.distanceTo(enemy.position) < 5.2) {
                        hit = true;
                        enemy.userData.hp--;
                        spawnExplosion(b.position, b.userData.fromAlly ? 0x38bdf8 : 0xffcc00, 0.7);
                        if (enemy.userData.hp <= 0) startEnemyFallAnimation(enemy, !b.userData.fromAlly && (!b.userData.fromCarrier || b.userData.countPlayerKill));
                        break;
                    }
                }
            }

            if (hit || b.userData.life <= 0) {
                earthGameGroup.remove(b);
                playerBullets.splice(i, 1);
            }
        }

        // --- MISILES ---
        for (let i = heavyMissiles.length - 1; i >= 0; i--) {
            const m = heavyMissiles[i];
            m.position.add(m.userData.velocity);
            m.userData.life--;
            if (m.userData.life % 2 === 0) spawnExplosion(m.position, 0xdddddd, 0.45);
            let detonated = false;

            for (let j = enemies.length - 1; j >= 0; j--) {
                const enemy = enemies[j];
                if (enemy.userData.falling) continue;
                if (m.position.distanceTo(enemy.position) < 10.5) {
                    detonated = true;
                    if (m.userData.fromFrontLauncher) {
                        triggerBlastRadiusAt(enemy.position, 3, 115, true);
                    } else {
                        spawnExplosion(enemy.position, 0xff4400, 1.9);
                        startEnemyFallAnimation(enemy, !m.userData.fromCarrier);
                    }
                    break;
                }
            }
            if (!detonated) {
                for (let cIdx = 0; cIdx < carriers.length; cIdx++) {
                    const c = carriers[cIdx];
                    if (c.userData.sinking) continue;
                    if (m.position.distanceTo(c.position.clone().add(new THREE.Vector3(0, 9, 0))) < 35) {
                        detonated = true;
                        if (m.userData.fromFrontLauncher) {
                            triggerBlastRadiusAt(c.position.clone().add(new THREE.Vector3(0, 10, 0)), 3, 125, true);
                        } else {
                            c.userData.hp -= 8;
                            spawnExplosion(m.position, 0xff6600, 2.4);
                            if (c.userData.hp <= 0) startCarrierSinkAnimation(c);
                        }
                        break;
                    }
                }
            }
            if (detonated || m.userData.life <= 0) {
                if (!detonated) spawnExplosion(m.position, 0xff7700, 1.5);
                earthGameGroup.remove(m);
                heavyMissiles.splice(i, 1);
            }
        }

        // --- MISILES DE PORTAVIONES ENEMIGOS ---
        for (let i = carrierMissilesEnemy.length - 1; i >= 0; i--) {
            const m = carrierMissilesEnemy[i];
            m.position.add(m.userData.velocity);
            m.userData.life--;
            if (m.userData.life % 3 === 0) spawnExplosion(m.position, 0xaaaaaa, 0.4);

            const target = m.userData.target;
            let detonated = false;
            if (target && !target.userData.sinking) {
                if (m.position.distanceTo(target.position.clone().add(new THREE.Vector3(0, 10, 0))) < 45) {
                    detonated = true;
                    spawnExplosion(m.position, 0xff3300, 2.6);
                    target.userData.hp -= 12;
                    if (target.userData.hp <= 0) startAllyCarrierSinkAnimation(target);

                    if (target === activeCarrier && carrierControlMode) {
                        document.body.classList.add('hit-flash');
                        setTimeout(() => document.body.classList.remove('hit-flash'), 150);
                    }
                }
            }

            if (detonated || m.userData.life <= 0) {
                earthGameGroup.remove(m);
                carrierMissilesEnemy.splice(i, 1);
            }
        }

        // --- ENEMIGOS (jets) ---
        for (let j = enemies.length - 1; j >= 0; j--) {
            const enemy = enemies[j];

            if (enemy.userData.falling) {
                enemy.userData.fallVy -= 0.018;
                enemy.position.y += enemy.userData.fallVy;
                enemy.rotation.z += 0.06;
                enemy.rotation.x += 0.025;
                enemy.userData.fireTail.scale.setScalar(0.85 + Math.random() * 0.4);
                if (enemy.userData.fallVy < -0.6) spawnExplosion(enemy.position, 0xff5500, 0.8);
                if (enemy.position.y <= WATER_LEVEL + 2) {
                    spawnExplosion(enemy.position, 0xff3300, 2.4);
                    earthGameGroup.remove(enemy);
                    enemies.splice(j, 1);
                }
                continue;
            }

            applySeparation(enemy, enemies, 26, 0.05);

            let aimTarget = playerShip.position;
            let closestDist = enemy.position.distanceTo(playerShip.position);
            let targetIsCarrier = false;

            allies.forEach(ally => {
                if (ally.userData.falling) return;
                const dAlly = enemy.position.distanceTo(ally.position);
                if (dAlly < closestDist * 0.85) {
                    closestDist = dAlly;
                    aimTarget = ally.position;
                    targetIsCarrier = false;
                }
            });

            if (!targetIsCarrier) {
                let nearestAllyCarrier = null;
                let carrierDist = Infinity;
                for (const ac of alliedCarriers) {
                    if (ac.userData.sinking) continue;
                    const d = enemy.position.distanceTo(ac.position);
                    if (d < carrierDist) { carrierDist = d; nearestAllyCarrier = ac; }
                }
                if (nearestAllyCarrier && carrierDist < 700 && carrierDist < closestDist) {
                    aimTarget = nearestAllyCarrier.position.clone().add(new THREE.Vector3(0, 12, 0));
                    closestDist = carrierDist;
                    targetIsCarrier = true;
                }
            }

            enemy.userData.aimNoiseTimer--;
            if (enemy.userData.aimNoiseTimer <= 0) {
                enemy.userData.aimNoiseTimer = 90 + Math.random() * 90;
                enemy.userData.aimNoise.set(
                    (Math.random() - 0.5) * 0.4,
                    (Math.random() - 0.5) * 0.2,
                    (Math.random() - 0.5) * 0.4
                );
            }

            const aimPointWithNoise = aimTarget.clone().add(enemy.userData.aimNoise);
            const toTarget = new THREE.Vector3().subVectors(aimPointWithNoise, enemy.position).normalize();
            const targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), toTarget);
            enemy.quaternion.slerp(targetQuat, 0.03);
            enemy.translateZ(-enemy.userData.speed);

            enemy.userData.fireCooldown--;
            if (enemy.userData.fireCooldown <= 0 && closestDist < 450) {
                fireEnemyWeapon(enemy, aimTarget);
                enemy.userData.fireCooldown = 55 + Math.random() * 30;
            }

            const colE = checkAircraftCollisions(enemy.position, 2.5, false);
            if (colE) {
                spawnExplosion(enemy.position, 0xff6600, 2.0);
                startEnemyFallAnimation(enemy, false);
            }
        }

        // --- BALAS ENEMIGAS ---
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
            const eb = enemyBullets[i];
            eb.position.add(eb.userData.velocity);
            eb.userData.life--;
            let bulletConsumed = false;

            for (let aIdx = 0; aIdx < allies.length; aIdx++) {
                const ally = allies[aIdx];
                if (ally.userData.falling) continue;
                if (eb.position.distanceTo(ally.position) < 3.6) {
                    bulletConsumed = true;
                    ally.userData.hp--;
                    spawnExplosion(eb.position, 0xff5500, 0.7);
                    if (ally.userData.hp <= 0) startAllyFallAnimation(ally);
                    break;
                }
            }

            if (!bulletConsumed) {
                for (const ac of alliedCarriers) {
                    if (ac.userData.sinking) continue;
                    const local = eb.position.clone().applyMatrix4(ac.matrixWorld.clone().invert());
                    const he = ac.userData.halfExtents;
                    if (Math.abs(local.x) < he.x && Math.abs(local.z) < he.z &&
                        local.y > -he.y - 4 && local.y < he.y + 10) {
                        bulletConsumed = true;
                        ac.userData.hp -= 1;
                        spawnExplosion(eb.position, 0xff8800, 0.6);
                        if (ac.userData.hp <= 0) startAllyCarrierSinkAnimation(ac);
                        if (ac === activeCarrier && carrierControlMode) {
                            document.body.classList.add('hit-flash');
                            setTimeout(() => document.body.classList.remove('hit-flash'), 100);
                        }
                        break;
                    }
                }
            }

            if (!bulletConsumed && !isRestingOnCarrier && eb.position.distanceTo(playerShip.position) < 3.2) {
                bulletConsumed = true;
                playerHP = Math.max(0, playerHP - 12);
                hpBarFill.style.width = playerHP + '%';
                if (playerHP < 40) hpBarFill.style.backgroundColor = '#ff3b3b';
                document.body.classList.add('hit-flash');
                setTimeout(() => document.body.classList.remove('hit-flash'), 150);
                if (playerHP <= 0) respawnOnAnotherCarrier();
            }

            if (bulletConsumed || eb.userData.life <= 0) {
                earthGameGroup.remove(eb);
                enemyBullets.splice(i, 1);
            }
        }

        // --- EXPLOSIONES ---
        for (let i = explosions.length - 1; i >= 0; i--) {
            const exp = explosions[i];
            exp.userData.age++;
            const p = exp.geometry.attributes.position.array;
            for (let k = 0; k < exp.userData.vels.length; k++) {
                p[k * 3] += exp.userData.vels[k].x;
                p[k * 3 + 1] += exp.userData.vels[k].y;
                p[k * 3 + 2] += exp.userData.vels[k].z;
            }
            exp.geometry.attributes.position.needsUpdate = true;
            exp.material.opacity = 1 - (exp.userData.age / exp.userData.maxAge);
            if (exp.userData.age >= exp.userData.maxAge) {
                earthGameGroup.remove(exp);
                explosions.splice(i, 1);
            }
        }

        updateRadar();

        const activeEnemyCarriersNow = carriers.filter(c => !c.userData.sinking).length;
        if (activeEnemyCarriersNow === 0 && gameState === 'PLAYING') {
            gameState = 'VICTORY';
            showVictoryScreen();
        }
    }

    renderer.render(scene, camera);
}

function showVictoryScreen() {
    let victoryUI = document.getElementById('victory-ui');
    if (!victoryUI) {
        victoryUI = document.createElement('div');
        victoryUI.id = 'victory-ui';
        victoryUI.style.cssText = `
            position: fixed;
            inset: 0;
            z-index: 50;
            background: rgba(0, 10, 20, 0.85);
            display: flex;
            justify-content: center;
            align-items: center;
            flex-direction: column;
            gap: 20px;
        `;
        const title = document.createElement('h2');
        title.textContent = 'GUERRA GANADA';
        title.style.cssText = `
            font-family: 'Cinzel Decorative', 'Orbitron', sans-serif;
            font-size: clamp(2rem, 6vw, 4rem);
            color: #38bdf8;
            letter-spacing: 0.3em;
            text-shadow: 0 0 20px #38bdf8, 0 0 40px #0ea5e9;
        `;
        const btn = document.createElement('button');
        btn.textContent = 'SIGUIENTE NIVEL';
        btn.style.cssText = `
            background: rgba(0, 255, 136, 0.2);
            border: 1px solid #00ff88;
            color: #00ff88;
            padding: 12px 24px;
            font-family: 'Orbitron', sans-serif;
            font-size: 0.85rem;
            letter-spacing: 0.12em;
            cursor: pointer;
        `;
        btn.addEventListener('click', () => {
            victoryUI.remove();
            restartWar();
        });
        victoryUI.appendChild(title);
        victoryUI.appendChild(btn);
        document.body.appendChild(victoryUI);
    }
}

function restartWar() {
    for (const ac of alliedCarriers) earthGameGroup.remove(ac);
    for (const c of carriers) earthGameGroup.remove(c);
    for (const e of enemies) earthGameGroup.remove(e);
    for (const a of allies) earthGameGroup.remove(a);
    for (const b of playerBullets) earthGameGroup.remove(b);
    for (const m of heavyMissiles) earthGameGroup.remove(m);
    for (const eb of enemyBullets) earthGameGroup.remove(eb);
    for (const cm of carrierMissilesEnemy) earthGameGroup.remove(cm);
    for (const ex of explosions) earthGameGroup.remove(ex);
    if (destinationMarker) earthGameGroup.remove(destinationMarker);

    carriers.length = 0;
    alliedCarriers.length = 0;
    enemies.length = 0;
    allies.length = 0;
    playerBullets.length = 0;
    heavyMissiles.length = 0;
    enemyBullets.length = 0;
    carrierMissilesEnemy.length = 0;
    explosions.length = 0;
    destinationMarker = null;
    destinationPoint = null;

    playerHP = 100;
    score = 0;
    scoreEl.textContent = '0';
    hpBarFill.style.width = '100%';
    hpBarFill.style.backgroundColor = '#00ff88';
    playerShip.position.set(0, 75, 0);
    yaw = 0; pitch = 0; roll = 0;
    mouseX = 0; mouseY = 0;
    keyTurnSmooth = 0;
    shipSpeed = FIXED_PLANE_SPEED;
    isRestingOnCarrier = false;
    carrierControlMode = false;
    carrierStation = 'none';
    justTookOffCooldown = 0;

    reinforcementCallsLeft = MAX_REINFORCEMENT_CALLS;
    reinforcementCooldownStart = 0;

    for (let i = 0; i < 12; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        createAlliedCarrier((col - 1.5) * 260, 200 + row * 260, 0);
    }
    for (let i = 0; i < 15; i++) {
        const row = Math.floor(i / 5);
        const col = i % 5;
        createCarrierShip((col - 2) * 260, -600 - row * 260, Math.PI);
    }

    activeCarrier = alliedCarriers[0];
    enemyCarrierSpawnTimer = 0;
    allyCarrierSpawnTimer = 0;
    enemyJetEmergencyTimer = 0;
    gameState = 'PLAYING';
    lockCursor();
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
