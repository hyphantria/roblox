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
const ambient = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambient);

const mainLight = new THREE.DirectionalLight(0xffffff, 2);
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

const redLight = new THREE.PointLight(0xE2231A, 100, 30);
redLight.position.set(-10, 5, 10);
scene.add(redLight);

const blueLight = new THREE.PointLight(0x00A2FF, 100, 30);
blueLight.position.set(10, 5, 10);
scene.add(blueLight);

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

    const cubeData = {
      mesh,
      basePosition: mesh.position.clone(),
      baseColor: new THREE.Color(color),
      hoverColor: new THREE.Color(0xffffff),
      fixedColor: new THREE.Color(0xE2231A), // Красный цвет для зафиксированных
      originalScale: 1,
      targetScale: 1,
      originalY: mesh.position.y,
      targetY: mesh.position.y,
      isDead: false,
      isFixed: false // <--- Новое состояние: зафиксирован ли кубик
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

function spawnParticles(position, color) {
  const count = 15;
  for (let i = 0; i < count; i++) {
    const geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    const mat = new THREE.MeshBasicMaterial({ color });
    const particle = new THREE.Mesh(geo, mat);
    particle.position.copy(position);

    const velocity = new THREE.Vector3(
      (Math.random() - 0.5) * 10,
      Math.random() * 10 + 3,
      (Math.random() - 0.5) * 10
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

// Обработка клика (фиксация / снятие фиксации)
window.addEventListener('click', () => {
  if (hoveredCube && !hoveredCube.isDead) {
    // Переключаем состояние
    hoveredCube.isFixed = !hoveredCube.isFixed;

    if (hoveredCube.isFixed) {
      // Если зафиксировали — поднимаем высоко и делаем "взрыв" для эффекта
      const worldPos = new THREE.Vector3();
      hoveredCube.mesh.getWorldPosition(worldPos);
      spawnParticles(worldPos, hoveredCube.baseColor);
    }
  }
});

// ==================== АНИМАЦИЯ ====================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  
  const t = clock.getElapsedTime();
  const dt = Math.min(clock.getDelta(), 0.05);

  // ==================== СИЛЬНЫЙ НАКЛОН СЦЕНЫ ====================
  // Увеличили коэффициент с 0.2 до 0.4, чтобы реакция была заметнее
  const targetRotX = mouseWorld.y * 0.4;
  const targetRotZ = -mouseWorld.x * 0.4;
  
  worldGroup.rotation.x += (targetRotX - worldGroup.rotation.x) * 0.08;
  worldGroup.rotation.z += (targetRotZ - worldGroup.rotation.z) * 0.08;

  // Raycaster
  raycaster.setFromCamera(mouse, camera);
  const cubeMeshes = cubes.filter(c => !c.isDead).map(c => c.mesh);
  const intersects = raycaster.intersectObjects(cubeMeshes, false);

  // Сброс предыдущего hover (если кубик не зафиксирован)
  if (hoveredCube && (!intersects.length || intersects[0].object !== hoveredCube.mesh)) {
    if (!hoveredCube.isFixed) {
      hoveredCube.targetY = hoveredCube.originalY;
      hoveredCube.targetScale = 1;
      hoveredCube.mesh.material.color.copy(hoveredCube.baseColor);
    }
    hoveredCube = null;
  }

  // Новый hover
  if (intersects.length > 0) {
    const hit = intersects[0].object;
    const data = hit.userData.cubeData;
    if (data !== hoveredCube) hoveredCube = data;
    
    // Если кубик НЕ зафиксирован, он приподнимается при наведении
    if (!hoveredCube.isFixed) {
      hoveredCube.targetY = hoveredCube.originalY + 0.5;
      hoveredCube.targetScale = 1.15;
      hoveredCube.mesh.material.color.lerp(hoveredCube.hoverColor, 0.2);
    }
  }

  // ==================== ЛОГИКА СОСТОЯНИЙ КУБОВ ====================
  cubes.forEach(c => {
    // Задаем целевую высоту и масштаб в зависимости от состояния
    if (c.isFixed) {
      c.targetY = c.originalY + 2.5; // Высоко поднят
      c.targetScale = 1.2; // Чуть больше
      
      // Плавно красим в красный (или оставляем цвет, но с оттенком)
      c.mesh.material.color.lerp(c.fixedColor, 0.05);
    } else if (!c.isDead) {
      // Если не зафиксирован и не наведен (targetY не задан hover'ом)
      if (!hoveredCube || hoveredCube !== c) {
        c.targetY = c.originalY;
        c.targetScale = 1;
        c.mesh.material.color.lerp(c.baseColor, 0.05);
      }
    }

    // Применяем анимацию (плавное движение)
    c.mesh.position.y += (c.targetY - c.mesh.position.y) * 0.15;
    
    const currentScale = c.mesh.scale.x;
    const newScale = currentScale + (c.targetScale - currentScale) * 0.15;
    c.mesh.scale.set(newScale, newScale, newScale);

    // Вращение
    if (!c.isDead) {
      if (c.isFixed) {
        // Зафиксированные кубики крутятся быстрее (как вентилятор)
        c.mesh.rotation.y += dt * 3;
      } else {
        // Обычное легкое покачивание
        c.mesh.rotation.y = Math.sin(t + c.basePosition.x + c.basePosition.z) * 0.1;
      }
    } else {
      c.mesh.rotation.y += dt * 10;
    }
  });

  // Частицы
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.velocity.y -= 25 * dt;
    p.position.addScaledVector(p.userData.velocity, dt);
    p.rotation.x += dt * 5;
    p.rotation.y += dt * 5;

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