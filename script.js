import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// --- Data ---
const THEMES = {
  "Lemon Ginger": { bg: "#82AF38", blur: "#E5F985", btnBg: "#fff", btnText: "#82AF38" },
  "Blueberry Açai": { bg: "#385dd2", blur: "#B6B6F9", btnBg: "#fff", btnText: "#385dd2" },
  "Mango Burst": { bg: "#FFA500", blur: "#FFF3B6", btnBg: "#fff", btnText: "#FFA500" },
  "Raspberry Rosé": { bg: "#FF6B81", blur: "#FFD6DE", btnBg: "#fff", btnText: "#FF6B81" }
};

const JUICE_DATA = {
  "Lemon Ginger": { title: "Lemon Ginger", desc: "A zesty and refreshing blend with a spicy kick. Our Lemon Ginger juice combines the citrusy brightness of fresh lemons with the warming properties of ginger." },
  "Blueberry Açai": { title: "Blueberry Açai", desc: "A nutrient-packed superfood blend. Our Blueberry Açai juice brings together antioxidant-rich berries with the exotic taste of açai for a delicious health boost." },
  "Mango Burst": { title: "Mango Burst", desc: "A tropical explosion of sweetness. Our Mango Burst juice captures the sun-ripened goodness of premium mangoes for a taste of paradise in every sip." },
  "Raspberry Rosé": { title: "Raspberry Rosé", desc: "An elegant and sophisticated blend. Our Raspberry Rosé juice combines the delicate sweetness of raspberries with subtle floral notes for a refined experience." }
};

const CART_ITEMS = [
  { name: "Lemon Ginger Soda", price: 4.99, qty: 1, img: "assets/images/can/lemon.webp" },
  { name: "Blueberry Açai Soda", price: 5.49, qty: 1, img: "assets/images/can/blueberry.webp" }
];

const flavorNames = Object.keys(THEMES);
const modelPaths = [
  "assets/3d/can/lemon.glb",
  "assets/3d/can/blueberry.glb",
  "assets/3d/can/mango.glb",
  "assets/3d/can/raspberry.glb"
];

let activeIndex = 0;
let isAnimating = false;
let currentTheme = THEMES["Lemon Ginger"];
let activeDropdown = null;
let modelsLoaded = 0;
let currentModelGroup = null;
let scene, camera, renderer, controls;
let clock = new THREE.Clock();
let preloadedModels = {};

// --- DOM refs ---
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const body = document.body;
const bgBase = $("#bgBase");
const blurCircle = $("#blurCircle");
const productTitle = $("#productTitle");
const productDesc = $("#productDesc");
const productBtn = $("#productBtn");
const sizeBtns = $$(".size-btn");
const socialPopup = $("#socialPopup");
const carouselArrows = $("#carouselArrows");
const prevBtn = $("#prevBtn");
const nextBtn = $("#nextBtn");
const mobileMenuBtn = $("#mobileMenuBtn");
const mobileMenu = $("#mobileMenu");
const dropdownOverlay = $("#dropdownOverlay");
const accountBtn = $("#accountBtn");
const dropdownAccount = $("#dropdownAccount");
const cartBtn = $("#cartBtn");
const dropdownCart = $("#dropdownCart");
const cartItemsEl = $("#cartItems");
const cartTotal = $("#cartTotal");
const scrollBtnInner = $("#scrollBtnInner");
const loadingIndicator = $("#loading-indicator");

const isMobile = () => window.innerWidth <= 768;

function lerpHex(a, b, t) {
  const p = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const ca = p(a), cb = p(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  return `rgb(${r},${g},${bl})`;
}

// --- Three.js Setup ---
function initScene() {
  const wrap = $("#canvas-wrap");
  if (!wrap) return;

  const w = wrap.clientWidth || 800;
  const h = wrap.clientHeight || 600;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(25, w / h, 0.1, 100);
  camera.position.set(0, 0.3, 7);
  camera.lookAt(0, 0, 0);

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1.4;
  wrap.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enableZoom = true;
  controls.zoomSpeed = 0.5;
  controls.rotateSpeed = 0.6;
  controls.target.set(0, 0.1, 0);
  controls.minPolarAngle = Math.PI / 4;
  controls.maxPolarAngle = Math.PI / 1.8;
  controls.minDistance = 3.5;
  controls.maxDistance = 12;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 1.0;

  let px = 0, py = 0, pt = 0;
  renderer.domElement.addEventListener('pointerdown', e => {
    px = e.clientX; py = e.clientY; pt = performance.now();
  });
  renderer.domElement.addEventListener('pointerup', e => {
    if (isAnimating) return;
    const dt = (performance.now() - pt) / 1000;
    if (dt > 0.35) return;
    const dx = e.clientX - px;
    if (Math.abs(dx) < 60) return;
    if (dx > 0) rotateCarousel('next');
    else rotateCarousel('prev');
  });

  const ambient = new THREE.AmbientLight(0xffffff, 6);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 2);
  scene.add(hemi);

  const dir1 = new THREE.DirectionalLight(0xffffff, 20);
  dir1.position.set(5, 8, 5);
  scene.add(dir1);

  const dir2 = new THREE.DirectionalLight(0xffffff, 10);
  dir2.position.set(-3, 2, -5);
  scene.add(dir2);

  const dir3 = new THREE.DirectionalLight(0xffffff, 6);
  dir3.position.set(0, -5, 3);
  scene.add(dir3);

  window.addEventListener("resize", onResize);
}

function onResize() {
  const wrap = $("#canvas-wrap");
  if (!wrap || !camera || !renderer) return;
  const w = wrap.clientWidth || 800;
  const h = wrap.clientHeight || 600;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

// --- Model Loading & Display ---
function preloadAllModels() {
  const loader = new GLTFLoader();
  let loaded = 0;

  modelPaths.forEach((path, i) => {
    loader.load(path, (gltf) => {
      const model = gltf.scene.clone();

      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
            child.material.metalness = 0.9;
            child.material.roughness = 0.05;
            child.material.envMapIntensity = 2;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const scale = 2.1 / maxDim;
      model.scale.set(scale, scale, scale);
      model.position.sub(center.multiplyScalar(scale));
      model.position.y += 0.2;

      preloadedModels[i] = model;
      loaded++;

      if (loaded === modelPaths.length) {
        showModel(activeIndex);
        if (loadingIndicator) loadingIndicator.style.display = "none";
        setTimeout(() => carouselArrows.classList.add("visible"), 300);
        applyTheme(flavorNames[0]);
        updateFruits(flavorNames[0]);
      }
    }, undefined, (err) => {
      console.warn("Failed to load", path, err);
      loaded++;
      if (loaded === modelPaths.length) {
        showModel(activeIndex);
        if (loadingIndicator) loadingIndicator.style.display = "none";
        setTimeout(() => carouselArrows.classList.add("visible"), 300);
        applyTheme(flavorNames[0]);
        updateFruits(flavorNames[0]);
      }
    });
  });
}

function showModel(index) {
  if (currentModelGroup) {
    scene.remove(currentModelGroup);
    currentModelGroup = null;
  }

  const model = preloadedModels[index];
  if (!model) return;

  currentModelGroup = new THREE.Group();

  const m = model.clone();
  m.traverse((child) => {
    if (child.isMesh && child.material) {
      child.material.metalness = 0.9;
      child.material.roughness = 0.05;
      child.material.envMapIntensity = 2;
    }
  });

  currentModelGroup.add(m);
  scene.add(currentModelGroup);
}

function transitionToModel(fromIndex, toIndex) {
  if (isAnimating) return;
  isAnimating = true;

  if (controls) controls.autoRotate = false;

  const currentSrc = preloadedModels[fromIndex];
  const nextSrc = preloadedModels[toIndex];
  if (!currentSrc || !nextSrc) { isAnimating = false; return; }

  const fromTheme = THEMES[flavorNames[fromIndex]];
  const toTheme = THEMES[flavorNames[toIndex]];

  // Remove the existing group from scene
  if (currentModelGroup) {
    scene.remove(currentModelGroup);
    currentModelGroup = null;
  }

  const duration = 0.8;
  let elapsed = 0;

  const group = new THREE.Group();

  const cloneA = currentSrc.clone();
  cloneA.traverse(c => {
    if (c.isMesh && c.material) {
      c.material = c.material.clone();
      c.material.transparent = true;
      c.material.opacity = 1;
      c.material.metalness = 0.9;
      c.material.roughness = 0.05;
      c.material.envMapIntensity = 2;
    }
  });

  const cloneB = nextSrc.clone();
  cloneB.traverse(c => {
    if (c.isMesh && c.material) {
      c.material = c.material.clone();
      c.material.transparent = true;
      c.material.opacity = 0;
      c.material.metalness = 0.9;
      c.material.roughness = 0.05;
      c.material.envMapIntensity = 2;
    }
  });

  group.add(cloneA);
  group.add(cloneB);
  scene.add(group);

  function tick() {
    elapsed += clock.getDelta();
    const t = Math.min(elapsed / duration, 1);
    const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

    group.rotation.y = ease * Math.PI * 2;

    const fadeT = Math.min(Math.max((t - 0.3) / 0.4, 0), 1);
    cloneA.traverse(c => { if (c.isMesh && c.material) c.material.opacity = 1 - fadeT; });
    cloneB.traverse(c => { if (c.isMesh && c.material) c.material.opacity = fadeT; });

    const bgC = lerpHex(fromTheme.bg, toTheme.bg, ease);
    const blurC = lerpHex(fromTheme.blur, toTheme.blur, ease);
    body.style.background = bgC;
    bgBase.style.background = `radial-gradient(circle, ${blurC}66 0%, transparent 70%)`;
    blurCircle.style.background = blurC;
    document.documentElement.style.setProperty("--bg", bgC);
    document.documentElement.style.setProperty("--blur", blurC);

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      scene.remove(group);
      currentModelGroup = new THREE.Group();
      const final = nextSrc.clone();
      final.traverse(c => {
        if (c.isMesh && c.material) {
          c.material.metalness = 0.9;
          c.material.roughness = 0.05;
          c.material.envMapIntensity = 2;
        }
      });
      currentModelGroup.add(final);
      scene.add(currentModelGroup);

      activeIndex = toIndex;
      isAnimating = false;
      if (controls) controls.autoRotate = true;

      applyTheme(flavorNames[activeIndex]);
      updateFruits(flavorNames[activeIndex]);
    }
  }

  clock.getDelta();
  tick();
}

// --- Navigation ---
function rotateCarousel(dir) {
  if (isAnimating) return;
  const target = dir === "next" ? (activeIndex - 1 + 4) % 4 : (activeIndex + 1) % 4;
  transitionToModel(activeIndex, target);
}

function goToIndex(index) {
  if (isAnimating || index === activeIndex) return;
  const len = flavorNames.length;
  let diff = index - activeIndex;
  if (diff > len / 2) diff -= len;
  if (diff < -len / 2) diff += len;
  transitionToModel(activeIndex, index);
}

// --- Animation Loop ---
function animate() {
  requestAnimationFrame(animate);

  if (currentModelGroup) {
    const time = clock.getElapsedTime();
    currentModelGroup.position.y = Math.sin(time * 0.6) * 0.05;
    currentModelGroup.rotation.x = Math.sin(time * 0.4) * 0.015;
    currentModelGroup.rotation.z = Math.cos(time * 0.3) * 0.015;
  }

  controls.update();
  renderer.render(scene, camera);
}

// --- Theme ---
function applyTheme(name) {
  const theme = THEMES[name];
  if (!theme) return;
  currentTheme = theme;

  const root = document.documentElement;
  root.style.setProperty("--bg", theme.bg);
  root.style.setProperty("--blur", theme.blur);
  root.style.setProperty("--btn-bg", theme.btnBg);
  root.style.setProperty("--btn-text", theme.btnText);

  body.style.background = theme.bg;
  bgBase.style.background = `radial-gradient(circle, ${theme.blur}66 0%, transparent 70%)`;
  blurCircle.style.background = theme.blur;



  sizeBtns.forEach(b => {
    b.style.background = b.classList.contains("selected") ? theme.btnBg : theme.bg;
    b.style.color = b.classList.contains("selected") ? theme.bg : theme.btnText;
  });

  productBtn.style.background = theme.btnBg;
  productBtn.style.color = theme.btnText;

  $$(".social-popup h3").forEach(e => e.style.color = theme.bg);
  $$(".social-link").forEach(e => e.style.background = theme.bg);

  updateProductInfo(name);
}

function updateProductInfo(name) {
  const data = JUICE_DATA[name];
  if (!data) return;
  const wrap = productTitle.parentElement;
  wrap.style.transition = "opacity 0.4s, transform 0.4s";
  wrap.style.opacity = "0";
  wrap.style.transform = "translateY(10px)";
  setTimeout(() => {
    productTitle.textContent = data.title;
    productDesc.textContent = data.desc;
    wrap.style.opacity = "1";
    wrap.style.transform = "translateY(0)";
  }, 150);
}

// --- Ice Cubes ---
function generateIce() {
  const c = $("#ice-columns");
  if (!c) return;
  ["left", "right"].forEach(side => {
    const col = document.createElement("div");
    col.className = `ice-column ${side}`;
    if (isMobile()) col.style.display = "none";

    const cubeN = isMobile() ? 6 : 8;
    const leafN = isMobile() ? 10 : 14;
    const items = [];

    for (let i = 0; i < cubeN; i++) {
      items.push({
        t: "cube", pos: i * 95 / Math.max(cubeN - 1, 1),
        sz: rand(side === "left" ? 40 : 50, side === "left" ? 80 : 90),
        delay: rand(0, 2) + (side === "right" ? 0.5 : 0),
        rot: (side === "left" ? -1 : 1) * rand(0, 40),
        fx: coin(), fy: coin(), op: rand(0.6, 0.9)
      });
    }
    for (let i = 0; i < leafN; i++) {
      items.push({
        t: "leaf", v: (i % 2) + 1, pos: i * 95 / Math.max(leafN - 1, 1),
        sz: rand(side === "left" ? 45 : 50, side === "left" ? 90 : 100),
        delay: rand(0, 2) + (side === "right" ? 0.5 : 0),
        rot: (side === "left" ? -1 : 1) * rand(0, 50),
        fx: coin(), fy: coin(), op: rand(0.5, 0.85)
      });
    }
    items.sort((a, b) => b.sz - a.sz);
    items.forEach(el => {
      const d = document.createElement("div");
      d.className = "ice-element";
      d.style.cssText = `
        ${side}: ${rand(0, 30)}%;
        top: ${el.pos}%;
        width: ${el.sz}px; height: ${el.sz}px;
        z-index: ${Math.floor(el.sz / 10) + 5};
        opacity: ${el.op};
        transform: rotate(${el.rot}deg) scaleX(${el.fx}) scaleY(${el.fy});
        animation-delay: ${el.delay}s;
      `;
      const img = document.createElement("img");
      img.src = el.t === "cube" ? "assets/images/ice/cube.webp" : `assets/images/leaf/${el.v}.png`;
      img.alt = el.t;
      img.draggable = false;
      d.appendChild(img);
      col.appendChild(d);
    });
    c.appendChild(col);
  });
}

const rand = (min, max) => Math.floor(Math.random() * (max - min)) + min;
const coin = () => Math.random() > 0.5 ? 1 : -1;

// --- Floating Fruits ---
const fruitSrc = {
  "Lemon Ginger": "assets/images/fruit/lemon.png",
  "Blueberry Açai": "assets/images/fruit/blueberry.png",
  "Mango Burst": "assets/images/fruit/mango.png",
  "Raspberry Rosé": "assets/images/fruit/raspberry.png"
};

function updateFruits(name) {
  const old = document.querySelector(".floating-fruits-wrap");
  if (old) old.remove();

  const wrap = document.createElement("div");
  wrap.className = "floating-fruits-wrap";
  const src = fruitSrc[name];
  if (!src) return;

  const isM = isMobile();
  const cfgs = [
    { x: isM ? "-10%" : "-65%", y: "30%", sz: Math.round(isM ? 72 : 120), rot: "150deg", bl: isM ? 1.4 : 2 },
    { x: isM ? "-10%" : "-55%", y: "70%", sz: Math.round(isM ? 130 : 216), rot: "165deg", bl: isM ? 0.5 : 0.7 },
    { x: isM ? "85%" : "120%", y: "30%", sz: Math.round(isM ? 130 : 216), rot: "-30deg", bl: isM ? 0.7 : 1 },
    { x: isM ? "85%" : "120%", y: "70%", sz: Math.round(isM ? 72 : 120), rot: "-15deg", bl: isM ? 1 : 1.5 }
  ];

  cfgs.forEach(cfg => {
    const el = document.createElement("div");
    el.className = "floating-fruit";
    el.style.cssText = `
      left: ${cfg.x}; top: ${cfg.y};
      width: ${cfg.sz}px; height: ${cfg.sz}px;
      transform: translate(-50%,-50%) rotate(${cfg.rot}) scale(1);
      filter: blur(${cfg.bl}px); opacity: 1; z-index: 20;
    `;
    const img = document.createElement("img");
    img.src = src; img.alt = name;
    img.style.cssText = "width:100%;height:100%;object-fit:contain;pointer-events:none";
    img.draggable = false;
    el.appendChild(img);
    wrap.appendChild(el);
  });

  const cw = $("#canvas-wrap");
  if (cw) cw.parentElement.appendChild(wrap);
}

// --- Dropdowns ---
function closeAll() {
  [dropdownAccount, dropdownCart, mobileMenu, socialPopup].forEach(e => e && e.classList.remove("active"));
  dropdownOverlay.classList.remove("active");
  activeDropdown = null;
}

function toggleDrop(el, name) {
  if (activeDropdown === name) { closeAll(); return; }
  closeAll();
  el.classList.add("active");
  dropdownOverlay.classList.add("active");
  activeDropdown = name;
}

function renderCart() {
  if (!cartItemsEl) return;
  cartItemsEl.innerHTML = "";
  let t = 0;
  CART_ITEMS.forEach(item => {
    t += item.price * item.qty;
    const d = document.createElement("div");
    d.className = "cart-item";
    d.innerHTML = `
      <div class="cart-item-img" style="background-image:url(${item.img})"></div>
      <div class="cart-item-info">
        <div class="cart-item-name">${item.name}</div>
        <div class="cart-item-meta">Qty: ${item.qty}</div>
      </div>
      <div class="cart-item-price">$${item.price.toFixed(2)}</div>`;
    cartItemsEl.appendChild(d);
  });
  if (cartTotal) cartTotal.textContent = `$${t.toFixed(2)}`;
}

// --- Init ---
function init() {
  generateIce();
  renderCart();
  initScene();
  preloadAllModels();
  animate();



  prevBtn.addEventListener("click", () => rotateCarousel("prev"));
  nextBtn.addEventListener("click", () => rotateCarousel("next"));

  let lastScroll = 0;
  window.addEventListener("wheel", e => {
    if (isAnimating) return;
    const now = Date.now();
    if (now - lastScroll < 800) return;
    lastScroll = now;
    if (e.deltaY > 0 || e.deltaX > 0) rotateCarousel("prev");
    else rotateCarousel("next");
  }, { passive: true });

  window.addEventListener("keydown", e => {
    if (isAnimating) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); rotateCarousel("next"); }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); rotateCarousel("prev"); }
  });

  sizeBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      sizeBtns.forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      btn.style.background = currentTheme.btnBg;
      btn.style.color = currentTheme.bg;
      sizeBtns.forEach(b => {
        if (!b.classList.contains("selected")) {
          b.style.background = currentTheme.bg;
          b.style.color = currentTheme.btnText;
        }
      });
    });
  });

  accountBtn.addEventListener("click", e => { e.stopPropagation(); toggleDrop(dropdownAccount, "account"); });
  cartBtn.addEventListener("click", e => { e.stopPropagation(); toggleDrop(dropdownCart, "cart"); });
  mobileMenuBtn.addEventListener("click", e => { e.stopPropagation(); toggleDrop(mobileMenu, "menu"); });
  dropdownOverlay.addEventListener("click", closeAll);

  document.addEventListener("click", e => {
    if (!activeDropdown) return;
    const sets = [
      [dropdownAccount, accountBtn],
      [dropdownCart, cartBtn],
      [mobileMenu, mobileMenuBtn],
      [socialPopup, scrollBtnInner]
    ];
    const inside = sets.some(([el, btn]) => (el && el.contains(e.target)) || (btn && btn.contains(e.target)));
    if (!inside) closeAll();
  });

  scrollBtnInner.addEventListener("click", e => {
    e.stopPropagation();
    const rect = scrollBtnInner.getBoundingClientRect();
    socialPopup.style.cssText = `bottom: ${window.innerHeight - rect.top + 10}px; right: ${window.innerWidth - rect.right}px;`;
    const isActive = socialPopup.classList.contains("active");
    closeAll();
    if (!isActive) { socialPopup.classList.add("active"); dropdownOverlay.classList.add("active"); activeDropdown = "social"; }
  });

  const mAcc = document.getElementById("mobileAccountBtn");
  const mCartBtnEl = document.getElementById("mobileCartBtn");
  if (mAcc) mAcc.addEventListener("click", e => { e.stopPropagation(); closeAll(); toggleDrop(dropdownAccount, "account"); });
  if (mCartBtnEl) mCartBtnEl.addEventListener("click", e => { e.stopPropagation(); closeAll(); toggleDrop(dropdownCart, "cart"); });

  window.addEventListener("resize", () => updateFruits(flavorNames[activeIndex]));
}

document.addEventListener("DOMContentLoaded", init);
