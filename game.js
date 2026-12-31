import * as THREE from
  "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

const $ = id => document.getElementById(id);

const state = {
  started: false,
  paused: false,
  driving: true,
  cameraMode: 0,
  speed: 0,
  money: 1000,
  selectedCar: 0,
  quality: "medium",
  sound: true,
  outfit: "blue"
};

const input = {
  left: false,
  right: false,
  accelerate: false,
  brake: false,
  forward: false,
  backward: false
};

let scene, camera, renderer, clock;
let player, car, carBody, wheels = [];
let worldObjects = [];
let sun;
let notificationTimer;
let playerVelocity = 0;
let carVelocity = 0;

const cars = [
  { name: "NEXORA GT", color: 0xe0ad35, maxSpeed: 190, acceleration: 70 },
  { name: "STORM X", color: 0x1c8fda, maxSpeed: 220, acceleration: 85 },
  { name: "SHADOW RS", color: 0x22252d, maxSpeed: 250, acceleration: 100 },
  { name: "RED FALCON", color: 0xc72b36, maxSpeed: 230, acceleration: 90 }
];

function notify(message) {
  const box = $("notification");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(notificationTimer);
  notificationTimer = setTimeout(() => {
    box.classList.remove("show");
  }, 2200);
}

function updateLoading(value, message) {
  $("loadingProgress").style.width = value + "%";
  $("loadingText").textContent = message;
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ab5d9);
  scene.fog = new THREE.Fog(0x8ab5d9, 90, 420);

  camera = new THREE.PerspectiveCamera(
    65,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );

  renderer = new THREE.WebGLRenderer({
    antialias: state.quality !== "low",
    powerPreference: "high-performance"
  });

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, 1.7)
  );

  renderer.shadowMap.enabled = state.quality !== "low";
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  $("gameContainer").appendChild(renderer.domElement);

  clock = new THREE.Clock();

  createLights();
  createGround();
  createRoad();
  createCity();
  createTrees();
  createPlayer();
  createCar();

  camera.position.set(0, 7, 12);

  setupEvents();
  setupGarage();
  animate();

  updateLoading(100, "WORLD READY!");

  setTimeout(() => {
    $("loadingScreen").classList.add("hidden");
  }, 800);
}

function createLights() {
  const ambient = new THREE.HemisphereLight(
    0xddeeff,
    0x536044,
    2.0
  );
  scene.add(ambient);

  sun = new THREE.DirectionalLight(0xffedcc, 2.8);
  sun.position.set(-40, 80, 30);
  sun.castShadow = state.quality !== "low";
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -100;
  sun.shadow.camera.right = 100;
  sun.shadow.camera.top = 100;
  sun.shadow.camera.bottom = -100;
  scene.add(sun);
}

function material(color, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.05
  });
}

function addBox(x, y, z, w, h, d, color, parent = scene) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    material(color)
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    material(0x557a45)
  );

  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
}

function createRoad() {
  addBox(0, 0.04, 0, 18, 0.12, 800, 0x30343b);
  addBox(0, 0.12, 0, 0.18, 0.02, 800, 0xf4d36d);

  for (let z = -390; z < 400; z += 12) {
    addBox(-4, 0.12, z, 0.16, 0.03, 5, 0xffffff);
    addBox(4, 0.12, z, 0.16, 0.03, 5, 0xffffff);
  }

  addBox(-9.5, 0.08, 0, 1, 0.2, 800, 0x777777);
  addBox(9.5, 0.08, 0, 1, 0.2, 800, 0x777777);
}

function createCity() {
  const colors = [
    0x8296a8, 0xc1b6a1, 0x788b9d,
    0x9eabb5, 0xd0c6b7, 0x6f8293
  ];

  for (let side of [-1, 1]) {
    for (let z = -350; z < 350; z += 28) {
      const height = 12 + Math.random() * 32;
      const width = 10 + Math.random() * 8;
      const depth = 12 + Math.random() * 9;
      const x = side * (23 + Math.random() * 12);

      const building = addBox(
        x,
        height / 2,
        z,
        width,
        height,
        depth,
        colors[Math.floor(Math.random() * colors.length)]
      );

      building.userData.isBuilding = true;

      const windows = new THREE.Mesh(
        new THREE.BoxGeometry(
          width * 0.7,
          height * 0.7,
          0.08
        ),
        new THREE.MeshStandardMaterial({
          color: 0x9ed7ed,
          emissive: 0x244b63,
          emissiveIntensity: 0.3
        })
      );

      windows.position.set(x, height / 2, z + depth / 2 + 0.05);
      scene.add(windows);
      worldObjects.push(building);
    }
  }
}

function createTrees() {
  for (let side of [-1, 1]) {
    for (let z = -360; z < 360; z += 17) {
      const x = side * (13 + Math.random() * 7);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.35, 3, 7),
        material(0x63442b)
      );
      trunk.position.set(x, 1.5, z);
      trunk.castShadow = true;
      scene.add(trunk);

      const leaves = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 8, 7),
        material(0x2d7042)
      );
      leaves.position.set(x, 4, z);
      leaves.castShadow = true;
      scene.add(leaves);
    }
  }
}

function createPlayer() {
  player = new THREE.Group();

  const shirtColors = {
    blue: 0x2276cb,
    black: 0x20242a,
    red: 0xc52f3a
  };

  const shirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.5, 1.3, 10),
    material(shirtColors[state.outfit])
  );
  shirt.position.y = 1.5;
  shirt.castShadow = true;
  player.add(shirt);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 12, 10),
    material(0xb77c53)
  );
  head.position.y = 2.35;
  player.add(head);

  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.9, 0.4),
    material(0x263b5a)
  );
  legs.position.y = 0.45;
  player.add(legs);

  player.position.set(-4, 0, 4);
  scene.add(player);
}

function createCar() {
  if (car) scene.remove(car);

  car = new THREE.Group();
  wheels = [];

  const spec = cars[state.selectedCar];

  carBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.75, 4.5),
    new THREE.MeshStandardMaterial({
      color: spec.color,
      metalness: 0.7,
      roughness: 0.25
    })
  );

  carBody.position.y = 0.85;
  carBody.castShadow = true;
  car.add(carBody);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.7, 2.1),
    new THREE.MeshStandardMaterial({
      color: 0x182a3d,
      metalness: 0.5,
      roughness: 0.2
    })
  );

  cabin.position.set(0, 1.52, -0.15);
  car.add(cabin);

  for (let x of [-1.2, 1.2]) {
    for (let z of [-1.5, 1.5]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.43, 0.43, 0.28, 16),
        material(0x151515, 0.9)
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.45, z);
      wheel.castShadow = true;
      car.add(wheel);
      wheels.push(wheel);
    }
  }

  const lightMaterial = new THREE.MeshBasicMaterial({
    color: 0xfff1b2
  });

  for (let x of [-0.8, 0.8]) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.2, 0.08),
      lightMaterial
    );
    light.position.set(x, 0.9, 2.28);
    car.add(light);
  }

  car.position.set(0, 0, 0);
  scene.add(car);
}

function setupGarage() {
  const list = $("carList");
  list.innerHTML = "";

  cars.forEach((item, index) => {
    const button = document.createElement("button");
    button.textContent =
      item.name + " • " + item.maxSpeed + " KM/H";

    if (index === state.selectedCar) {
      button.classList.add("selected");
    }

    button.addEventListener("click", () => {
      state.selectedCar = index;
      createCar();
      setupGarage();
      notify(item.name + " selected!");
    });

    list.appendChild(button);
  });
}

function enterGame() {
  state.started = true;
  state.paused = false;
  $("mainMenu").classList.add("hidden");
  $("gameHUD").classList.remove("hidden");
  notify("Welcome to NEXORA RUN!");
}

function togglePause() {
  state.paused = !state.paused;
  $("pauseMenu").classList.toggle("hidden", !state.paused);
}

function updateCar(delta) {
  const spec = cars[state.selectedCar];

  if (input.accelerate) {
    carVelocity += spec.acceleration * delta;
  } else if (input.brake) {
    carVelocity -= 100 * delta;
  } else {
    carVelocity *= Math.pow(0.985, delta * 60);
  }

  carVelocity = THREE.MathUtils.clamp(
    carVelocity,
    -40,
    spec.maxSpeed
  );

  if (Math.abs(carVelocity) > 1) {
    const steering = (input.left ? 1 : 0) -
                     (input.right ? 1 : 0);

    car.rotation.y += steering * delta *
      Math.min(Math.abs(carVelocity) / 50, 1.5) *
      Math.sign(carVelocity);

    const direction = new THREE.Vector3(
      Math.sin(car.rotation.y),
      0,
      Math.cos(car.rotation.y)
    );

    car.position.addScaledVector(
      direction,
      -carVelocity * delta / 3.6
    );

    wheels.forEach(wheel => {
      wheel.rotation.x += carVelocity * delta * 0.08;
    });
  }

  car.position.x = THREE.MathUtils.clamp(
    car.position.x, -8, 8
  );

  state.speed = Math.round(Math.abs(carVelocity));
  $("speedValue").textContent = state.speed;
}

function updatePlayer(delta) {
  if (input.forward) playerVelocity = 5;
  else if (input.backward) playerVelocity = -4;
  else playerVelocity = 0;

  const turn = (input.left ? 1 : 0) -
               (input.right ? 1 : 0);

  player.rotation.y += turn * delta * 2;

  player.position.x +=
    Math.sin(player.rotation.y) *
    playerVelocity * delta;

  player.position.z +=
    Math.cos(player.rotation.y) *
    playerVelocity * delta;

  player.position.x = THREE.MathUtils.clamp(
    player.position.x, -10, 10
  );

  player.position.z = THREE.MathUtils.clamp(
    player.position.z, -380, 380
  );
}

function updateCamera(delta) {
  const target = state.driving ? car : player;
  const offset = state.cameraMode === 0
    ? new THREE.Vector3(0, 6, 10)
    : new THREE.Vector3(0, 2.8, 5);

  offset.applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    target.rotation.y
  );

  const desired = target.position.clone().add(offset);

  camera.position.lerp(
    desired,
    Math.min(1, delta * 4)
  );

  camera.lookAt(
    target.position.x,
    target.position.y + 1,
    target.position.z
  );
}

function updateWorld() {
  // Keep the environment around the player.
  const target = state.driving ? car : player;

  if (target.position.z < -330) {
    target.position.z = 330;
    notify("New area discovered!");
  }

  if (target.position.z > 380) {
    target.position.z = -320;
    notify("Exploring the city!");
  }
}

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  if (state.started && !state.paused) {
    if (state.driving) {
      updateCar(delta);
    } else {
      updatePlayer(delta);
    }

    updateCamera(delta);
    updateWorld();
  }

  renderer.render(scene, camera);
}

function setupEvents() {
  $("playBtn").onclick = enterGame;

  $("pauseBtn").onclick = togglePause;

  $("resumeBtn").onclick = togglePause;

  $("homeBtn").onclick = () => {
    state.paused = false;
    state.started = false;
    $("pauseMenu").classList.add("hidden");
    $("gameHUD").classList.add("hidden");
    $("mainMenu").classList.remove("hidden");
  };

  $("garageBtn").onclick = () =>
    $("garageMenu").classList.remove("hidden");

  $("openGarageBtn").onclick = () =>
    $("garageMenu").classList.remove("hidden");

  $("closeGarageBtn").onclick = () =>
    $("garageMenu").classList.add("hidden");

  $("characterBtn").onclick = () =>
    $("characterMenu").classList.remove("hidden");

  $("closeCharacterBtn").onclick = () =>
    $("characterMenu").classList.add("hidden");

  $("settingsBtn").onclick = () =>
    $("settingsMenu").classList.remove("hidden");

  $("closeSettingsBtn").onclick = () =>
    $("settingsMenu").classList.add("hidden");

  $("enterVehicleBtn").onclick = () => {
    state.driving = !state.driving;

    if (state.driving) {
      car.position.copy(player.position);
      car.rotation.y = player.rotation.y;
      player.position.y = -10;
      notify("Entered vehicle!");
      $("enterVehicleBtn").textContent = "EXIT CAR";
    } else {
      player.position.copy(car.position);
      player.position.x += 2.5;
      player.position.y = 0;
      player.rotation.y = car.rotation.y;
      notify("Exited vehicle!");
      $("enterVehicleBtn").textContent = "ENTER CAR";
    }
  };

  $("changeCameraBtn").onclick = () => {
    state.cameraMode = (state.cameraMode + 1) % 2;
    notify("Camera changed");
  };

  document.querySelectorAll("[data-outfit]").forEach(button => {
    button.onclick = () => {
      state.outfit = button.dataset.outfit;
      const color = {
        blue: 0x2276cb,
        black: 0x20242a,
        red: 0xc52f3a
      }[state.outfit];

      player.children[0].material.color.setHex(color);
      notify("Outfit changed!");
    };
  });

  $("qualitySelect").onchange = event => {
    state.quality = event.target.value;
    notify("Quality changes after reload");
  };

  $("soundToggle").onchange = event => {
    state.sound = event.target.checked;
  };

  document.querySelectorAll("[data-control]").forEach(button => {
    const control = button.dataset.control;

    const start = event => {
      event.preventDefault();
      input[control] = true;
      button.classList.add("active");
    };

    const stop = event => {
      event.preventDefault();
      input[control] = false;
      button.classList.remove("active");
    };

    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", stop);
    button.addEventListener("pointerleave", stop);
    button.addEventListener("pointercancel", stop);
  });

  window.addEventListener("keydown", event => {
    if (event.repeat) return;

    if (event.key === "ArrowLeft" || event.key === "a") {
      input.left = true;
    }

    if (event.key === "ArrowRight" || event.key === "d") {
      input.right = true;
    }

    if (event.key === "ArrowUp" || event.key === "w") {
      if (state.driving) input.accelerate = true;
      else input.forward = true;
    }

    if (event.key === "ArrowDown" || event.key === "s") {
      if (state.driving) input.brake = true;
      else input.backward = true;
    }

    if (event.key === "e") $("enterVehicleBtn").click();
    if (event.key === "Escape") togglePause();
  });

  window.addEventListener("keyup", event => {
    if (event.key === "ArrowLeft" || event.key === "a") input.left = false;
    if (event.key === "ArrowRight" || event.key === "d") input.right = false;
    if (event.key === "ArrowUp" || event.key === "w") {
      input.accelerate = false;
      input.forward = false;
    }
    if (event.key === "ArrowDown" || event.key === "s") {
      input.brake = false;
      input.backward = false;
    }
  });

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

try {
  init();
} catch (error) {
  console.error(error);
  $("loadingText").textContent = "GAME ERROR - CHECK CONSOLE";
  notify("Game could not start. Check connection and reload.");
}
