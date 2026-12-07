import * as THREE from 'three';

// ==================== SETUP ====================
const canvas = document.getElementById('sceneCanvas');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1c1e);
scene.fog = new THREE.Fog(0x1a1c1e, 20, 45);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 8, 18);
camera.lookAt(0, 0, 0);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ==================== ОСВЕЩЕНИЕ ====================
const ambient = new THREE.AmbientLight(0xffffff, 0.7); // Чуть ярче общий свет
scene.add(ambient);

const mainLight = new THREE.DirectionalLight(0xffffff, 2.5);
mainLight.position.set(5, 15, 10);
mainLight.castShadow = true;
mainLight.shadow.mapSize.set(2048, 2048);
mainLight.shadow.camera.near = 0.5;
mainLight.shadow.camera.far = 50;
mainLight.shadow.camera.left = -20;
mainLight.shadow.camera.right = 20;
mainLight.shadow.camera.top = 20;
mainLight.shadow.camera.bottom = -20;
scene.add(mainLight);

// Золотой свет для блеска Робуксов
const goldLight = new THREE.PointLight(0xFFD700, 200, 40); // Ярче и шире
goldLight.position.set(-10, 8, 10);
scene.add(goldLight);

const blueLight = new THREE.PointLight(0x00A2FF, 100, 30);
blueLight.position.set(10, 5, 10);
scene.add(blueLight);

// ==================== МАТЕРИАЛЫ ====================
// Более светлый и яркий золотой материал
const goldMaterial = new THREE.MeshStandardMaterial({
  color: 0xFFDF00,       // Яркий золотой (было D4AF37)
  metalness: 0.9,        // Очень металлический
  roughness: 0.1,        // Гладкий и блестящий
  emissive: 0xFFAA00,    // Теплое свечение
  emissiveIntensity: 0.6
});

// Материал для "возвращающихся" кубиков
const spawnMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x00A2FF,
  emissiveIntensity: 1,
  transparent: true,
  opacity: 0.8
});

// ==================== ФУНКЦИЯ СОЗДАНИЯ РОБУКСА ====================
function createRobuxCoin() {
  const group = new THREE.Group();

  // 1. Внешний шестиугольник
  const outerGeo = new THREE.CylinderGeometry(0.9, 0.9, 0.2, 6);
  const outer = new THREE.Mesh(outerGeo, goldMaterial);
  outer.rotation.x = Math.PI / 2;
  outer.rotation.z = Math.PI / 6;
  group.add(outer);

  // 2. Внутренний вырез
  const innerGeo = new THREE.BoxGeometry(0.6, 0.6, 0.22);
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e });
  const inner = new THREE.Mesh(innerGeo, innerMat);
  group.add(inner);

  const edgeGeo = new THREE.EdgesGeometry(innerGeo);
  const edgeLine = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
  inner.add(edgeLine);

  group.traverse(child => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  return group;
}

// ==================== ГРУППА КУБОВ ====================
const worldGroup = new THREE.Group();
worldGroup.position.y = -2; 
scene.add(worldGroup);

const cubes = [];
const COLORS = [0xE2231A, 0x00A2FF, 0x00B06F, 0xF5A623, 0x8B5CF6, 0xEC4899];
const CUBE_SIZE = 1.6;
const SPACING = 2.5;

const GRID_SIZE = 5;
const offset = (GRID_SIZE - 1) * SPACING / 2;

for (let x = 0; x < GRID_SIZE; x++) {
  for (let z = 0; z < GRID_SIZE; z++) {
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    
    const geo = new THREE.BoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE);
    const mat = new THREE.MeshLambertMaterial({ color });
    const mesh = new THREE.Mesh(geo, mat);
    
    mesh.position.set(
      x * SPACING - offset,
      0,
      z * SPACING - offset
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x000000, opacity: 0.2, transparent: true })
    );
    mesh.add(line);

    const robux = createRobuxCoin();
    robux.visible = false; 
    robux.position.copy(mesh.position);
    robux.position.y += 1; 
    worldGroup.add(robux);

    const cubeData = {
      mesh,
      robuxMesh: robux,
      basePosition: mesh.position.clone(),
      baseColor: new THREE.Color(color),
      hoverColor: new THREE.Color(0xffffff),
      originalScale: 1,
      targetScale: 1,
      originalY: mesh.position.y,
      targetY: mesh.position.y,
      isDead: false,
      isFixed: false
    };

    mesh.userData.cubeData = cubeData;
    cubes.push(cubeData);
    worldGroup.add(mesh);
  }
}

// Тень под кубами
const floorGeo = new THREE.PlaneGeometry(40, 40);
const floorMat = new THREE.ShadowMaterial({ opacity: 0.2 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -CUBE_SIZE / 2 - 0.01;
floor.receiveShadow = true;
worldGroup.add(floor);

// ==================== ЧАСТИЦЫ ====================
const particles = [];

function spawnParticles(position, color, count = 15, speedMultiplier = 1) {
  for (let i = 0; i < count; i++) {
    const geo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    const mat = new THREE.MeshBasicMaterial({ color });
    const particle = new THREE.Mesh(geo, mat);
    particle.position.copy(position);

    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 12 * speedMultiplier,
      (Math.random() * 12 + 4) * speedMultiplier,
      (Math.random() - 0.5) * 12 * speedMultiplier
    );

    particle.userData.velocity = velocity;
    particle.userData.life = 1.0;
    scene.add(particle);
    particles.push(particle);
  }
}

// ==================== ИНТЕРАКТИВ ====================
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const mouseWorld = new THREE.Vector2();

let hoveredCube = null;
let isResetting = false; // Блокировка кликов во время сброса

window.addEventListener('mousemove', (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  
  mouseWorld.x = mouse.x;
  mouseWorld.y = mouse.y;
});

window.addEventListener('mouseleave', () => {
  mouseWorld.x = 0;
  mouseWorld.y = 0;
});

// ==================== ФУНКЦИЯ ГЛОБАЛЬНОГО СБРОСА ====================
function resetAll() {
  isResetting = true;
  hoveredCube = null; // Сбрасываем наведение

  // Эффект "взрывной волны" от центра
  const centerPos = new THREE.Vector3(0, 0, 0);
  
  // Создаем волну частиц
  for (let i = 0; i < 50; i++) {
    const angle = (i / 50) * Math.PI * 2;
    const radius = 3 + Math.random() * 5;
    const pos = new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    
    setTimeout(() => {
      spawnParticles(pos, 0x00A2FF, 1, 1.5);
    }, i * 10);
  }

  // Ждем полсекунды, пока монетки покрасуются, и возвращаем кубики
  setTimeout(() => {
    cubes.forEach((c, index) => {
      c.isFixed = false;
      c.robuxMesh.visible = false;
      
      // Эффект появления кубика: он сначала маленький и невидимый, потом вырастает
      c.mesh.visible = true;
      c.mesh.scale.set(0.01, 0.01, 0.01);
      c.mesh.position.y = c.originalY + 3; // Падают сверху
      c.mesh.material.color.copy(c.baseColor);
      
      // Возвращаем цвет и масштаб через небольшую задержку (волна)
      setTimeout(() => {
        c.targetScale = 1;
        c.targetY = c.originalY;
      }, index * 20); // Задержка создает эффект "домино" или волны
    });

    // Разблокируем клики
    setTimeout(() => {
      isResetting = false;
    }, 1000);

  }, 500);
}

// Обработка клика
window.addEventListener('click', () => {
  if (isResetting) return; // Игнорируем клики во время сброса

  if (hoveredCube && !hoveredCube.isDead) {
    hoveredCube.isFixed = !hoveredCube.isFixed;

    if (hoveredCube.isFixed) {
      hoveredCube.mesh.visible = false;
      hoveredCube.robuxMesh.visible = true;
      
      const worldPos = new THREE.Vector3();
      hoveredCube.robuxMesh.getWorldPosition(worldPos);
      spawnParticles(worldPos, 0xFFD700, 15, 1); // Золотые частицы

      // ПРОВЕРКА: Если все кубики превращены — запускаем сброс!
      if (cubes.every(c => c.isFixed)) {
        resetAll();
      }

    } else {
      hoveredCube.mesh.visible = true;
      hoveredCube.robuxMesh.visible = false;
      hoveredCube.mesh.material.color.copy(hoveredCube.baseColor);
    }
  }
});

// ==================== АНИМАЦИЯ ====================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  
  const t = clock.getElapsedTime();
  const dt = Math.min(clock.getDelta(), 0.05);

  // Наклон сцены за мышкой
  const targetRotX = mouseWorld.y * 0.4;
  const targetRotZ = -mouseWorld.x * 0.4;
  
  worldGroup.rotation.x += (targetRotX - worldGroup.rotation.x) * 0.08;
  worldGroup.rotation.z += (targetRotZ - worldGroup.rotation.z) * 0.08;

  // Raycaster
  raycaster.setFromCamera(mouse, camera);
  
  // Если идет сброс, отключаем hover-эффект
  if (!isResetting) {
    const visibleCubes = cubes.filter(c => c.mesh.visible && !c.isDead);
    const cubeMeshes = visibleCubes.map(c => c.mesh);
    const intersects = raycaster.intersectObjects(cubeMeshes, false);

    if (hoveredCube && (!intersects.length || intersects[0].object !== hoveredCube.mesh)) {
      if (!hoveredCube.isFixed) {
        hoveredCube.targetY = hoveredCube.originalY;
        hoveredCube.targetScale = 1;
        hoveredCube.mesh.material.color.copy(hoveredCube.baseColor);
      }
      hoveredCube = null;
    }

    if (intersects.length > 0) {
      const hit = intersects[0].object;
      const data = hit.userData.cubeData;
      if (data !== hoveredCube) hoveredCube = data;
      
      if (!hoveredCube.isFixed) {
        hoveredCube.targetY = hoveredCube.originalY + 0.5;
        hoveredCube.targetScale = 1.15;
        hoveredCube.mesh.material.color.lerp(hoveredCube.hoverColor, 0.2);
      }
    }
  }

  // Логика состояний кубов
  cubes.forEach(c => {
    if (c.isFixed) {
      if (c.robuxMesh.visible) {
        c.robuxMesh.rotation.y += dt * 2; 
        c.robuxMesh.position.y = c.originalY + 1.5 + Math.sin(t * 3 + c.basePosition.x) * 0.2;
        c.robuxMesh.rotation.z = Math.sin(t * 2 + c.basePosition.z) * 0.1; 
      }
    } else if (c.mesh.visible && !c.isDead) {
      
      // Если идет сброс, мы не применяем hover-логику
      if (!isResetting) {
        if (!hoveredCube || hoveredCube !== c) {
          c.targetY = c.originalY;
          c.targetScale = 1;
          c.mesh.material.color.lerp(c.baseColor, 0.05);
        }
      }

      // Плавное движение кубика
      c.mesh.position.y += (c.targetY - c.mesh.position.y) * 0.15;
      
      const currentScale = c.mesh.scale.x;
      const newScale = currentScale + (c.targetScale - currentScale) * 0.15;
      c.mesh.scale.set(newScale, newScale, newScale);

      c.mesh.rotation.y = Math.sin(t + c.basePosition.x + c.basePosition.z) * 0.1;
    }
  });

  // Частицы
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.velocity.y -= 25 * dt;
    p.position.addScaledVector(p.userData.velocity, dt);
    p.rotation.x += dt * 8;
    p.rotation.y += dt * 8;

    p.userData.life -= dt * 1.5;
    p.scale.setScalar(Math.max(0, p.userData.life));

    if (p.userData.life <= 0) {
      scene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
      particles.splice(i, 1);
    }
  }

  renderer.render(scene, camera);
}

// ==================== РЕСАЙЗ ====================
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();