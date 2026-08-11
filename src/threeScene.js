import * as THREE from 'three';

export class ThreeScene {
  constructor(container, gameLogic, onCellClick) {
    this.container = container;
    this.gameLogic = gameLogic;
    this.onCellClick = onCellClick;

    this.scene = new THREE.Scene();
    this.camera = null;
    this.renderer = null;

    // Interactive meshes
    this.gridBoxes = []; // Array of mesh bounding targets for raycasting
    this.placedSymbols = []; // Meshes placed on board
    this.winningBeamMesh = null;
    this.hoverMesh = null;
    this.hoverIndex = null;

    // Layer slice filter (-1 = show all, 0..N-1 = slice Y layer)
    this.activeYLayer = -1;

    // Custom Orbit Camera parameters
    this.cameraRadius = 12;
    this.targetRadius = 12;
    this.theta = Math.PI / 4;
    this.phi = Math.PI / 4;
    this.targetTheta = Math.PI / 4;
    this.targetPhi = Math.PI / 4;

    this.isDragging = false;
    this.previousMousePosition = { x: 0, y: 0 };

    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-1000, -1000);

    this.init();
  }

  init() {
    // 1. Scene Setup
    this.scene.fog = new THREE.FogExp2(0x0b0d19, 0.035);

    // 2. Camera Setup
    const aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 1000);
    this.updateCameraPosition();

    // 3. Renderer Setup
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
    this.scene.add(ambientLight);

    const dirLight1 = new THREE.DirectionalLight(0x00f0ff, 1.2);
    dirLight1.position.set(10, 20, 15);
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xff007a, 1.0);
    dirLight2.position.set(-10, -10, -15);
    this.scene.add(dirLight2);

    // 5. Hover Cell Marker Mesh
    const hoverGeo = new THREE.BoxGeometry(0.85, 0.85, 0.85);
    const hoverMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.8
    });
    this.hoverMesh = new THREE.Mesh(hoverGeo, hoverMat);
    this.hoverMesh.visible = false;
    this.scene.add(this.hoverMesh);

    // 6. Build Grid & Setup Event Listeners
    this.buildGrid();
    this.setupEventListeners();

    // 7. Start Render Loop
    this.animate();
  }

  updateCameraPosition() {
    // Smooth interpolation towards target angles
    this.theta += (this.targetTheta - this.theta) * 0.1;
    this.phi += (this.targetPhi - this.phi) * 0.1;
    this.cameraRadius += (this.targetRadius - this.cameraRadius) * 0.1;

    // Clamp phi to avoid flipping
    this.phi = Math.max(0.1, Math.min(Math.PI - 0.1, this.phi));

    this.camera.position.x = this.cameraRadius * Math.sin(this.phi) * Math.cos(this.theta);
    this.camera.position.y = this.cameraRadius * Math.cos(this.phi);
    this.camera.position.z = this.cameraRadius * Math.sin(this.phi) * Math.sin(this.theta);
    this.camera.lookAt(0, 0, 0);
  }

  resetCamera() {
    this.targetTheta = Math.PI / 4;
    this.targetPhi = Math.PI / 3;
    this.targetRadius = this.gameLogic.size === 3 ? 11 : 14;
  }

  buildGrid() {
    // Clear old grid meshes
    this.gridBoxes.forEach(box => this.scene.remove(box));
    this.gridBoxes = [];

    this.placedSymbols.forEach(s => this.scene.remove(s));
    this.placedSymbols = [];

    if (this.winningBeamMesh) {
      this.scene.remove(this.winningBeamMesh);
      this.winningBeamMesh = null;
    }

    const N = this.gameLogic.size;
    const spacing = 1.6;
    const offset = ((N - 1) * spacing) / 2;

    this.targetRadius = N === 3 ? 11 : 14;

    // Create Cell Bounding Boxes & Visual Frames
    const boxGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);

    for (let x = 0; x < N; x++) {
      for (let y = 0; y < N; y++) {
        for (let z = 0; z < N; z++) {
          const index = this.gameLogic.getIndex(x, y, z);

          const posX = x * spacing - offset;
          const posY = y * spacing - offset;
          const posZ = z * spacing - offset;

          // Transparent hit-test cube
          const hitMat = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0.05,
            color: 0xffffff,
            depthWrite: false
          });
          const hitMesh = new THREE.Mesh(boxGeo, hitMat);
          hitMesh.position.set(posX, posY, posZ);
          hitMesh.userData = { index, x, y, z, posX, posY, posZ };
          this.scene.add(hitMesh);
          this.gridBoxes.push(hitMesh);

          // Wireframe outline for cell corner anchor
          const edges = new THREE.EdgesGeometry(boxGeo);
          const lineMat = new THREE.LineBasicMaterial({
            color: 0x334155,
            transparent: true,
            opacity: 0.3
          });
          const wireframe = new THREE.LineSegments(edges, lineMat);
          wireframe.position.set(posX, posY, posZ);
          this.scene.add(wireframe);
          wireframe.userData = { parentHitMesh: hitMesh };
        }
      }
    }
  }

  // Update Layer Filter
  setYLayerFilter(layerY) {
    this.activeYLayer = layerY; // -1 for all, 0..N-1 for specific layer

    this.gridBoxes.forEach(mesh => {
      const isVisible = layerY === -1 || mesh.userData.y === layerY;
      mesh.visible = isVisible;
    });

    this.placedSymbols.forEach(mesh => {
      const isVisible = layerY === -1 || mesh.userData.y === layerY;
      mesh.visible = isVisible;
    });
  }

  // Add 3D Symbol (X or O) to the scene
  addSymbol(index, player) {
    const targetMesh = this.gridBoxes.find(b => b.userData.index === index);
    if (!targetMesh) return;

    const { posX, posY, posZ, y } = targetMesh.userData;
    const isP1 = player === 1;

    let symbolGroup = new THREE.Group();

    if (isP1) {
      // Player 1 (X) - Glowing Cross / Octahedron Star
      const mat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x0099bb,
        emissiveIntensity: 0.6,
        roughness: 0.2,
        metalness: 0.8
      });

      const barGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.9, 12);

      const b1 = new THREE.Mesh(barGeo, mat);
      b1.rotation.z = Math.PI / 4;
      b1.rotation.x = Math.PI / 4;

      const b2 = new THREE.Mesh(barGeo, mat);
      b2.rotation.z = -Math.PI / 4;
      b2.rotation.x = -Math.PI / 4;

      symbolGroup.add(b1, b2);

      // Core point light
      const pLight = new THREE.PointLight(0x00f0ff, 1.5, 3);
      symbolGroup.add(pLight);

    } else {
      // Player 2 (O) - Glowing Torus (Ring)
      const mat = new THREE.MeshStandardMaterial({
        color: 0xff007a,
        emissive: 0xbb0055,
        emissiveIntensity: 0.6,
        roughness: 0.2,
        metalness: 0.8
      });

      const torusGeo = new THREE.TorusGeometry(0.38, 0.09, 16, 32);
      const torusMesh = new THREE.Mesh(torusGeo, mat);
      symbolGroup.add(torusMesh);

      // Core point light
      const pLight = new THREE.PointLight(0xff007a, 1.5, 3);
      symbolGroup.add(pLight);
    }

    symbolGroup.position.set(posX, posY, posZ);
    symbolGroup.scale.set(0.01, 0.01, 0.01);
    symbolGroup.userData = { index, y, player };

    this.scene.add(symbolGroup);
    this.placedSymbols.push(symbolGroup);

    // Apply visibility filter
    if (this.activeYLayer !== -1 && y !== this.activeYLayer) {
      symbolGroup.visible = false;
    }

    // Pop-in scale animation
    let scale = 0.01;
    const animatePop = () => {
      if (scale < 1.0) {
        scale += 0.12;
        symbolGroup.scale.set(scale, scale, scale);
        requestAnimationFrame(animatePop);
      } else {
        symbolGroup.scale.set(1, 1, 1);
      }
    };
    animatePop();
  }

  // Draw winning line laser beam effect
  drawWinningBeam(lineIndices, winnerPlayer) {
    if (this.winningBeamMesh) this.scene.remove(this.winningBeamMesh);

    const firstMesh = this.gridBoxes.find(b => b.userData.index === lineIndices[0]);
    const lastMesh = this.gridBoxes.find(b => b.userData.index === lineIndices[lineIndices.length - 1]);

    if (!firstMesh || !lastMesh) return;

    const start = firstMesh.position;
    const end = lastMesh.position;

    const distance = start.distanceTo(end);
    const beamGeo = new THREE.CylinderGeometry(0.12, 0.12, distance + 0.6, 16);

    const beamColor = winnerPlayer === 1 ? 0x00f0ff : 0xff007a;
    const beamMat = new THREE.MeshBasicMaterial({
      color: beamColor,
      transparent: true,
      opacity: 0.9
    });

    const beam = new THREE.Mesh(beamGeo, beamMat);

    // Position & Orient Cylinder between start and end points
    const midPoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    beam.position.copy(midPoint);

    const orientation = new THREE.Matrix4();
    orientation.lookAt(start, end, new THREE.Vector3(0, 1, 0));
    beam.rotation.setFromRotationMatrix(orientation);
    beam.rotateX(Math.PI / 2); // Align cylinder axis

    this.scene.add(beam);
    this.winningBeamMesh = beam;
  }

  setupEventListeners() {
    const dom = this.renderer.domElement;

    // Mouse drag for rotation
    dom.addEventListener('mousedown', (e) => {
      this.isDragging = true;
      this.previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    window.addEventListener('mousemove', (e) => {
      // Update mouse vector for raycasting
      const rect = dom.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.isDragging) {
        const deltaX = e.clientX - this.previousMousePosition.x;
        const deltaY = e.clientY - this.previousMousePosition.y;

        this.targetTheta -= deltaX * 0.008;
        this.targetPhi -= deltaY * 0.008;

        this.previousMousePosition = { x: e.clientX, y: e.clientY };
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDragging = false;
    });

    // Wheel zoom
    dom.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetRadius += e.deltaY * 0.01;
      this.targetRadius = Math.max(6, Math.min(25, this.targetRadius));
    }, { passive: false });

    // Cell Click
    dom.addEventListener('click', (e) => {
      if (this.hoverIndex !== null && !this.isDragging) {
        this.onCellClick(this.hoverIndex);
      }
    });

    // Window Resize
    window.addEventListener('resize', () => {
      const width = this.container.clientWidth;
      const height = this.container.clientHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    });
  }

  updateRaycaster() {
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // Filter available targets based on layer
    const visibleBoxes = this.gridBoxes.filter(b => b.visible);
    const intersects = this.raycaster.intersectObjects(visibleBoxes);

    if (intersects.length > 0) {
      const firstHit = intersects[0].object;
      const index = firstHit.userData.index;

      if (this.gameLogic.board[index] === null && !this.gameLogic.isGameOver) {
        this.hoverIndex = index;
        this.hoverMesh.position.copy(firstHit.position);
        this.hoverMesh.visible = true;

        const isP1 = this.gameLogic.currentPlayer === 1;
        this.hoverMesh.material.color.setHex(isP1 ? 0x00f0ff : 0xff007a);
        return;
      }
    }

    this.hoverIndex = null;
    this.hoverMesh.visible = false;
  }

  animate() {
    requestAnimationFrame(() => this.animate());

    this.updateCameraPosition();
    this.updateRaycaster();

    // Rotate placed symbols subtly for dynamic visual effect
    this.placedSymbols.forEach(group => {
      group.rotation.y += 0.015;
    });

    // Pulse winning beam if present
    if (this.winningBeamMesh) {
      const time = Date.now() * 0.005;
      this.winningBeamMesh.material.opacity = 0.6 + Math.sin(time) * 0.3;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
