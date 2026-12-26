import * as THREE from 'three';

/**
 * HORIZON ZERO DAWN "FOCUS" HOLOGRAPHIC PULSE SCANNER ([TAB])
 *  - Expanding 3D wireframe cyan/gold hex-scan wave sweeping 0 -> 95m across the world
 *  - Floating holographic diamond weak-point beacons over outlaws & key landmarks
 *  - Crisp sonar sweep pulse callback for HUD & shader accent!
 */
export function createFocusScanner(scene) {
  const uniforms = {
    uProgress: { value: 0 },
    uOpacity: { value: 0 },
    uColor: { value: new THREE.Color(0x28e6ff) },
  };

  const sphereGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const scanMat = new THREE.ShaderMaterial({
    uniforms,
    wireframe: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 vNormal;
      void main() {
        vNormal = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      uniform vec3 uColor;
      void main() {
        if (uOpacity <= 0.01) discard;
        gl_FragColor = vec4(uColor * 1.45, uOpacity);
      }
    `,
  });

  const scanMesh = new THREE.Mesh(sphereGeo, scanMat);
  scanMesh.visible = false;
  scene.add(scanMesh);

  let active = false;
  let age = 0;
  const DURATION = 1.85;
  const markers = [];
  const markerGeo = new THREE.OctahedronGeometry(0.32, 0);
  const markerMat = new THREE.MeshBasicMaterial({
    color: 0xffd23f,
    wireframe: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const poiMarkerMat = new THREE.MeshBasicMaterial({
    color: 0x28e6ff,
    wireframe: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  function trigger(originPos, enemyTargets = [], poiTargets = [], colorHex = 0x28e6ff) {
    active = true;
    age = 0;
    uniforms.uColor.value.setHex(colorHex);
    scanMesh.position.copy(originPos);
    scanMesh.position.y += 1.4;
    scanMesh.scale.setScalar(1.0);
    scanMesh.visible = true;

    // Clear previous markers
    for (const m of markers) scene.remove(m.mesh);
    markers.length = 0;

    // Spawn holographic diamond focus markers over active enemies!
    for (const t of enemyTargets) {
      if (!t || t.dead) continue;
      const m = new THREE.Mesh(markerGeo, markerMat);
      m.position.copy(t.obj.mesh.position);
      m.position.y += t.isBoss ? 3.2 : 2.3;
      scene.add(m);
      markers.push({ mesh: m, targetObj: t.obj.mesh, checkDead: () => t.dead, yOff: t.isBoss ? 3.3 : 2.3, life: 5.0 });
    }

    // Spawn cyan focus markers over nearby relics, anomalies & objective landmarks!
    for (const p of poiTargets) {
      if (!p || !p.mesh || !p.mesh.visible) continue;
      if (originPos.distanceTo(p.mesh.position) > 120) continue;
      const m = new THREE.Mesh(markerGeo, poiMarkerMat);
      m.position.copy(p.mesh.position);
      m.position.y += p.yOff || 2.2;
      scene.add(m);
      markers.push({ mesh: m, targetObj: p.mesh, checkDead: () => p.isDone && p.isDone(), yOff: p.yOff || 2.2, life: 5.5 });
    }
  }

  return {
    trigger,
    isActive() { return active; },
    update(dt, elapsed) {
      if (active) {
        age += dt;
        const k = Math.min(1, age / DURATION);
        const radius = 1.0 + Math.pow(k, 0.72) * 95.0;
        scanMesh.scale.setScalar(radius);
        uniforms.uProgress.value = k;
        uniforms.uOpacity.value = Math.sin(k * Math.PI) * 0.55;
        if (age >= DURATION) {
          active = false;
          scanMesh.visible = false;
        }
      }

      for (let i = markers.length - 1; i >= 0; i--) {
        const mk = markers[i];
        mk.life -= dt;
        if (mk.life <= 0 || (mk.checkDead && mk.checkDead())) {
          scene.remove(mk.mesh);
          markers.splice(i, 1);
          continue;
        }
        mk.mesh.position.x = mk.targetObj.position.x;
        mk.mesh.position.z = mk.targetObj.position.z;
        mk.mesh.position.y = mk.targetObj.position.y + mk.yOff + Math.sin(elapsed * 4.5 + i) * 0.16;
        mk.mesh.rotation.y += dt * 2.8;
      }
    },
  };
}
