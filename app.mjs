import {
  SPIN_DURATION_MS,
  UNLOCK_ROTATION,
  advanceSpin,
  applyDrag,
  createIntroState,
  releaseDrag,
  resetIntroState,
} from './intro-state.mjs';
import {
  GALLERY_ITEMS,
  GALLERY_ORDER,
  createGalleryState,
  getGalleryDragDistance,
  getGalleryView,
  isGalleryTap,
  moveGallery,
  resolveGallerySwipe,
} from './gallery-state.mjs';
import { getMotionProfile } from './motion-profile.mjs';

const shell = document.querySelector('#launch-shell');
const stage = document.querySelector('#intro-stage');
const ringLayer = document.querySelector('#ring-layer');
const ringShards = document.querySelector('#ring-shards');
const centerShards = document.querySelector('#center-shards');
const appScreen = document.querySelector('#app-screen');
const galleryViewport = document.querySelector('#gallery-viewport');
const galleryTrack = document.querySelector('#gallery-track');
const galleryCards = Array.from(document.querySelectorAll('.gallery-card'));
const galleryCount = document.querySelector('#gallery-count');
const galleryTitle = document.querySelector('#gallery-title');
const galleryCopy = document.querySelector('#gallery-copy');
const galleryHint = document.querySelector('#gallery-hint');
const galleryOrder = document.querySelector('#gallery-order');
const galleryStatus = document.querySelector('#gallery-status');
const galleryScreen = document.querySelector('#gallery-screen');
const detailParticles = document.querySelector('#detail-particles');
const detailScreen = document.querySelector('#detail-screen');
const detailScroll = document.querySelector('#detail-scroll');
const detailImage = document.querySelector('#detail-image');
const detailOrder = document.querySelector('#detail-order');
const detailNumber = document.querySelector('#detail-number');
const detailChapter = document.querySelector('#detail-chapter');
const detailTitle = document.querySelector('#detail-title');
const detailCopy = document.querySelector('#detail-copy');
const detailStory = document.querySelector('#detail-story');
const detailStoryHeading = document.querySelector('#detail-story-heading');
const detailCharacters = document.querySelector('#detail-characters');
const detailStage = document.querySelector('#detail-stage');
const detailCulturePlace = document.querySelector('#detail-culture-place');
const detailCultureCopy = document.querySelector('#detail-culture-copy');
const detailCultureNote = document.querySelector('#detail-culture-note');
const detailEchoQuote = document.querySelector('#detail-echo-quote');
const detailEchoCopy = document.querySelector('#detail-echo-copy');
const detailEchoQuestion = document.querySelector('#detail-echo-question');
const detailStatus = document.querySelector('#detail-status');
const detailBack = document.querySelector('#detail-back');
const replay = document.querySelector('#replay');
const gestureTitle = document.querySelector('#gesture-title');
const gestureDetail = document.querySelector('#gesture-detail');
const gestureMeter = document.querySelector('#gesture-meter-fill');
const status = document.querySelector('#status');
const compactMotionQuery = window.matchMedia('(max-width: 759px)');
const motionProfile = getMotionProfile(compactMotionQuery.matches);

if (!motionProfile.animatedFilterBlur) {
  shell.classList.add('compact-motion');
}

const state = createIntroState();
const galleryState = createGalleryState();
const galleryCardMap = new Map(
  galleryCards.map((card) => [card.dataset.galleryId, card]),
);

for (const card of galleryCards) {
  const image = card.querySelector('img');
  const markLoaded = () => card.classList.add('is-loaded');
  const markFailed = () => card.classList.add('is-error');

  image.addEventListener('load', markLoaded, { once: true });
  image.addEventListener('error', markFailed, { once: true });
  if (image.complete) {
    if (image.naturalWidth) markLoaded();
    else markFailed();
  }
}
let pointerActive = false;
let lastPointerX = 0;
let lastPointerY = 0;
let animationFrame = 0;
let revealTimer = 0;
let galleryPointerActive = false;
let galleryGesture = null;
let galleryCommitTimer = 0;
let galleryReleaseTimer = 0;
let galleryRenderFrame = 0;
let pendingGalleryProgress = 0;
let pendingGalleryDirection = 0;
let galleryLayoutKey = '';
let detailOpenTimer = 0;
let detailResetTimer = 0;
let detailPrefetchTimer = 0;
const prefetchedDetailSources = new Set();

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function pointOnCircle(angleDegrees, radiusPercent) {
  const radians = (angleDegrees * Math.PI) / 180;
  const x = 49.68 + Math.cos(radians) * radiusPercent;
  const y = 49.93 + Math.sin(radians) * radiusPercent;
  return `${x.toFixed(2)}% ${y.toFixed(2)}%`;
}

function buildRingShards() {
  const fragmentCount = motionProfile.ringShardCount;
  const sweep = 360 / fragmentCount;
  const random = seededRandom(903);
  const fragment = document.createDocumentFragment();

  for (let index = 0; index < fragmentCount; index += 1) {
    const start = index * sweep - sweep / 2;
    const end = start + sweep;
    const points = [pointOnCircle(start, 0), pointOnCircle(start, 88.35)];

    for (let arcStep = 1; arcStep <= 6; arcStep += 1) {
      points.push(pointOnCircle(start + (sweep * arcStep) / 6, 88.35));
    }

    points.push(pointOnCircle(end, 0));

    const middle = (start + end) / 2;
    const radians = (middle * Math.PI) / 180;
    const distance = 24 + random() * 34;
    const shard = document.createElement('i');

    shard.className = 'ring-shard';
    shard.style.clipPath = `polygon(${points.join(', ')})`;
    shard.style.setProperty('--x', `${(Math.cos(radians) * distance).toFixed(2)}vmin`);
    shard.style.setProperty('--y', `${(Math.sin(radians) * distance).toFixed(2)}vmin`);
    shard.style.setProperty('--r', `${Math.round((random() - 0.35) * 180)}deg`);
    shard.style.setProperty('--s', (0.46 + random() * 0.48).toFixed(2));
    shard.style.setProperty(
      '--blur',
      `${motionProfile.animatedFilterBlur ? (random() * 1.8).toFixed(2) : 0}px`,
    );
    shard.style.setProperty(
      '--duration',
      `${motionProfile.animatedFilterBlur ? 920 + random() * 340 : 620 + random() * 180}ms`,
    );
    shard.style.setProperty('--delay', `${Math.round(random() * 105)}ms`);
    fragment.append(shard);
  }

  ringShards.replaceChildren(fragment);
}

function buildCenterShards() {
  const columns = motionProfile.centerColumns;
  const rows = motionProfile.centerRows;
  const random = seededRandom(2310);
  const fragment = document.createDocumentFragment();

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const shard = document.createElement('i');
      const directionX = column + 0.5 - columns / 2;
      const directionY = row + 0.5 - rows / 2;
      const length = Math.hypot(directionX, directionY) || 1;
      const distance = 10 + random() * 25;

      shard.className = 'center-shard';
      shard.style.left = `${(column / columns) * 100}%`;
      shard.style.top = `${(row / rows) * 100}%`;
      shard.style.width = `${100 / columns}%`;
      shard.style.height = `${100 / rows}%`;
      shard.style.setProperty('--col', column);
      shard.style.setProperty('--row', row);
      shard.style.setProperty('--x', `${((directionX / length) * distance).toFixed(2)}vmin`);
      shard.style.setProperty('--y', `${((directionY / length) * distance - 5).toFixed(2)}vmin`);
      shard.style.setProperty('--r', `${Math.round((random() - 0.5) * 115)}deg`);
      shard.style.setProperty('--s', (0.7 + random() * 0.48).toFixed(2));
      shard.style.setProperty(
        '--blur',
        `${motionProfile.animatedFilterBlur ? (random() * 1.6).toFixed(2) : 0}px`,
      );
      shard.style.setProperty(
        '--duration',
        `${motionProfile.animatedFilterBlur ? 980 + random() * 360 : 660 + random() * 200}ms`,
      );
      shard.style.setProperty('--delay', `${Math.round(random() * 135)}ms`);
      fragment.append(shard);
    }
  }

  centerShards.replaceChildren(fragment);
}

function signedCircularDistance(index, activeIndex, length) {
  const half = Math.floor(length / 2);
  return ((index - activeIndex + length + half) % length) - half;
}

function getGallerySlots() {
  const slots = new Map(
    GALLERY_ORDER.map((id, index) => [
      id,
      signedCircularDistance(index, galleryState.activeIndex, GALLERY_ORDER.length),
    ]),
  );

  if (galleryState.firstScreen) {
    slots.set('poster-1.6', -1);
    slots.set('poster-1.1', -2);
    slots.set('poster-1.2', -3);
  }

  return slots;
}

function getGalleryCardBox(
  aspect,
  stageWidth = galleryViewport.clientWidth || window.innerWidth,
  stageHeight = galleryViewport.clientHeight || window.innerHeight,
) {
  const compact = stageWidth < 700;
  let height = clamp(stageHeight * (compact ? 0.54 : 0.6), 220, 570);
  let width = height * aspect;
  const maximumWidth =
    stageWidth * (compact ? (aspect > 1.2 ? 0.9 : 0.78) : aspect > 1.2 ? 0.52 : 0.43);
  const maximumHeight = stageHeight * (compact ? 0.52 : 0.62);

  if (width > maximumWidth) {
    width = maximumWidth;
    height = width / aspect;
  }

  if (height > maximumHeight) {
    height = maximumHeight;
    width = height * aspect;
  }

  return {
    width,
    height,
    slotStep: stageWidth * (compact ? 0.7 : 0.37),
  };
}

function getGalleryTransform(distance) {
  const absoluteDistance = Math.abs(distance);
  let scale =
    absoluteDistance <= 1
      ? 1 - absoluteDistance * 0.18
      : 0.82 - (absoluteDistance - 1) * 0.14;
  let opacity;

  if (!motionProfile.animatedFilterBlur) {
    opacity =
      absoluteDistance <= 0.55
        ? 1
        : Math.max(0, 1 - (absoluteDistance - 0.55) / 1.1);
  } else {
    opacity =
      absoluteDistance <= 0.55
        ? 1
        : absoluteDistance <= 1.65
          ? 1 - (absoluteDistance - 0.55) * 0.52
          : Math.max(0, 0.43 - (absoluteDistance - 1.65) * 0.34);
  }
  const blur =
    absoluteDistance < 0.2 ? 0 : Math.min(5, 0.55 * absoluteDistance + 0.4);

  scale = Math.max(0.46, scale);
  opacity = clamp(opacity, 0, 1);

  return {
    scale,
    opacity,
    blur,
    rotateY: motionProfile.animatedFilterBlur ? -distance * 9 : 0,
    y: -Math.min(14, Math.max(0, absoluteDistance - 1) * 10),
  };
}

function renderGallery(progress = 0, direction = 0) {
  const slots = getGallerySlots();
  const stageWidth = galleryViewport.clientWidth || window.innerWidth;
  const stageHeight = galleryViewport.clientHeight || window.innerHeight;
  const nextLayoutKey = `${stageWidth}:${stageHeight}`;
  const layoutChanged = nextLayoutKey !== galleryLayoutKey;
  galleryLayoutKey = nextLayoutKey;

  for (const [id, baseDistance] of slots) {
    const card = galleryCardMap.get(id);
    if (!card) continue;

    const aspect = Number(card.dataset.aspect);
    const box = getGalleryCardBox(aspect, stageWidth, stageHeight);
    const distance = getGalleryDragDistance(baseDistance, direction, progress);
    const absoluteDistance = Math.abs(distance);
    if (layoutChanged) {
      card.style.width = `${box.width.toFixed(2)}px`;
      card.style.height = `${box.height.toFixed(2)}px`;
    }

    const shouldBeVisible =
      absoluteDistance < (motionProfile.animatedFilterBlur ? 2.7 : 1.65);
    if (!shouldBeVisible && card.style.visibility === 'hidden') continue;

    const transform = getGalleryTransform(distance);
    let scale = transform.scale;

    if (aspect > 1.2) {
      scale *= 1 - Math.min(absoluteDistance, 1) * 0.16;
    }

    card.style.opacity = transform.opacity.toFixed(3);
    const filterValue = motionProfile.animatedFilterBlur
      ? `blur(${transform.blur.toFixed(2)}px)`
      : '';
    if (card.style.filter !== filterValue) card.style.filter = filterValue;
    card.style.zIndex = String(Math.round(100 - absoluteDistance * 20));
    const visibility = shouldBeVisible ? 'visible' : 'hidden';
    if (card.style.visibility !== visibility) card.style.visibility = visibility;
    card.style.transform = [
      'translate(-50%, -50%)',
      `translate3d(${(distance * box.slotStep).toFixed(2)}px, ${transform.y.toFixed(2)}px, 0)`,
      `rotateY(${transform.rotateY.toFixed(2)}deg)`,
      `scale(${scale.toFixed(4)})`,
    ].join(' ');

    card.classList.toggle('is-current', absoluteDistance < 0.24);
    card.setAttribute('aria-hidden', absoluteDistance < 0.6 ? 'false' : 'true');
  }
}

function scheduleGalleryRender(progress, direction) {
  pendingGalleryProgress = progress;
  pendingGalleryDirection = direction;

  if (galleryRenderFrame) return;

  galleryRenderFrame = requestAnimationFrame(() => {
    galleryRenderFrame = 0;
    renderGallery(pendingGalleryProgress, pendingGalleryDirection);
  });
}

function cancelScheduledGalleryRender() {
  cancelAnimationFrame(galleryRenderFrame);
  galleryRenderFrame = 0;
}

function updateGalleryCaption() {
  const item = getGalleryView(galleryState).center;
  const orderIndex = GALLERY_ORDER.indexOf(item.id) + 1;

  galleryCount.textContent = item.id === 'main-kv' ? 'MAIN / 07' : `${item.number} / 07`;
  galleryTitle.textContent =
    item.id === 'main-kv' ? item.title : `${item.chapter} · ${item.title}`;
  galleryCopy.textContent = item.detail;
  galleryOrder.textContent = `${String(orderIndex).padStart(2, '0')} / 07`;
  galleryStatus.textContent = `${item.chapter}，${item.title}，共 7 项。`;
  galleryViewport.setAttribute(
    'aria-label',
    `${item.chapter}${item.title}。按住并左右拖动，切换海报与主视觉。`,
  );
  scheduleVisibleDetailPrefetch();
}

function scheduleVisibleDetailPrefetch() {
  clearTimeout(detailPrefetchTimer);
  detailPrefetchTimer = window.setTimeout(prefetchVisibleDetailArtwork, 320);
}

function prefetchVisibleDetailArtwork() {
  if (!shell.classList.contains('app-ready')) return;

  const view = getGalleryView(galleryState);

  for (const item of [view.left, view.center, view.right]) {
    if (prefetchedDetailSources.has(item.detailSrc)) continue;
    prefetchedDetailSources.add(item.detailSrc);
    fetch(item.detailSrc, { cache: 'force-cache', priority: 'low' }).catch(() => {
      prefetchedDetailSources.delete(item.detailSrc);
    });
  }

}

function clearDetailTimers() {
  clearTimeout(detailOpenTimer);
  clearTimeout(detailResetTimer);
  detailOpenTimer = 0;
  detailResetTimer = 0;
}

function buildDetailParticles(item, card) {
  if (!motionProfile.animatedFilterBlur) {
    detailParticles.hidden = true;
    detailParticles.replaceChildren();
    return;
  }

  const rect = card.getBoundingClientRect();
  const columns =
    item.aspect > 1
      ? motionProfile.landscapeParticleColumns
      : motionProfile.portraitParticleColumns;
  const rows =
    item.aspect > 1
      ? motionProfile.landscapeParticleRows
      : motionProfile.portraitParticleRows;
  const random = seededRandom(
    GALLERY_ORDER.indexOf(item.id) * 997 + 1409,
  );
  const fragment = document.createDocumentFragment();

  detailParticles.style.left = `${rect.left}px`;
  detailParticles.style.top = `${rect.top}px`;
  detailParticles.style.width = `${rect.width}px`;
  detailParticles.style.height = `${rect.height}px`;
  detailParticles.style.setProperty('--particle-image', `url("${item.src}")`);
  detailParticles.hidden = false;
  detailParticles.classList.remove('is-running');

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const particle = document.createElement('i');
      const directionX = column + 0.5 - columns / 2;
      const directionY = row + 0.5 - rows / 2;
      const length = Math.hypot(directionX, directionY) || 1;
      const distance = 14 + random() * 40;
      const driftX = (directionX / length) * distance + (random() - 0.5) * 16;
      const driftY = (directionY / length) * distance + (random() - 0.5) * 16;
      const radius = 20 + Math.round(random() * 40);

      particle.className = 'detail-particle';
      particle.style.left = `${(column / columns) * 100}%`;
      particle.style.top = `${(row / rows) * 100}%`;
      particle.style.width = `${100 / columns}%`;
      particle.style.height = `${100 / rows}%`;
      particle.style.backgroundSize = `${columns * 100}% ${rows * 100}%`;
      particle.style.backgroundPosition =
        `${(column / Math.max(columns - 1, 1)) * 100}% ` +
        `${(row / Math.max(rows - 1, 1)) * 100}%`;
      particle.style.borderRadius =
        `${radius}% ${100 - radius}% ${radius}% ${100 - radius}%`;
      particle.style.setProperty('--x', `${driftX.toFixed(2)}vmin`);
      particle.style.setProperty('--y', `${driftY.toFixed(2)}vmin`);
      particle.style.setProperty('--r', `${Math.round((random() - 0.5) * 210)}deg`);
      particle.style.setProperty('--s', (0.2 + random() * 0.65).toFixed(2));
      particle.style.setProperty(
        '--blur',
        `${motionProfile.animatedFilterBlur ? (random() * 3.6).toFixed(2) : 0}px`,
      );
      particle.style.setProperty('--duration', `${900 + Math.round(random() * 100)}ms`);
      fragment.append(particle);
    }
  }

  detailParticles.replaceChildren(fragment);
  requestAnimationFrame(() => {
    requestAnimationFrame(() => detailParticles.classList.add('is-running'));
  });
}

function renderDetailReadingContent(item) {
  detailStoryHeading.textContent =
    item.id === 'main-kv' ? '全剧故事' : '本幕故事';
  const storyFragment = document.createDocumentFragment();

  item.story.forEach((text, index) => {
    const paragraph = document.createElement('p');
    paragraph.textContent = text;
    if (index === 0) paragraph.classList.add('is-lead');
    storyFragment.append(paragraph);
  });

  const characterFragment = document.createDocumentFragment();

  item.characters.forEach((character, index) => {
    const card = document.createElement('article');
    const meta = document.createElement('p');
    const name = document.createElement('h3');
    const role = document.createElement('p');
    const bio = document.createElement('p');

    card.className = 'detail-character-card';
    card.setAttribute('role', 'listitem');
    meta.className = 'detail-character-index';
    meta.textContent = String(index + 1).padStart(2, '0');
    name.textContent = character.name;
    role.className = 'detail-character-role';
    role.textContent = character.role;
    bio.className = 'detail-character-bio';
    bio.textContent = character.bio;
    card.append(meta, name, role, bio);
    characterFragment.append(card);
  });

  detailStory.replaceChildren(storyFragment);
  detailCharacters.replaceChildren(characterFragment);

  const stageFragment = document.createDocumentFragment();

  item.stageHighlights.forEach((highlight, index) => {
    const card = document.createElement('article');
    const count = document.createElement('p');
    const title = document.createElement('h3');
    const copy = document.createElement('p');

    card.className = 'detail-stage-card';
    card.setAttribute('role', 'listitem');
    count.className = 'detail-stage-index';
    count.textContent = String(index + 1).padStart(2, '0');
    title.textContent = highlight.title;
    copy.className = 'detail-stage-copy';
    copy.textContent = highlight.copy;
    card.append(count, title, copy);
    stageFragment.append(card);
  });

  detailStage.replaceChildren(stageFragment);
  detailCulturePlace.textContent = item.culture.place;
  detailCultureCopy.textContent = item.culture.copy;
  detailCultureNote.textContent = item.culture.note;
  detailEchoQuote.textContent = item.echo.quote;
  detailEchoCopy.textContent = item.echo.copy;
  detailEchoQuestion.textContent = item.echo.question;
}

function renderDetailContent(item, card) {
  const imageAlt = card.querySelector('img').alt;

  detailScreen.dataset.detailId = item.id;
  detailScreen.dataset.format = item.detailAspect > 1 ? 'landscape' : 'portrait';
  detailScreen.dataset.prepared = 'true';
  detailImage.decoding = 'async';
  detailImage.src = item.detailSrc;
  detailImage.alt =
    item.id === 'main-kv' ? imageAlt : `${item.chapter}插画：${item.title}`;
  detailNumber.textContent = item.number;
  detailChapter.textContent = item.chapter;
  detailTitle.textContent = item.title;
  detailCopy.textContent = item.detail;
  renderDetailReadingContent(item);
  detailScroll.scrollTop = 0;
  if (motionProfile.animatedFilterBlur) {
    detailScreen.style.setProperty('--detail-watermark', `url("${item.detailSrc}")`);
  }
  detailOrder.textContent =
    item.id === 'main-kv'
      ? 'MAIN / 07'
      : `${item.number} / 07`;
  detailStatus.textContent = `${item.chapter}，${item.title}。`;
}

function openGalleryDetail() {
  if (
    detailScreen.dataset.phase !== 'closed' ||
    !shell.classList.contains('app-ready')
  ) {
    return;
  }

  const item = getGalleryView(galleryState).center;
  const card = galleryCardMap.get(item.id);

  clearDetailTimers();
  if (
    detailScreen.dataset.prepared !== 'true' ||
    detailScreen.dataset.detailId !== item.id
  ) {
    renderDetailContent(item, card);
  }
  detailScreen.dataset.phase = 'scattering';
  detailStatus.textContent = `${item.chapter}，${item.title}，详情正在展开。`;
  shell.classList.add('detail-scattering');
  buildDetailParticles(item, card);

  detailOpenTimer = window.setTimeout(() => {
    detailScreen.dataset.phase = 'open';
    detailScreen.setAttribute('aria-hidden', 'false');
    shell.classList.remove('detail-scattering');
    shell.classList.add('detail-open');
    galleryScreen.setAttribute('aria-hidden', 'true');
    galleryScreen.inert = true;
    detailParticles.hidden = true;
    detailParticles.classList.remove('is-running');
    detailStatus.textContent = `${item.chapter}，${item.title}。`;
    detailBack.focus({ preventScroll: true });
  }, motionProfile.animatedFilterBlur ? 1000 : 40);
}

function closeGalleryDetail({ restoreFocus = true } = {}) {
  clearDetailTimers();
  shell.classList.remove('detail-scattering', 'detail-open');
  detailScreen.dataset.phase = 'closed';
  detailScreen.setAttribute('aria-hidden', 'true');
  galleryScreen.removeAttribute('aria-hidden');
  galleryScreen.inert = false;
  detailParticles.hidden = true;
  detailParticles.classList.remove('is-running');
  detailParticles.replaceChildren();
  detailStatus.textContent = '已返回海报画廊。';

  if (restoreFocus) {
    galleryViewport.focus({ preventScroll: true });
  }
}

function clearGalleryTimers() {
  clearTimeout(galleryCommitTimer);
  clearTimeout(galleryReleaseTimer);
  galleryCommitTimer = 0;
  galleryReleaseTimer = 0;
}

function finishGalleryMotion(step) {
  cancelScheduledGalleryRender();

  if (step) {
    moveGallery(galleryState, step);
    updateGalleryCaption();
  }

  galleryTrack.classList.remove('is-settling');
  renderGallery();

  if (step) {
    galleryHint.classList.add('is-subtle');
    galleryHint.querySelector('span').textContent = '继续向左滑动';
  }
}

function animateGalleryStep(step) {
  if (!step || galleryPointerActive || galleryTrack.classList.contains('is-settling')) {
    return;
  }

  clearGalleryTimers();
  cancelScheduledGalleryRender();
  galleryTrack.classList.add('is-settling');
  renderGallery(1, step);
  galleryCommitTimer = window.setTimeout(
    () => finishGalleryMotion(step),
    motionProfile.animatedFilterBlur ? 470 : 280,
  );
}

function startGalleryDrag(event) {
  if (galleryPointerActive || galleryTrack.classList.contains('is-settling')) return;
  if (event.button > 0) return;

  clearGalleryTimers();
  cancelScheduledGalleryRender();
  galleryPointerActive = true;
  galleryTrack.classList.remove('is-settling');
  galleryTrack.classList.add('is-dragging');
  galleryViewport.setPointerCapture?.(event.pointerId);
  galleryGesture = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    lastX: event.clientX,
    lastTime: performance.now(),
    velocity: 0,
    direction: 0,
    progress: 0,
  };
}

function moveGalleryDrag(event) {
  if (!galleryPointerActive || galleryGesture?.pointerId !== event.pointerId) return;

  const now = performance.now();
  const elapsed = Math.max(now - galleryGesture.lastTime, 1);
  const deltaX = event.clientX - galleryGesture.startX;
  const deltaY = event.clientY - galleryGesture.startY;
  const instantaneousVelocity = (event.clientX - galleryGesture.lastX) / elapsed;

  galleryGesture.velocity =
    galleryGesture.velocity * 0.62 + instantaneousVelocity * 0.38;
  galleryGesture.lastX = event.clientX;
  galleryGesture.lastTime = now;

  if (Math.abs(deltaX) < Math.abs(deltaY) && Math.abs(deltaY) > 14) return;

  const stageWidth = galleryViewport.clientWidth || window.innerWidth;
  const travel = stageWidth * (stageWidth < 700 ? 0.5 : 0.42);
  galleryGesture.direction = deltaX < 0 ? 1 : -1;
  galleryGesture.progress = clamp(Math.abs(deltaX) / travel, 0, 1);
  scheduleGalleryRender(galleryGesture.progress, galleryGesture.direction);
}

function endGalleryDrag(event, cancelled = false) {
  if (!galleryPointerActive || galleryGesture?.pointerId !== event.pointerId) return;

  const distance = event.clientX - galleryGesture.startX;
  const travelDistance = Math.hypot(
    event.clientX - galleryGesture.startX,
    event.clientY - galleryGesture.startY,
  );
  const isTap = !cancelled && isGalleryTap(travelDistance);
  const step = cancelled
    ? 0
    : resolveGallerySwipe(distance, galleryGesture.velocity);
  const direction = step || galleryGesture.direction;

  galleryPointerActive = false;
  galleryViewport.releasePointerCapture?.(event.pointerId);
  galleryTrack.classList.remove('is-dragging');
  clearGalleryTimers();
  cancelScheduledGalleryRender();

  if (isTap) {
    galleryGesture = null;
    renderGallery();
    openGalleryDetail();
    return;
  }

  galleryTrack.classList.add('is-settling');

  if (step) {
    renderGallery(1, direction);
    galleryCommitTimer = window.setTimeout(
      () => finishGalleryMotion(step),
      motionProfile.animatedFilterBlur ? 470 : 280,
    );
  } else {
    renderGallery();
    galleryReleaseTimer = window.setTimeout(() => {
      galleryTrack.classList.remove('is-settling');
    }, motionProfile.animatedFilterBlur ? 470 : 280);
  }

  galleryGesture = null;
}

function resetGallery() {
  closeGalleryDetail({ restoreFocus: false });
  clearGalleryTimers();
  cancelScheduledGalleryRender();
  galleryPointerActive = false;
  galleryGesture = null;
  Object.assign(galleryState, createGalleryState());
  galleryTrack.classList.remove('is-dragging', 'is-settling');
  galleryHint.classList.remove('is-subtle');
  galleryHint.querySelector('span').textContent = '按住向左滑动';
  updateGalleryCaption();
  renderGallery();
}

function updateVisuals() {
  ringLayer.style.setProperty('--ring-angle', `${state.ringRotation}deg`);
  ringShards.style.setProperty('--ring-angle', `${state.ringRotation}deg`);
  const progress = clamp(state.dragRotation / UNLOCK_ROTATION, 0, 1);
  gestureMeter.style.transform = `scaleX(${progress})`;
}

function beginSpin() {
  if (state.phase !== 'spinning' || animationFrame) return;

  pointerActive = false;
  stage.classList.remove('is-dragging');
  stage.dataset.phase = 'spinning';
  gestureTitle.textContent = '外环正在开启';
  gestureDetail.textContent = '请稍候，知音即将抵达';
  status.textContent = '外环正在转动，两秒后进入程序。';

  if ('vibrate' in navigator) navigator.vibrate([18, 28, 12]);

  const spinStart = performance.now();

  const frame = (now) => {
    const elapsed = now - spinStart;
    const finished = advanceSpin(state, elapsed);
    updateVisuals();

    if (finished) {
      animationFrame = 0;
      beginScatter();
      return;
    }

    animationFrame = requestAnimationFrame(frame);
  };

  animationFrame = requestAnimationFrame(frame);
}

function startUnlockedSpin() {
  releaseDrag(state);
  beginSpin();
}

function handlePointerDown(event) {
  if (state.phase !== 'idle' || event.button > 0) return;

  pointerActive = true;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  stage.classList.add('is-dragging');
  stage.setPointerCapture?.(event.pointerId);
  gestureTitle.textContent = '顺时滑动';
  gestureDetail.textContent = '外环会跟随手指转动';
}

function handlePointerMove(event) {
  if (!pointerActive || state.phase !== 'idle') return;

  const deltaX = event.clientX - lastPointerX;
  const deltaY = event.clientY - lastPointerY;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;

  applyDrag(state, deltaX, deltaY);
  updateVisuals();

  if (state.dragRotation >= UNLOCK_ROTATION) {
    startUnlockedSpin();
  }
}

function handlePointerEnd(event) {
  if (!pointerActive) return;

  pointerActive = false;
  stage.classList.remove('is-dragging');
  stage.releasePointerCapture?.(event.pointerId);
  releaseDrag(state);

  if (state.phase === 'spinning') {
    beginSpin();
    return;
  }

  gestureTitle.textContent = '继续滑动';
  gestureDetail.textContent = '再转动一点，就能开启知音';
}

function handleKeyDown(event) {
  if (state.phase !== 'idle') return;

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    applyDrag(state, 100, 0);
    updateVisuals();
    startUnlockedSpin();
  }

  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
    event.preventDefault();
    applyDrag(state, 20, 0);
    updateVisuals();
  }
}

function beginScatter() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  stage.dataset.phase = 'scattering';
  stage.classList.add('is-scattering');
  ringShards.style.setProperty('--ring-angle', `${state.ringRotation}deg`);
  status.textContent = '开场画面正在散开，即将进入程序。';

  revealTimer = window.setTimeout(
    revealApp,
    motionProfile.animatedFilterBlur ? 1080 : 760,
  );
}

function revealApp() {
  state.phase = 'complete';
  shell.classList.add('app-ready');
  appScreen.setAttribute('aria-hidden', 'false');
  status.textContent = '已进入大城知音。';
  requestAnimationFrame(() => renderGallery());
  scheduleVisibleDetailPrefetch();
  window.dispatchEvent(new CustomEvent('city-intro-complete'));
}

function replayIntro() {
  cancelAnimationFrame(animationFrame);
  clearTimeout(revealTimer);
  animationFrame = 0;
  pointerActive = false;
  resetIntroState(state);
  resetGallery();

  shell.classList.remove('app-ready');
  appScreen.setAttribute('aria-hidden', 'true');
  stage.classList.remove('is-scattering', 'is-dragging');
  stage.dataset.phase = 'idle';
  gestureTitle.textContent = '按住并滑动';
  gestureDetail.textContent = '顺时针转动外环，开启知音';
  status.textContent = '按住屏幕并滑动，转动外环以进入大城知音。';
  updateVisuals();
  stage.focus({ preventScroll: true });
}

stage.addEventListener('pointerdown', handlePointerDown);
stage.addEventListener('pointermove', handlePointerMove);
stage.addEventListener('pointerup', handlePointerEnd);
stage.addEventListener('pointercancel', handlePointerEnd);
stage.addEventListener('keydown', handleKeyDown);
replay.addEventListener('click', replayIntro);

buildRingShards();
buildCenterShards();
updateVisuals();
updateGalleryCaption();
renderGallery();

galleryViewport.addEventListener('pointerdown', startGalleryDrag);
galleryViewport.addEventListener('pointermove', moveGalleryDrag);
galleryViewport.addEventListener('pointerup', (event) => endGalleryDrag(event));
galleryViewport.addEventListener('pointercancel', (event) => endGalleryDrag(event, true));
galleryViewport.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    animateGalleryStep(1);
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault();
    animateGalleryStep(-1);
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    openGalleryDetail();
  }
});

detailBack.addEventListener('click', () => closeGalleryDetail());
detailScreen.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    closeGalleryDetail();
    return;
  }

  const keyboardDistance = {
    ArrowDown: 72,
    ArrowUp: -72,
    PageDown: detailScroll.clientHeight * 0.82,
    PageUp: detailScroll.clientHeight * -0.82,
  }[event.key];

  if (keyboardDistance) {
    event.preventDefault();
    detailScroll.scrollBy({ top: keyboardDistance, behavior: 'smooth' });
  }

  if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    detailScroll.scrollTo({
      top: event.key === 'Home' ? 0 : detailScroll.scrollHeight,
      behavior: 'smooth',
    });
  }
});

window.addEventListener('resize', () => {
  renderGallery();
});

window.addEventListener('pagehide', () => {
  cancelAnimationFrame(animationFrame);
  clearTimeout(revealTimer);
  clearGalleryTimers();
  clearDetailTimers();
});

export { SPIN_DURATION_MS };

