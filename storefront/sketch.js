// Happy Rolls — Storefront
// Web port (p5.js) of Michael Wolters' Processing sketch
// "Storefront - Introduction to Programming final assignment".
// Logic, layout constants and assets are kept faithful to the original .pde files.

const W = 576, H = 768;
const foodTypes = ["Avocado", "Hosomaki", "Onigiri", "Salmon", "Takoyaki", "Tuna", "Ramen"];

let normalCapacity = 5;
let rushHourCapacity = 8;
let rushHourMode = false;
let customers = [];
let customerManager, menu, backgroundObj, building, neonSign, weather, ui, audio;
let jerseyFont;
let foodImages = [];
let customerFrames = [];
let buildingImage, restaurantImage, sidewalkImage;
let rainSound;

// Resolve an asset path to a blob URL when media is embedded (media-data.js),
// otherwise fall back to the plain relative path for local development.
const _blobUrls = {};
function assetUrl(path) {
  const store = window.MEDIA_DATA || {};
  const entry = store[path];
  if (!entry) return path;
  if (_blobUrls[path]) return _blobUrls[path];
  const bin = atob(entry.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  _blobUrls[path] = URL.createObjectURL(new Blob([bytes], { type: entry.mime }));
  return _blobUrls[path];
}

function preload() {
  jerseyFont = loadFont(assetUrl("assets/fonts/Jersey10-Regular.ttf"));
  buildingImage = loadImage(assetUrl("assets/building/building.png"));
  restaurantImage = loadImage(assetUrl("assets/building/restaurant.png"));
  sidewalkImage = loadImage(assetUrl("assets/building/sidewalk.png"));
  foodImages = foodTypes.map((f) => loadImage(assetUrl(`assets/food/${f}.png`)));
  customerFrames = [];
  for (let type = 1; type <= 5; type++) {
    const frames = [];
    for (let frame = 1; frame <= 8; frame++) {
      frames.push(loadImage(assetUrl(`assets/customers/Customer${type}_${frame}.png`)));
    }
    customerFrames.push(frames);
  }
}

function setup() {
  const canvas = createCanvas(W, H);
  canvas.parent("canvas-holder");
  pixelDensity(1);
  noSmooth();
  colorMode(HSB, 360, 100, 100, 100);
  customerManager = new CustomerManager();
  menu = new Menu();
  backgroundObj = new Background();
  building = new Building();
  neonSign = new NeonSign();
  weather = new Weather();
  ui = new UI();
  audio = new AudioManager();
  // Load rain sound outside preload so it never blocks the sketch.
  loadSound(assetUrl("assets/audio/rain.mp3"), (s) => { rainSound = s; }, () => {});
  wireButtons();
}

function getActiveCapacity() {
  return rushHourMode ? rushHourCapacity : normalCapacity;
}

function draw() {
  backgroundObj.update();
  backgroundObj.displayBackground();
  building.displayRestaurant();
  building.displaySidewalk(backgroundObj.transitionProgress);
  customerManager.update();
  for (const c of customers) { c.update(); c.display(); }
  building.displayBuilding(backgroundObj.transitionProgress);
  neonSign.update(backgroundObj.transitionProgress);
  neonSign.display();
  menu.update();
  menu.display();
  weather.update();
  weather.display();
  ui.display();
  audio.update(weather.isRaining);
}

// --- interaction -----------------------------------------------------------

function canvasPoint() {
  // Map CSS-scaled mouse coordinates back to sketch coordinates.
  const c = document.querySelector("#canvas-holder canvas");
  const rect = c.getBoundingClientRect();
  return {
    x: (mouseX / rect.width) * W,
    y: (mouseY / rect.height) * H,
  };
}

function mousePressed() {
  userStartAudio();
  const { x, y } = canvasPoint();
  if (x < 0 || x > W || y < 0 || y > H) return;
  const clickedFoodIndex = menu.checkClick(x, y);
  if (clickedFoodIndex !== -1) {
    for (const c of customers) {
      c.foodTypeIndex = clickedFoodIndex;
      c.displayFood();
    }
    menu.close();
  }
  building.checkLightClick(x, y);
}

function keyPressed() {
  userStartAudio();
  const k = key.toLowerCase();
  if (k === "c") backgroundObj.toggleDayNight();
  if (k === "r") weather.toggle();
  if (k === "m") menu.toggle();
  if (keyCode === ESCAPE) ui.toggleOverlay();
  if (k === "h" && !rushHourMode) rushHourMode = true;
  syncButtons();
}

function wireButtons() {
  document.querySelectorAll("#controls button").forEach((btn) => {
    btn.addEventListener("click", () => {
      userStartAudio();
      const a = btn.dataset.action;
      if (a === "daynight") backgroundObj.toggleDayNight();
      if (a === "rain") weather.toggle();
      if (a === "menu") menu.toggle();
      if (a === "rush") rushHourMode = true;
      if (a === "help") ui.toggleOverlay();
      syncButtons();
    });
  });
}

function syncButtons() {
  const state = {
    daynight: backgroundObj.isNight,
    rain: weather.isRaining,
    menu: menu.isOpen,
    rush: rushHourMode,
    help: ui.showOverlay,
  };
  document.querySelectorAll("#controls button").forEach((btn) => {
    btn.classList.toggle("active", !!state[btn.dataset.action]);
  });
}

// --- Background ------------------------------------------------------------

class Background {
  constructor() {
    this.isNight = false;
    this.transitionProgress = 0;
    this.transitionSpeed = 1.0 / (60 * 3.5);
    this.day = [203, 40, 100];
    this.night = [240, 87, 52];
    this.current = [...this.day];
    this.numStars = 50;
    this.starSize = 3;
    this.stars = Array.from({ length: this.numStars }, () => [random(W), random(H * 0.7)]);
  }
  toggleDayNight() { this.isNight = !this.isNight; }
  update() {
    const target = this.isNight ? 1 : 0;
    if (this.transitionProgress < target) {
      this.transitionProgress = min(target, this.transitionProgress + this.transitionSpeed);
    } else if (this.transitionProgress > target) {
      this.transitionProgress = max(target, this.transitionProgress - this.transitionSpeed);
    }
    this.current = this.day.map((d, i) => lerp(d, this.night[i], this.transitionProgress));
  }
  displayBackground() {
    background(this.current[0], this.current[1], this.current[2]);
    const starOpacity = this.transitionProgress * 100;
    noStroke();
    fill(0, 0, 100, starOpacity);
    for (const [x, y] of this.stars) rect(x, y, this.starSize, this.starSize);
  }
}

// --- Building --------------------------------------------------------------

class Building {
  constructor() {
    this.light = [25, 190, 500, 330];
    this.lightOn = false;
  }
  displayBuilding(transitionProgress) {
    const brightness = lerp(100, 60, transitionProgress);
    tint(0, 0, brightness);
    noStroke();
    if (this.lightOn) fill(37, 38, 95); else fill(0, 0, 0);
    rect(this.light[0], this.light[1], this.light[2], this.light[3]);
    image(buildingImage, 0, 0, W, H);
    noTint();
  }
  checkLightClick(mx, my) {
    if (ui.showOverlay || menu.isOpen) return;
    const [x, y, w, h] = this.light;
    if (mx >= x && mx <= x + w && my >= y && my <= y + h) this.lightOn = !this.lightOn;
  }
  displayRestaurant() { image(restaurantImage, 0, 0, W, H); }
  displaySidewalk(transitionProgress) {
    tint(0, 0, lerp(100, 60, transitionProgress));
    image(sidewalkImage, 0, 0, W, H);
    noTint();
  }
}

// --- Neon sign -------------------------------------------------------------

class NeonSign {
  constructor() {
    this.brightnessMultiplier = 1;
    this.flickerTimer = 0;
    this.transitionProgress = 0;
  }
  update(p) { this.transitionProgress = p; }
  neonFlicker() {
    if (random(100) < 2) this.flickerTimer = random(1, 4);
    if (this.flickerTimer > 0) {
      this.brightnessMultiplier = random(0.3, 0.7);
      this.flickerTimer--;
    } else {
      this.brightnessMultiplier = 1;
    }
  }
  display() {
    this.neonFlicker();
    const brightness = 100 * lerp(0.5, 1, this.transitionProgress) * this.brightnessMultiplier;
    push();
    textAlign(CENTER, TOP);
    textFont(jerseyFont);
    textSize(56);
    fill(176, 100, brightness);
    text("Happy Rolls", W / 2, 450);
    pop();
  }
}

// --- Weather ---------------------------------------------------------------

class Weather {
  constructor() {
    this.isRaining = false;
    this.numDrops = 40;
    this.rainWidth = 2;
    this.rainHeight = 10;
    this.drops = Array.from({ length: this.numDrops }, () => ({
      x: random(W), y: random(-H, H), speed: random(4, 8),
    }));
  }
  toggle() { this.isRaining = !this.isRaining; }
  update() {
    if (!this.isRaining) return;
    for (const d of this.drops) {
      d.y += d.speed;
      if (d.y > H) { d.y = -this.rainHeight; d.x = random(W); }
    }
  }
  display() {
    if (!this.isRaining) return;
    noStroke();
    fill(0, 0, 100, 60);
    for (const d of this.drops) rect(d.x, d.y, this.rainWidth, this.rainHeight);
  }
}

// --- Customers -------------------------------------------------------------

class Customer {
  constructor(customerType) {
    this.maxX = 515;
    this.minY = 620;
    this.maxY = 645;
    this.sidewalkY = 680;
    this.doorX = 100;
    this.outsideX = -25;
    this.transitionSpeed = 0.08;
    this.posX = this.outsideX;
    this.posY = this.sidewalkY;
    this.speed = random(0.2, 0.35);
    this.targetY = this.posY;
    this.laneTimer = random(120, 300);
    this.avatarFrames = customerFrames[customerType - 1];
    this.currentFrame = 0;
    this.frameCounter = 0;
    this.frameDelay = 10;
    this.foodTypeIndex = 0;
    this.foodImage = null;
    this.direction = 1;
    this.state = "walking_to_door";
    this.waitTimer = 0;
  }
  update() {
    const fn = {
      walking_to_door: () => this.updateWalkingToDoor(),
      entering_door: () => this.updateEnteringDoor(),
      inside: () => this.updateInside(),
      exiting_door: () => this.updateExitingDoor(),
      walking_away: () => this.updateWalkingAway(),
      waiting_outside: () => this.updateWaitingOutside(),
    }[this.state];
    if (fn) fn();
    this.frameCounter++;
    if (this.frameCounter >= this.frameDelay) {
      this.currentFrame = (this.currentFrame + 1) % this.avatarFrames.length;
      this.frameCounter = 0;
    }
  }
  updateWalkingToDoor() {
    this.posX += this.speed * this.direction;
    if (this.posX >= this.doorX) {
      this.posX = this.doorX;
      this.state = "entering_door";
      this.targetY = this.maxY;
    }
  }
  updateEnteringDoor() {
    const d = this.targetY - this.posY;
    if (abs(d) > 1) this.posY += d * this.transitionSpeed;
    else { this.posY = this.maxY; this.state = "inside"; this.displayFood(); }
  }
  updateInside() {
    this.posX += this.speed * this.direction;
    this.updateLaneMovement();
    if (this.direction === -1 && this.posX <= this.doorX) {
      this.state = "exiting_door";
      this.targetY = this.sidewalkY;
      return;
    }
    if (this.posX > this.maxX) { this.posX = this.maxX; this.direction = -1; }
    this.posY = constrain(this.posY, this.minY, this.maxY);
    if (this.posY <= this.minY || this.posY >= this.maxY) this.targetY = this.posY;
  }
  updateExitingDoor() {
    const d = this.targetY - this.posY;
    if (abs(d) > 1) this.posY += d * this.transitionSpeed;
    else { this.posY = this.sidewalkY; this.state = "walking_away"; this.direction = -1; }
  }
  updateWalkingAway() {
    this.posX += this.speed * this.direction;
    this.posY = constrain(this.posY + random(-0.15, 0.15), this.sidewalkY - 5, this.sidewalkY + 5);
    if (this.posX <= this.outsideX) {
      this.posX = this.outsideX;
      this.state = "waiting_outside";
      this.waitTimer = random(180, 480);
      this.foodImage = null;
    }
  }
  updateWaitingOutside() {
    this.waitTimer--;
    if (this.waitTimer <= 0) {
      this.state = "walking_to_door";
      this.direction = 1;
      this.posX = this.outsideX;
      this.posY = this.sidewalkY;
    }
  }
  updateLaneMovement() {
    this.laneTimer--;
    if (this.laneTimer <= 0) {
      const r = random(1);
      if (r < 0.4) this.targetY = this.posY - random(5, 15);
      else if (r < 0.8) this.targetY = this.posY + random(5, 15);
      else this.targetY = this.posY + random(-5, 5);
      this.targetY = constrain(this.targetY, this.minY, this.maxY);
      this.laneTimer = random(120, 180);
    }
    const d = this.targetY - this.posY;
    if (abs(d) > 1) this.posY += d * 0.02;
  }
  display() {
    push();
    translate(this.posX, this.posY);
    scale(this.direction, 1);
    imageMode(CENTER);
    image(this.avatarFrames[this.currentFrame], 0, 0, 89.6, 89.6);
    if (this.foodImage) image(this.foodImage, 20, 25, 33, 33);
    pop();
    imageMode(CORNER);
  }
  displayFood() {
    this.foodImage = (this.state === "inside" && this.foodTypeIndex >= 0 && this.foodTypeIndex < foodTypes.length)
      ? foodImages[this.foodTypeIndex] : null;
  }
}

class CustomerManager {
  constructor() {
    this.spawnTimer = 0;
    this.nextSpawnTime = random(120, 180);
  }
  update() {
    this.spawnTimer++;
    if (this.spawnTimer >= this.nextSpawnTime) {
      if (customers.length < getActiveCapacity()) {
        customers.push(new Customer(int(random(1, 6))));
      }
      this.spawnTimer = 0;
      this.nextSpawnTime = random(240, 360);
    }
  }
}

// --- Menu ------------------------------------------------------------------

class Menu {
  constructor() {
    this.cols = 4;
    this.rows = 2;
    this.isOpen = false;
    this.animationProgress = 0;
    this.targetProgress = 0;
    this.animationSpeed = 0.15;
    this.overlayWidth = W * 0.75;
    this.overlayHeight = H * 0.6;
    this.overlayX = (W - this.overlayWidth) / 2;
    this.overlayY = (H - this.overlayHeight) / 2;
    this.cellPadding = 15;
    const gridWidth = this.overlayWidth - 60;
    const gridHeight = this.overlayHeight - 120;
    this.cellWidth = (gridWidth - (this.cols - 1) * this.cellPadding) / this.cols;
    this.cellHeight = (gridHeight - (this.rows - 1) * this.cellPadding) / this.rows;
    this.gridStartX = this.overlayX + 30;
    this.gridStartY = this.overlayY + 80;
  }
  update() {
    if (abs(this.animationProgress - this.targetProgress) > 0.01) {
      this.animationProgress = lerp(this.animationProgress, this.targetProgress, this.animationSpeed);
    } else {
      this.animationProgress = this.targetProgress;
    }
  }
  toggle() {
    this.isOpen = !this.isOpen;
    this.targetProgress = this.isOpen ? 1 : 0;
  }
  close() { this.isOpen = false; this.targetProgress = 0; syncButtons(); }
  cellPosition(index) {
    const col = index % this.cols;
    const row = int(index / this.cols);
    return [
      this.gridStartX + col * (this.cellWidth + this.cellPadding),
      this.gridStartY + row * (this.cellHeight + this.cellPadding),
    ];
  }
  display() {
    if (this.animationProgress <= 0.01) return;
    push();
    const slideOffset = W * (1.0 - this.animationProgress);
    translate(slideOffset, 0);
    fill(0, 0, 0, 70 * this.animationProgress);
    noStroke();
    rect(-slideOffset, 0, W, H);
    fill(0, 0, 15);
    rect(this.overlayX - 4, this.overlayY - 4, this.overlayWidth + 8, this.overlayHeight + 8, 8);
    fill(30, 25, 92);
    rect(this.overlayX, this.overlayY, this.overlayWidth, this.overlayHeight, 5);
    stroke(0, 60, 45);
    strokeWeight(2);
    line(this.overlayX + 20, this.overlayY + 60, this.overlayX + this.overlayWidth - 20, this.overlayY + 60);
    textFont(jerseyFont);
    textSize(32);
    textAlign(CENTER, TOP);
    fill(0, 0, 20);
    noStroke();
    text("MENU", W / 2, this.overlayY + 20);
    for (let i = 0; i < foodTypes.length; i++) {
      const [x, y] = this.cellPosition(i);
      this.drawFoodCell(x, y, i);
    }
    textFont(jerseyFont);
    textSize(14);
    textAlign(CENTER, BOTTOM);
    fill(0, 0, 40);
    text("Press M to close", W / 2, this.overlayY + this.overlayHeight - 15);
    pop();
  }
  drawFoodCell(x, y, index) {
    const w = this.cellWidth, h = this.cellHeight;
    push();
    fill(40, 15, 98);
    stroke(0, 0, 30);
    strokeWeight(2);
    rect(x, y, w, h, 5);
    const imageSize = min(w, h * 0.6) - 20;
    imageMode(CENTER);
    if (foodImages[index]) image(foodImages[index], x + w / 2, y + h * 0.35, imageSize, imageSize);
    imageMode(CORNER);
    textFont(jerseyFont);
    textSize(16);
    textAlign(CENTER, CENTER);
    fill(0, 0, 20);
    noStroke();
    text(foodTypes[index], x + w / 2, y + h * 0.8);
    pop();
  }
  checkClick(mx, my) {
    if (this.animationProgress < 1) return -1;
    for (let i = 0; i < foodTypes.length; i++) {
      const [x, y] = this.cellPosition(i);
      if (mx >= x && mx <= x + this.cellWidth && my >= y && my <= y + this.cellHeight) return i;
    }
    return -1;
  }
}

// --- UI / help overlay -----------------------------------------------------

class UI {
  constructor() {
    this.showOverlay = false;
    this.helpInstructions = [
      "C - Toggle Day/Night",
      "R - Toggle Rain",
      "M - Toggle Restaurant Menu",
      "H - Activate Rush Hour Mode",
      "Click on building windows to toggle the lights",
      "ESC - Close Help",
    ];
  }
  toggleOverlay() { this.showOverlay = !this.showOverlay; }
  display() {
    push();
    textFont(jerseyFont);
    textSize(16);
    textAlign(RIGHT, BOTTOM);
    fill(0, 0, 100);
    text("Press ESC for Help", W - 15, H - 15);
    pop();
    if (this.showOverlay) this.displayOverlay();
  }
  displayOverlay() {
    push();
    fill(0, 0, 0, 80);
    rect(0, 0, W, H);
    const panelWidth = 300;
    const panelHeight = 50 + this.helpInstructions.length * 20 + 20;
    const panelX = (W - panelWidth) / 2;
    const panelY = (H - panelHeight) / 2;
    fill(0, 0, 20);
    rect(panelX - 4, panelY - 4, panelWidth + 8, panelHeight + 8);
    fill(40, 20, 95);
    rect(panelX, panelY, panelWidth, panelHeight);
    textFont(jerseyFont);
    textSize(24);
    textAlign(CENTER, TOP);
    fill(0, 0, 20);
    text("CONTROLS", W / 2, panelY + 15);
    textSize(16);
    textAlign(LEFT, TOP);
    this.helpInstructions.forEach((line, i) => {
      text(line, panelX + 20, panelY + 50 + i * 20);
    });
    pop();
  }
}

// --- Audio -----------------------------------------------------------------

class AudioManager {
  constructor() {
    this.vol = 0;
    this.fade = 0.1;
    this.started = false;
  }
  update(isRaining) {
    if (!rainSound || !rainSound.isLoaded()) return;
    if (!this.started && getAudioContext().state === "running") {
      rainSound.loop();
      rainSound.setVolume(0);
      this.started = true;
    }
    if (!this.started) return;
    const target = isRaining ? 0.6 : 0.0;
    this.vol += (target - this.vol) * this.fade;
    rainSound.setVolume(this.vol);
  }
}
