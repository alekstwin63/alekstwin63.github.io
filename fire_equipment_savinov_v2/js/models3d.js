import * as THREE from "three";

function makeLabelTexture(bg, lines, width = 512, height = 384) {
  const cv = document.createElement("canvas");
  cv.width = width; cv.height = height;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#111827"; ctx.lineWidth = 10; ctx.strokeRect(10, 10, width - 20, height - 20);
  ctx.textAlign = "center";
  lines.forEach(([txt, y, size, color, bold]) => {
    ctx.fillStyle = color;
    ctx.font = `${bold ? "700" : "500"} ${size}px Arial, sans-serif`;
    ctx.fillText(txt, width / 2, y);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGaugeTexture() {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#f8fafc";
  ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
  // Red/Green/Red arc
  const arc = (a1, a2, col) => { ctx.beginPath(); ctx.strokeStyle = col; ctx.lineWidth = 22; ctx.arc(128, 128, 86, a1, a2); ctx.stroke(); };
  arc(Math.PI * 0.78, Math.PI * 1.25, "#dc2626");
  arc(Math.PI * 1.25, Math.PI * 1.78, "#16a34a");
  arc(Math.PI * 1.78, Math.PI * 2.22, "#dc2626");
  // Needle
  ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 46); ctx.stroke();
  ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.arc(128, 128, 12, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFireModel(type, hexColor = "#c8282b", wireframe = false) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: hexColor, roughness: 0.28, metalness: 0.18, clearcoat: 0.85, clearcoatRoughness: 0.15, wireframe });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.42, metalness: 0.75, wireframe });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a843, roughness: 0.28, metalness: 0.88, wireframe });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.16, metalness: 0.92, wireframe });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.92, metalness: 0.05, wireframe });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe2f1ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.36, clearcoat: 1, wireframe });

  if (type === "extinguisher") {
    // Rounded pressure vessel using LatheGeometry
    const pts = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.46, 0.0), new THREE.Vector2(0.5, 0.06),
      new THREE.Vector2(0.5, 1.48), new THREE.Vector2(0.46, 1.66), new THREE.Vector2(0.32, 1.82),
      new THREE.Vector2(0.16, 1.9), new THREE.Vector2(0.16, 2.02), new THREE.Vector2(0.0, 2.02)
    ];
    const tank = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), paint);
    tank.castShadow = true;
    group.add(tank);

    // Rolled bottom ring
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 12, 36), darkMetal);
    base.rotation.x = Math.PI / 2; base.position.y = 0.045;
    group.add(base);

    // GOST Label wrap
    const labelTex = makeLabelTexture("#ffffff", [
      ["ОГНЕТУШИТЕЛЬ", 72, 42, "#dc2626", true],
      ["ОП-5 (з) ABCE", 132, 54, "#0f172a", true],
      ["ГОСТ Р 51057-2001", 198, 28, "#334155", false],
      ["1. Выдернуть чеку", 252, 26, "#0f172a", false],
      ["2. Направить раструб", 292, 26, "#0f172a", false],
      ["3. Нажать рычаг", 332, 26, "#0f172a", false]
    ]);
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.504, 0.504, 0.84, 32, 1, true, -0.95, 1.9),
      new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.45, metalness: 0.05 })
    );
    label.position.y = 0.88;
    group.add(label);

    // Brass valve assembly
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.28, 20), brass);
    valve.position.y = 2.08;
    group.add(valve);

    // Pressure gauge
    const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 20), chrome);
    gaugeBody.rotation.x = Math.PI / 2; gaugeBody.position.set(0, 2.1, 0.16);
    const gaugeFace = new THREE.Mesh(new THREE.CircleGeometry(0.095, 24), new THREE.MeshStandardMaterial({ map: makeGaugeTexture() }));
    gaugeFace.position.set(0, 2.1, 0.193);
    group.add(gaugeBody, gaugeFace);

    // Trigger handles + pin
    const handleBottom = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.09), darkMetal);
    handleBottom.position.set(0.24, 2.16, 0); handleBottom.rotation.z = -0.18;
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.05, 0.09), paint);
    handleTop.position.set(0.22, 2.28, 0); handleTop.rotation.z = 0.16;
    const pin = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20), chrome);
    pin.position.set(-0.08, 2.2, 0.08);
    group.add(handleBottom, handleTop, pin);

    // Curved hose + conical nozzle
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 2.08, 0),
      new THREE.Vector3(-0.48, 1.98, 0.06),
      new THREE.Vector3(-0.62, 1.48, 0.12),
      new THREE.Vector3(-0.56, 0.92, 0.18),
      new THREE.Vector3(-0.46, 0.65, 0.28)
    ]);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 28, 0.042, 12, false), rubber);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.11, 0.28, 18), rubber);
    nozzle.position.set(-0.44, 0.56, 0.31); nozzle.rotation.x = 0.25; nozzle.rotation.z = 0.28;
    group.add(hose, nozzle);

    group.position.y = -1.1;
  } else if (type === "detector") {
    const abs = new THREE.MeshPhysicalMaterial({ color: hexColor, roughness: 0.38, metalness: 0.04, clearcoat: 0.3, wireframe });
    const basePts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.95, 0), new THREE.Vector2(0.95, 0.16), new THREE.Vector2(0.76, 0.32), new THREE.Vector2(0.68, 0.48), new THREE.Vector2(0.45, 0.55), new THREE.Vector2(0, 0.55)];
    const body = new THREE.Mesh(new THREE.LatheGeometry(basePts, 48), abs);
    group.add(body);
    // Radial smoke chamber ribs
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.12), abs);
      rib.position.set(Math.cos(a) * 0.72, 0.26, Math.sin(a) * 0.72);
      rib.rotation.y = -a;
      group.add(rib);
    }
    const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 32), darkMetal);
    chamber.position.y = 0.25;
    group.add(chamber);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 2.2 }));
    led.position.set(0.56, 0.45, 0.24);
    led.userData.pulse = true;
    group.add(led);
    group.position.y = -0.25;
    group.rotation.x = 0.35;
  } else if (type === "cabinet") {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.9, 0.62), paint);
    group.add(shell);
    const interior = new THREE.Mesh(new THREE.BoxGeometry(1.26, 1.72, 0.48), darkMetal);
    interior.position.z = 0.09;
    group.add(interior);
    // Coiled fire hose inside
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
    for (let i = 0; i < 3; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32 - i * 0.07, 0.055, 10, 28), hoseMat);
      coil.position.set(-0.22, 0.18, 0.22);
      group.add(coil);
    }
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 14), brass);
    nozzle.position.set(-0.22, -0.35, 0.25);
    group.add(nozzle);
    // Mini extinguisher inside
    const mini = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.68, 18), paint);
    mini.position.set(0.35, -0.28, 0.22);
    group.add(mini);
    // Frame + Glass door
    const topF = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.06), paint); topF.position.set(0, 0.87, 0.32);
    const botF = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.06), paint); botF.position.set(0, -0.87, 0.32);
    const lF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.88, 0.06), paint); lF.position.set(-0.64, 0, 0.32);
    const rF = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.88, 0.06), paint); rF.position.set(0.64, 0, 0.32);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.6), glass);
    doorGlass.position.set(0, 0, 0.34);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.09), chrome);
    handle.position.set(0.56, 0, 0.37);
    group.add(topF, botF, lF, rF, doorGlass, handle);
  } else if (type === "panel") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.32, 0.42), new THREE.MeshStandardMaterial({ color: hexColor, roughness: 0.42, metalness: 0.35, wireframe }));
    group.add(body);
    const lcdTex = makeLabelTexture("#0f2942", [
      ["ППКОП СИГНАЛ-8", 85, 40, "#38bdf8", true],
      ["ШЛЕЙФЫ 1-8: НОРМА", 175, 36, "#4ade80", true],
      ["АКБ: 12.6 В · СЕТЬ 220 В", 255, 28, "#e2e8f0", false]
    ], 512, 320);
    const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.56), new THREE.MeshStandardMaterial({ map: lcdTex, emissive: 0x0a2540, emissiveIntensity: 0.6 }));
    lcd.position.set(-0.28, 0.14, 0.215);
    group.add(lcd);
    // 8 LEDs
    for (let i = 0; i < 8; i++) {
      const col = i === 0 ? 0x22c55e : (i === 3 ? 0xf59e0b : 0x16a34a);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.5 }));
      led.position.set(-0.68 + i * 0.19, 0.52, 0.22);
      group.add(led);
    }
    // Keypad
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), darkMetal);
      key.position.set(0.36 + c * 0.16, 0.22 - r * 0.16, 0.22);
      group.add(key);
    }
    const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 16), chrome);
    lock.rotation.x = Math.PI / 2; lock.position.set(0.52, -0.4, 0.22);
    group.add(lock);
  } else if (type === "siren") {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.15, 0.28), darkMetal);
    group.add(base);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.36, 0.08), new THREE.MeshStandardMaterial({
      map: makeLabelTexture("#dc2626", [["ПОЖАР", 230, 170, "#ffffff", true]], 512, 320)
    }));
    frame.position.set(0, 0.35, 0.16);
    group.add(frame);
    const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9, roughness: 0.15, transparent: true, opacity: 0.85, clearcoat: 1, wireframe });
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.42, 28), domeMat);
    dome.rotation.x = Math.PI / 2; dome.position.set(-0.28, -0.18, 0.32);
    dome.userData.pulse = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    cap.rotation.x = Math.PI / 2; cap.position.set(-0.28, -0.18, 0.52);
    // Acoustic speaker grille
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 24), chrome);
    spk.rotation.x = Math.PI / 2; spk.position.set(0.36, -0.18, 0.18);
    group.add(dome, cap, spk);
  } else if (type === "sprinkler") {
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.48, 20), brass);
    thread.position.y = 0.78;
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.18, 6), brass);
    hex.position.y = 0.48;
    const armL = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.24, 0.46, 0), new THREE.Vector3(-0.34, 0.02, 0), new THREE.Vector3(-0.1, -0.45, 0)]), 20, 0.042, 10, false), brass);
    const armR = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.24, 0.46, 0), new THREE.Vector3(0.34, 0.02, 0), new THREE.Vector3(0.1, -0.45, 0)]), 20, 0.042, 10, false), brass);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.58, 16), new THREE.MeshPhysicalMaterial({ color: 0xff2222, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1 }));
    bulb.position.y = 0.02;
    const defl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.06, 16), brass);
    defl.position.y = -0.5;
    group.add(thread, hex, armL, armR, bulb, defl);
  } else {
    // Fire shield ЩП-З
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.4, 0.2), paint);
    group.add(back);
    const crowbar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.15, 12), darkMetal); crowbar.position.set(-0.68, 0, 0.14);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 12), new THREE.MeshStandardMaterial({ color: 0xd4a373 })); pole.position.set(-0.32, 0, 0.14);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.04), darkMetal); blade.position.set(0.08, -0.35, 0.14);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xd4a373 })); handle.position.set(0.08, 0.22, 0.14);
    const bucket = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.42, 18), paint); bucket.rotation.x = Math.PI; bucket.position.set(0.58, 0.08, 0.24);
    group.add(crowbar, pole, blade, handle, bucket);
  }

  return group;
}

export function createStudioLights(scene, preset = "studio") {
  const existing = [];
  scene.traverse((o) => { if (o.isLight) existing.push(o); });
  existing.forEach((l) => scene.remove(l));

  const keyCol = preset === "warm" ? 0xffe4c4 : preset === "cool" ? 0xdbeafe : 0xffffff;
  const fillCol = preset === "warm" ? 0xfed7aa : preset === "cool" ? 0x93c5fd : 0xcbd5e1;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.15);
  const key = new THREE.DirectionalLight(keyCol, 2.2);
  key.position.set(4, 6, 5);
  key.castShadow = true;
  const rim = new THREE.DirectionalLight(fillCol, 1.1);
  rim.position.set(-4, 3, -4);
  const amb = new THREE.AmbientLight(0xffffff, 0.38);
  scene.add(hemi, key, rim, amb);
}
