import { MEAL_SUBSIDIES, WANTED_BOUNTIES, LEADERBOARD_RIVALS, WEAPON_SKINS, ALBUM_MILESTONES, resultWon, billFor, rankFor, THEMES, weaponTierFor, PIGS, SKILLS, BABY, NEST_SLOTS, MERGE_PIGS, FURNITURE, HOME_THEMES, HOME_SLOTS, LEGACY_FURNITURE, SCRATCH_REWARDS, CHECKIN_REWARDS, PERKS, DAILY_QUESTS, DEFAULT_HOME_NAME, PARCEL_COOLDOWN_MS, PARCEL_STAGES_STEP, PARCEL_REWARDS, DIARY_MIN_OFFLINE_MS, DIARY_TEMPLATES } from './config.js';
import { spot, depthScale, coverBounds } from './panorama.js';

export const SAVE_KEY = 'piggy-smash-route-a-v1';
export const STAMINA_MAX = 5;
export const STAMINA_REGEN_MS = 720_000;
export const WORLD_BOUNDS = { minX: -5.4, maxX: 5.4, minZ: -2.35, maxZ: 2.25 };
export const PIG_LIMIT = 8;
export const HOME_CAP_SECONDS = 28800;
export const POOP_INTERVAL = 300;
const species = type => type === 'baby' ? BABY : PIGS[type];
const roundEvents = () => ({ used: [], halfChecked: false, rareChecked: false, babyChecked: false, active: null });
export { THEMES } from './config.js';
const SIZE_TIERS = ['big','small','med','med','big','small','small','med','big'];
// Left / centre / right clusters, with deliberately staggered depth and open paths.
export const COVER_LAYOUTS = [
  [[-4.25,-1.35],[-4.7,.12],[-3.7,1.55],[-.7,-1.78],[.15,-.05],[-.65,1.75],[3.65,-1.85],[4.6,-.18],[3.55,1.48]],
  [[-3.75,-1.6],[-4.8,1.62],[-3.35,.05],[.75,-1.88],[-.35,.15],[.75,1.8],[4.8,-.55],[3.0,-1.72],[3.8,1.48]],
  [[-4.65,-.45],[-3.2,-1.88],[-3.7,1.55],[-.7,1.72],[.05,-1.1],[1.0,.4],[3.1,-1.78],[4.65,1.7],[3.65,.0]]
];
const SKILL_IDS = SKILLS.map(s => s.id);
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const cleanName = (name, max = 6) => typeof name === 'string' ? Array.from(name.replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, max).join('') : '';
export const ghostPhased = age => ((Math.max(0, Number(age) || 0) + 1e-9) % 2.4) >= 1.6;
export function localDayKey(now = Date.now()) {
  const date = new Date(now);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}

export const HOME_UNLOCK_STAGE = 2;

export class GameModel {
  constructor(saved = null, rng = Math.random, now = Date.now()) {
    this.rng = rng;
    this.state = this.blank(now);
    if (saved) this.load(saved, now);
    if (this.state.phase !== 'settled') this.fillTable();
    if (this.needsPerk) this.rollPerks();
  }

  blank(now = Date.now()) {
    return { stage: 1, maxStage: 1, phase: 'ready', time: 25, earned: 0, wallet: 0, total: 0,
      stamina: STAMINA_MAX, staminaUpdatedAt: now, roundPaid: false, pendingFury: false,
      weaponSkin: 'classic', albumClaimed: [], stageStars: {}, starChestsClaimed: 0, roundMaxCombo: 0,
      combo: 0, lastHit: -999, charge: 0, fury: 0, shockCooldown: 0,
      adExtended: false, adDoubled: false, events: roundEvents(),
      activePerks: [], perkChoices: [], perkPicked: false, fever: 0, feverCooldown: 0,
      meals: { dayKey: '', claimed: [] },
      bounty: { dayKey: '', cleared: false, active: false, hp: 0, maxHp: 0, reward: 0, specId: '' },
      overtakeClaimed: [],
      daily: { dayKey: '', progress: { smash: 0, care: 0, grow: 0 }, claimed: [] },
      checkin: { days: 0, lastDayKey: '' }, tutorial: { grassTapped: false, pigSmashed: false, homeUnlockSeen: false, homeWelcomed: false, homeVisited: false, homeGuideStep: 0 }, tutorialPigId: null, seenPigIntros: [], rankPromotion: null,
      home: { name: DEFAULT_HOME_NAME, nest: Array(NEST_SLOTS).fill(0), pigNames: Array(NEST_SLOTS).fill(''), shiny: Array(NEST_SLOTS).fill(false), adopted: 0, ownedItems: [], equipped: Object.fromEntries(HOME_SLOTS.map(slot => [slot, null])), bank: 0, bankSeconds: 0, lastAccrualAt: now, highestLevel: 0,
        parcel: { ready: true, nextAt: now, opened: 0, stagesSince: 0 },
        diary: { lastAt: now, pending: null },
        care: { clean: 78, hunger: 72, poops: [{ id: 1, x: 148, y: 356 }], nextPoopId: 2, lastCareAt: now, poopClock: 0, fedCount: 0, bathCount: 0, scoopCount: 0 } }, skills: Object.fromEntries(SKILL_IDS.map(k => [k, 0])),
      album: [], pigs: [], traps: [], trapClock: 0, trapInterval: 0, covers: this.makeCovers(1), nextId: 1, spawnClock: 0,
      hamsterClock: 0, hamsterChaseId: null, hamsterChaseClock: 0, result: null };
  }

  get bill() { return billFor(this.state.stage); }
  get theme() { return THEMES[(this.state.stage - 1) % THEMES.length]; }
  makeCovers(stage) {
    const theme = THEMES[(stage-1)%THEMES.length];
    const layout = COVER_LAYOUTS[Math.floor(this.rng()*COVER_LAYOUTS.length) % COVER_LAYOUTS.length];
    const turn = (stage-1) % THEMES.length;
    return layout.map(([x,z],i) => ({ id: i+1, kind: theme.props[i], sizeTier: SIZE_TIERS[i],
      x: clamp(x + (this.rng()-.5)*.24 + (turn%2 ? .04 : 0),-5.05,5.05),
      z: clamp(z + (this.rng()-.5)*.2 + (turn>=2 ? .04 : 0),-2.0,1.95),
      shake: 0, sneak: 0, sneakClock: 0 }));
  }
  get duration() { return 25 + this.state.skills.time * 2; }
  get weaponTier() { return weaponTierFor(this.state.skills.weapon); }
  get weaponDamage() { return 1 + this.state.skills.weapon * .5; }
  get stageCoinScale() { return Math.pow(1.42, Math.max(0, this.state.stage - 1)); }
  get totalStars() { return Object.values(this.state.stageStars).reduce((sum, stars) => sum + stars, 0); }
  get starChestStep() { return 6; }
  get starChestReady() { return Math.floor(this.totalStars / this.starChestStep) > this.state.starChestsClaimed; }
  isSkinUnlocked(id) {
    const skin = WEAPON_SKINS.find(skin => skin.id === id);
    return !!skin && (skin.unlockType === 'free' || (skin.unlockType === 'album'
      ? this.state.album.length >= skin.unlockNeed : this.totalStars >= skin.unlockNeed));
  }
  equipWeaponSkin(id) {
    if (!this.isSkinUnlocked(id)) return false;
    this.state.weaponSkin = id; return true;
  }
  claimAlbumMilestone(count) {
    const reward = ALBUM_MILESTONES.find(reward => reward.count === count), s = this.state;
    if (!reward || s.album.length < count || s.albumClaimed.includes(count)) return null;
    s.albumClaimed.push(count); s.wallet += reward.coins; s.total += reward.coins;
    return { count, coins: reward.coins, skinId: reward.skinId };
  }
  get albumAttention() {
    return ALBUM_MILESTONES.some(({count}) => this.state.album.length >= count && !this.state.albumClaimed.includes(count));
  }
  claimStarChest() {
    if (!this.starChestReady) return null;
    const s = this.state, coins = Math.max(250, Math.round(280 * this.stageCoinScale));
    s.starChestsClaimed += 1; s.wallet += coins; s.total += coins; s.stamina += 2;
    return { coins, stamina: 2, claimed: s.starChestsClaimed };
  }
  get stageHpScale() { return 1 + Math.max(0, this.state.stage - 1) * .38; }
  get furyActive() { return this.state.fury > 0; }

  get needsPerk() { const s = this.state; return s.stage >= 2 && s.phase === 'ready' && !s.perkPicked; }
  hasPerk(id) { return this.state.stage >= 2 && this.state.phase !== 'settled' && this.state.activePerks.includes(id); }
  get hitRadiusScale() { return this.hasPerk('bigHammer') ? 1.45 : 1; }
  get hamsterLevel() { return Math.max(this.state.skills.hamster, this.hasPerk('redbullHamster') ? 1 : 0); }
  get hamsterInterval() { return Math.max(.55, 2.5 - this.hamsterLevel * .11) / (this.hasPerk('redbullHamster') ? 2 : 1); }
  rollPerks() {
    if (!this.needsPerk) return [];
    if (this.state.perkChoices.length === 3) return [...this.state.perkChoices];
    const pool = PERKS.map(p => p.id), choices = [];
    while (choices.length < 3) choices.push(pool.splice(clamp(Math.floor(this.rng()*pool.length),0,pool.length-1),1)[0]);
    this.state.perkChoices = choices;
    return [...choices];
  }
  pickPerk(id) {
    if (!this.needsPerk || !this.state.perkChoices.includes(id)) return false;
    this.state.activePerks = [id]; this.state.perkPicked = true; return true;
  }
  pickAllPerks() {
    if (!this.needsPerk || this.state.perkChoices.length !== 3) return false;
    this.state.activePerks = [...this.state.perkChoices]; this.state.perkPicked = true; return true;
  }
  addCombo(now, events) {
    const s = this.state, flow = this.hasPerk('comboFlow'), step = flow ? 2 : 1;
    s.combo = now - s.lastHit <= (flow ? 3500 : 2200) ? s.combo + step : step;
    s.roundMaxCombo = Math.max(s.roundMaxCombo, s.combo);
    s.lastHit = now;
    this.triggerFever(events);
  }
  triggerFever(events) {
    const s = this.state;
    if (s.combo >= 12 && s.fever <= 0 && s.feverCooldown <= 0) {
      s.fever = 4; s.feverCooldown = 10; events.push({ kind: 'feverStart', duration: 4 });
    }
  }
  refreshDaily(now = Date.now()) {
    const dayKey = localDayKey(now);
    if (dayKey && this.state.daily.dayKey !== dayKey)
      this.state.daily = { dayKey, progress: { smash: 0, care: 0, grow: 0 }, claimed: [] };
    return this.state.daily;
  }
  advanceDaily(id, now = Date.now()) {
    const daily = this.refreshDaily(now), quest = DAILY_QUESTS.find(q => q.id === id);
    if (quest) daily.progress[id] = Math.min(quest.target, daily.progress[id] + 1);
  }
  claimDailyQuest(id, now = Date.now()) {
    const daily = this.refreshDaily(now), q = DAILY_QUESTS.find(q => q.id === id);
    const result = { ok: false, id, coins: 0, stamina: 0 };
    if (!q || daily.claimed.includes(id) || daily.progress[id] < q.target) return result;
    daily.claimed.push(id); this.recoverStamina(now);
    const coins = q.coins || 0, stamina = Math.max(0, Math.min(q.stamina || 0, STAMINA_MAX + 2 - this.state.stamina));
    this.state.wallet += coins; this.state.total += coins; this.state.stamina += stamina;
    if (stamina) this.state.staminaUpdatedAt = now;
    return { ok: true, id, coins, stamina };
  }
  get dailyAttention() {
    const daily = this.refreshDaily();
    return this.canCheckIn() || this.mealStatus().some(meal => meal.active && !meal.claimed) || DAILY_QUESTS.some(q => daily.progress[q.id] >= q.target && !daily.claimed.includes(q.id));
  }
  mealStatus(now = Date.now()) {
    const dayKey = localDayKey(now), hour = new Date(now).getHours();
    if (dayKey && this.state.meals.dayKey !== dayKey) this.state.meals = { dayKey, claimed: [] };
    return MEAL_SUBSIDIES.map(spec => ({ ...spec, active: hour >= spec.startHour && hour < spec.endHour, claimed: this.state.meals.claimed.includes(spec.id) }));
  }
  claimMeal(id, now = Date.now()) {
    const meal = this.mealStatus(now).find(spec => spec.id === id);
    if (!meal?.active || meal.claimed) return null;
    this.recoverStamina(now);
    const { name, stamina, coins } = meal, s = this.state;
    s.meals.claimed.push(id); s.stamina += stamina; s.wallet += coins; s.total += coins;
    s.staminaUpdatedAt = now;
    return { id, name, stamina, coins };
  }
  dailyBounty(now = Date.now()) {
    const date = new Date(now), dayKey = localDayKey(now);
    if (!dayKey) return null;
    // UTC arithmetic on LOCAL calendar components stays stable across DST.
    const dayNumber = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const spec = WANTED_BOUNTIES[((dayNumber % 7) + 7) % 7];
    if (this.state.bounty.dayKey !== dayKey) this.state.bounty = { ...this.blankBounty(), dayKey };
    return { ...spec, dayKey, cleared: this.state.bounty.cleared, reward: Math.max(260, Math.round(280 * this.stageCoinScale * spec.rewardMult)) };
  }
  blankBounty() { return { dayKey: '', cleared: false, active: false, hp: 0, maxHp: 0, reward: 0, specId: '' }; }
  startBounty(now = Date.now()) {
    const spec = this.dailyBounty(now), b = this.state.bounty;
    if (!spec || b.cleared) return null;
    // Resume existing HP after closing/reloading: repeated starts cannot farm spills.
    if (b.specId !== spec.id || b.maxHp <= 0) Object.assign(b, { maxHp: Math.max(12, spec.hp), hp: Math.max(12, spec.hp), reward: spec.reward, specId: spec.id });
    b.active = true;
    return { ...b, spec };
  }
  hitBounty(now = Date.now()) {
    if (!this.dailyBounty(now)) return null;
    const s = this.state, b = s.bounty;
    if (!b.active || b.cleared) return null;
    const dmg = Math.max(1, Math.round(this.weaponDamage)), spill = Math.max(5, Math.round(b.reward * .03));
    b.hp = Math.max(0, b.hp - dmg); s.wallet += spill; s.total += spill;
    if (b.hp === 0) {
      b.active = false; b.cleared = true; s.wallet += b.reward; s.total += b.reward;
      return { defeated: true, dmg, reward: b.reward, hp: 0, maxHp: b.maxHp };
    }
    return { defeated: false, dmg, spill, hp: b.hp, maxHp: b.maxHp };
  }
  get netWorth() { return Math.floor(this.state.total + this.state.wallet); }
  leaderboardRows() {
    const worth = this.netWorth;
    return [...LEADERBOARD_RIVALS, { id: 'player', name: this.state.home.name, rankTitle: rankFor(this.state.maxStage), worth, isPlayer: true }]
      .sort((a, b) => b.worth - a.worth || Number(!!b.isPlayer) - Number(!!a.isPlayer))
      .map((row, i) => ({ ...row, rank: i + 1, passed: !row.isPlayer && worth >= row.worth, claimable: !row.isPlayer && worth >= row.worth && !this.state.overtakeClaimed.includes(row.id) }));
  }
  claimOvertake(rivalId) {
    const rival = LEADERBOARD_RIVALS.find(row => row.id === rivalId), s = this.state;
    if (!rival || this.netWorth < rival.worth || s.overtakeClaimed.includes(rivalId)) return null;
    s.overtakeClaimed.push(rivalId); s.wallet += rival.overtakeBonus; s.total += rival.overtakeBonus;
    return { id: rivalId, name: rival.name, bonus: rival.overtakeBonus };
  }
  get leaderboardAttention() { return this.leaderboardRows().some(row => row.claimable); }
  doubleRoundEarnings() {
    const s = this.state;
    if (s.phase !== 'settled' || !resultWon(s.result) || s.adDoubled || !Number.isFinite(s.earned) || s.earned <= 0) return 0;
    const bonus = Math.floor(s.earned);
    s.wallet += bonus; s.total += bonus; s.adDoubled = true;
    return bonus;
  }

  takePigIntro() {
    const entry = Object.entries(PIGS).find(([type, spec]) => spec.unlockStage === this.state.stage && !this.state.seenPigIntros.includes(type));
    if (!entry) return null;
    const [type, spec] = entry;
    this.state.seenPigIntros.push(type);
    return `新猪登场：${spec.name} · ${spec.note}`;
  }

  canCheckIn(now = Date.now()) {
    const today = localDayKey(now);
    return !!today && this.state.checkin.days < CHECKIN_REWARDS.length && this.state.checkin.lastDayKey !== today;
  }

  claimCheckIn(multiplier = 1, now = Date.now()) {
    if (![1,2].includes(multiplier) || !this.canCheckIn(now))
      return { ok: false, day: this.state.checkin.days, reward: null, coinsGranted: 0, pigGranted: 0 };
    const s = this.state, day = s.checkin.days + 1, reward = CHECKIN_REWARDS[day-1];
    this.accrueHome(now); // Credit existing residents before introducing a new one.
    let coinsGranted = reward.coins || 0, pigGranted = 0;
    if (reward.pigLevel) {
      const slot = s.home.nest.indexOf(0);
      if (slot < 0) coinsGranted += reward.fallbackCoins;
      else { s.home.nest[slot] = pigGranted = reward.pigLevel; s.home.pigNames[slot] = ''; s.home.shiny[slot] = false; s.home.highestLevel = Math.max(s.home.highestLevel,pigGranted); }
    }
    coinsGranted *= multiplier;
    s.wallet += coinsGranted; s.total += coinsGranted; // Check-in is not round/bill income.
    if (reward.staminaFull) this.refillStamina(now);
    s.checkin = { days: day, lastDayKey: localDayKey(now) };
    return { ok: true, day, reward, coinsGranted, pigGranted };
  }

  recoverStamina(now = Date.now()) {
    const s = this.state;
    if (s.stamina >= STAMINA_MAX) { s.staminaUpdatedAt = now; return 0; }
    const elapsed = Math.max(0, now - s.staminaUpdatedAt);
    const gained = Math.min(STAMINA_MAX - s.stamina, Math.floor(elapsed / STAMINA_REGEN_MS));
    if (gained) {
      s.stamina += gained;
      s.staminaUpdatedAt = s.stamina === STAMINA_MAX ? now : s.staminaUpdatedAt + gained * STAMINA_REGEN_MS;
    }
    return gained;
  }

  get staminaCountdownMs() {
    const s = this.state;
    return s.stamina >= STAMINA_MAX ? 0 : Math.max(0, STAMINA_REGEN_MS - (Date.now() - s.staminaUpdatedAt));
  }

  spendStamina(now = Date.now()) {
    this.recoverStamina(now);
    const s = this.state;
    if (s.stamina <= 0) return false;
    if (s.stamina === STAMINA_MAX) s.staminaUpdatedAt = now;
    s.stamina--;
    return true;
  }

  refillStamina(now = Date.now()) {
    this.state.stamina = STAMINA_MAX;
    this.state.staminaUpdatedAt = now;
    this.state.pendingFury = true;
    if (this.state.phase === 'ready' && this.state.roundPaid) this.state.charge = Math.max(55, this.state.charge);
  }

  startRound(now = Date.now()) {
    const s = this.state;
    if (s.phase !== 'ready') return s.phase === 'playing';
    if (!s.roundPaid && !this.spendStamina(now)) return false;
    s.maxStage = Math.max(s.maxStage, s.stage);
    s.roundPaid = true; s.phase = 'playing'; s.time = this.duration; s.roundMaxCombo = 0;
    this.fillTable();
    if (s.pendingFury) { s.fury = 10; s.charge = Math.max(55, s.charge); s.pendingFury = false; }
    return true;
  }

  spawn(forcedType = null) {
    const s = this.state;
    if (s.pigs.length >= PIG_LIMIT || s.phase === 'settled') return null;
    let type = forcedType;
    if (!type) {
      const r = this.rng(), rare = .025 * s.skills.rare / (1 + s.skills.rare / 6);
      type = r < .12 ? 'crystal' : r < .12 + .08 + rare ? 'disguise'
        : r < .12 + .14 + rare * 2 ? 'gold'
        : r < .12 + .23 + rare * 3 ? 'runner'
        : r < .12 + .31 + rare * 4 ? 'bomb' : 'pink';
      const specials = Object.keys(PIGS).filter(key => PIGS[key].unlockStage <= s.stage && (key !== 'boss' || !s.pigs.some(p => p.type === 'boss')));
      if (r >= .78 && r < .78+specials.length*.05) type = specials[Math.floor((r-.78)/.05)];
    }
    if (!species(type)) type = 'pink';
    if (species(type).unlockStage > s.stage || type === 'boss' && s.pigs.some(p => p.type === 'boss')) return null;
    const angle = this.rng() * Math.PI * 2;
    const freeCovers = s.covers.filter(c => !s.pigs.some(p => p.status === 'hiding' && p.coverId === c.id));
    const zone = [-1, 0, 1][s.pigs.filter(p => p.status === 'hiding').length % 3];
    const zoned = freeCovers.filter(c => (c.x < -1.8 ? -1 : c.x > 1.8 ? 1 : 0) === zone);
    const pool = zoned.length ? zoned : freeCovers;
    const grass = pool.filter(c => ['bush','fern'].includes(c.kind));
    const candidates = s.stage === 1 && !s.tutorial.grassTapped && grass.length ? grass : pool;
    const hideCover = !['baby','boss'].includes(type) && (s.pigs.length >= 3 || type === 'disguise') && candidates.length
      ? candidates[Math.floor(this.rng()*candidates.length)] : null;
    const hp = type === 'baby' ? 1 : Math.round(species(type).hp * this.stageHpScale);
    const pig = { id: s.nextId++, type, hp, maxHp: hp,
      shield: s.stage >= 3 && ['pink','disguise','gold'].includes(type) && this.rng() < Math.min(.32,.18+(s.stage-3)*.02) ? 1 : 0,
      x: (this.rng() - .5) * 10.2, z: WORLD_BOUNDS.minZ + this.rng() * 4.6, age: 0,
      vx: Math.cos(angle), vz: Math.sin(angle), fear: 0, stun: 0, air: 0, tumble: 0,
      status: hideCover ? 'hiding' : 'running', coverId: hideCover?.id ?? null, hideClock: 0, exposedTimer: 0,
      ...(type === 'ghost' ? { phased: false } : {}) };
    if (hideCover) { pig.x = hideCover.x; pig.z = hideCover.z; }
    if (s.pigs.length === 0 && s.phase === 'ready') { pig.x = 0; pig.z = 0; }
    s.pigs.push(pig);
    return pig;
  }

  fillTable() {
    const debut = Object.keys(PIGS).find(type => PIGS[type].unlockStage === this.state.stage);
    while (this.state.pigs.length < PIG_LIMIT) {
      const index = this.state.pigs.length;
      const type = index === 2 && debut && !this.state.pigs.some(p => p.type === debut) ? debut : ['pink','runner','gold','disguise'][index];
      if (!this.spawn(type || null)) break;
    }
  }

  trapSpotFree(x, z) {
    const s = this.state, p = spot(x,z), d = depthScale(z);
    // Use the same projected silhouettes as picking: tall foreground props must
    // not hide a pan that is on apparently free ground behind them.
    return s.covers.every(c => {
      const b = coverBounds(c);
      return ((p.x-b.x)/(b.rx+39*d+8))**2 + ((p.y-18*d-b.y)/(b.ry+26*d+8))**2 > 1;
    }) && s.traps.every(t => Math.hypot(t.x-x,t.z-z) >= 1.55);
  }

  spawnTrap() {
    const s = this.state;
    if (s.phase !== 'playing' || s.stage < 2 || s.events.active || s.traps.length >= (s.stage >= 5 ? 2 : 1)) return null;
    const place = (x,z) => {
      if (!this.trapSpotFree(x,z)) return null;
      const trap = { id: s.nextId++, x, z, age: 0, life: 3.8, kind: 'pan' };
      s.traps.push(trap); return trap;
    };
    for (let i=0;i<40;i++) {
      const trap = place(-4.7+this.rng()*9.4,-1.85+this.rng()*3.65);
      if (trap) return trap;
    }
    // A fixed RNG (tests / replays) or a crowded layout must not loop forever.
    for (let z=1.8;z>=-1.85;z-=.45) for (let x=-4.7;x<=4.7;x+=.5) {
      const trap = place(x,z); if (trap) return trap;
    }
    return null;
  }

  hitTrap(id, now = performanceNow()) {
    const s = this.state, trap = s.traps.find(t => t.id === id);
    if (!trap || s.phase !== 'playing' || s.events.active) return [];
    s.traps = s.traps.filter(t => t.id !== id);
    if (s.fury > 0 || this.hasPerk('bossBuster')) {
      const amount = Math.ceil(35*this.stageCoinScale);
      s.earned += amount; s.wallet += amount; s.total += amount;
      return [{ kind: 'trapDeflect', trap: { ...trap }, amount }];
    }
    s.time = Math.max(0,s.time-2); s.combo = 0;
    const events = [{ kind: 'trapHit', trap: { ...trap }, penaltySeconds: 2 }];
    if (s.time <= 0) events.push(this.settle());
    return events;
  }

  flushCover(id, now = performanceNow(), options = {}) {
    const s = this.state, cover = s.covers.find(c => c.id === id);
    if (!cover || s.phase === 'settled' || s.events.active) return [];
    if (s.phase === 'ready' && !this.startRound(options.wallNow ?? Date.now())) return [{ kind: 'staminaEmpty' }];
    cover.shake = .65;
    const events = [{ kind: 'cover', cover: { ...cover } }];
    let found = false;
    for (const pig of [...s.pigs]) if (pig.status === 'hiding' && pig.coverId === id) {
      found = true;
      if (s.stage === 1 && !s.tutorial.pigSmashed && !options.hamster) {
        s.tutorial.grassTapped = true;
        s.tutorialPigId = pig.id;
      }
      pig.status = 'running'; pig.coverId = null; pig.hideClock = 0;
      pig.x = clamp(cover.x + (this.rng()-.5)*.7,WORLD_BOUNDS.minX,WORLD_BOUNDS.maxX);
      pig.z = clamp(cover.z - .52,WORLD_BOUNDS.minZ,WORLD_BOUNDS.maxZ);
      pig.air = .72; pig.fear = 2.4; pig.exposedTimer = .3;
      pig.vx = cover.x > 0 ? -1 : 1; pig.vz = -.25;
      this.addCombo(now, events);
      s.charge = clamp(s.charge + 5,0,100);
      events.push({ kind: 'flush', pig: { ...pig }, cover: { ...cover }, hamster: !!options.hamster });
      this.award(4, events, pig);
      if (s.fury > 0) events.push(...this.hit(pig.id, now, { ...options, forceKill: true, ignoreExpose: true }));
    }
    if (!found) events.push({ kind: 'emptyCover', cover: { ...cover }, creature: this.rng() < .34 ? this.theme.id === 'beach' ? 'crab' : this.theme.id === 'jungle' ? 'frog' : 'butterfly' : null });
    return events;
  }

  hitPoint(x, z, now = performanceNow(), options = {}) {
    const cover = this.state.covers.find(c => Math.hypot(c.x-x,c.z-z) < .63*this.hitRadiusScale);
    if (cover) return this.flushCover(cover.id, now, options);
    const pig = this.state.pigs.filter(p => p.status !== 'hiding').sort((a,b) => Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    if (pig && Math.hypot(pig.x-x,pig.z-z) < .72*this.hitRadiusScale) return this.hit(pig.id,now,options);
    const trap = this.state.traps.find(t => Math.hypot(t.x-x,t.z-z) < .63*this.hitRadiusScale);
    return trap && !options.hamster ? this.hitTrap(trap.id,now) : [];
  }

  scareAt(x, z, radius = 1.7) {
    for (const pig of this.state.pigs) {
      if (pig.stun > 0 || pig.status === 'hiding') continue;
      const dx = pig.x - x, dz = pig.z - z, distance = Math.hypot(dx, dz);
      if (distance > radius) continue;
      pig.fear = Math.max(pig.fear, pig.type === 'runner' ? 2.4 : 1.45);
      const angle = distance > .01 ? Math.atan2(dz, dx) : pig.id * 2.4;
      pig.vx = Math.cos(angle); pig.vz = Math.sin(angle);
    }
  }

  tick(dt) {
    const s = this.state;
    dt = clamp(Number(dt) || 0, 0, .1);
    if (s.events.active) {
      if (s.events.active.type === 'moneyRain') {
        const rain = s.events.active;
        rain.remaining = Math.max(0, rain.remaining - dt); rain.elapsed += dt;
        if (rain.remaining <= 0) { s.events.active = null; return [{ kind: 'eventEnd' }]; }
      }
      return [];
    }
    s.pigs.forEach(p => {
      p.age += dt;
      if (p.type === 'ghost') p.phased = ghostPhased(p.age);
      if (p.status === 'hiding') {
        p.hideClock = (p.hideClock || 0) + dt;
        if (p.type === 'disguise') {
          const cover = s.covers.find(c => c.id === p.coverId);
          if (cover) {
            cover.sneakClock = (cover.sneakClock || 0) + dt;
            if (cover.sneakClock >= 2.3) {
              cover.sneak = .55; cover.sneakClock = 0;
              const direction = cover.x > 4.6 ? -1 : cover.x < -4.6 ? 1 : this.rng() < .5 ? -1 : 1;
              cover.sneakV = direction * .66;
            }
            if (cover.sneak > 0) {
              const dx = cover.sneakV * dt;
              if (!s.covers.some(other => other.id !== cover.id && Math.hypot(other.x-cover.x-dx,other.z-cover.z)<.95)) {
                cover.x = clamp(cover.x+dx,-5.05,5.05); p.x=cover.x;
              }
              cover.sneak = Math.max(0,cover.sneak-dt);
            }
          }
        }
        return;
      }
      p.stun = Math.max(0, (p.stun || 0) - dt);
      if (p.status === 'stunned' && p.stun === 0) p.status = 'running';
      p.air = Math.max(0, (p.air || 0) - dt);
      p.tumble = Math.max(0, (p.tumble || 0) - dt);
      p.fear = Math.max(0, (p.fear || 0) - dt);
      p.exposedTimer = Math.max(0,(p.exposedTimer || 0)-dt);
      if (p.exposedTimer < .001) p.exposedTimer = 0;
      p.impact = Math.max(0,(p.impact || 0)-dt);
      p.flash = Math.max(0,(p.flash || 0)-dt);
      if (p.stun > 0 || p.tumble > 0) return;
      const speed = ({ pink: .93, crystal: 1.42, disguise: 1.9, gold: .58, runner: 2.55, bomb: 1.66, baby: .75, freezer: .8, magnet: .72, ghost: 1.3, boss: .4 })[p.type] * (p.fear > 0 ? 2.05 : 1);
      const weave = Math.sin(p.age * (p.type === 'runner' ? 8 : 3.7) + p.id * 2.1) * (p.type === 'runner' ? .11 : .025);
      const vx = (p.vx || 1) + (-p.vz || 0) * weave, vz = (p.vz || 0) + (p.vx || 1) * weave;
      p.x += vx * speed * dt; p.z += vz * speed * dt;
      if (p.x < WORLD_BOUNDS.minX || p.x > WORLD_BOUNDS.maxX) { p.x = clamp(p.x, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX); p.vx = -Math.sign(p.x) * Math.max(.45, Math.abs(p.vx || 0)); p.vz += Math.sin(p.id + p.age) * .4; }
      if (p.z < WORLD_BOUNDS.minZ || p.z > WORLD_BOUNDS.maxZ) { p.z = clamp(p.z, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ); p.vz = -Math.sign(p.z) * Math.max(.45, Math.abs(p.vz || 0)); p.vx += Math.cos(p.id + p.age) * .4; }
      const length = Math.hypot(p.vx, p.vz) || 1; p.vx /= length; p.vz /= length;
      if (p.type === 'runner' && p.age > 2 && p.fear <= 0 && p.stun <= 0) {
        const cover = s.covers.find(c => !s.pigs.some(other => other.status === 'hiding' && other.coverId === c.id) && Math.hypot(c.x-p.x,c.z-p.z) < .8);
        if (cover) { p.status = 'hiding'; p.coverId = cover.id; p.x = cover.x; p.z = cover.z; p.hideClock = 0; }
      }
    });
    s.covers.forEach(c => { c.shake = Math.max(0,(c.shake || 0)-dt); });
    if (s.phase !== 'playing') return [];
    s.time = Math.max(0, s.time - dt);
    s.fury = Math.max(0, s.fury - dt);
    s.fever = Math.max(0, s.fever - dt);
    s.feverCooldown = Math.max(0, s.feverCooldown - dt);
    s.shockCooldown = Math.max(0, s.shockCooldown - dt);
    s.spawnClock += dt;
    const events = [];
    if (s.stage >= 2) {
      s.traps.forEach(t => { t.age += dt; });
      s.traps = s.traps.filter(t => t.age < t.life-1e-9);
      if (!s.trapInterval) s.trapInterval = 4.2+this.rng()*1.3;
      s.trapClock += dt;
      if (s.trapClock+1e-9 >= s.trapInterval) {
        s.trapClock = Math.max(0,s.trapClock-s.trapInterval);
        if (s.time > 0) this.spawnTrap();
        s.trapInterval = 4.2+this.rng()*1.3;
      }
    }
    if (s.spawnClock >= (s.pigs.length < 6 ? .12 : .36)) {
      s.spawnClock = 0;
      const desired = Math.max(6, Math.min(PIG_LIMIT, s.pigs.length + 1));
      while (s.pigs.length < desired) { const pig = this.spawn(); if (!pig) break; events.push({ kind: 'spawn', pig }); }
    }
    if (this.hamsterLevel) {
      if (s.hamsterChaseId != null) {
        s.hamsterChaseClock -= dt;
        if (s.hamsterChaseClock <= 0) {
          const target=s.pigs.find(p=>p.id===s.hamsterChaseId);
          s.hamsterChaseId=null;
          if(target)events.push(...this.hit(target.id,performanceNow(),{hamster:true,ignoreExpose:true}));
        }
      }
      s.hamsterClock += dt;
      if (s.hamsterClock >= this.hamsterInterval) {
        s.hamsterClock = 0;
        const target = s.pigs[this.rng() * s.pigs.length | 0];
        if (target) {
          if(target.status==='hiding'){
            events.push(...this.flushCover(target.coverId,performanceNow(),{hamster:true}));
            if(s.pigs.some(p=>p.id===target.id)){s.hamsterChaseId=target.id;s.hamsterChaseClock=.5}
          }else events.push(...this.hit(target.id, performanceNow(), { hamster: true }));
        }
      }
    }
    if (s.time <= 0) events.push(this.settle());
    else {
      if (!s.events.babyChecked && this.duration - s.time >= 6) {
        s.events.babyChecked = true;
        if (this.rng() < .7 && !s.pigs.some(p => p.type === 'baby')) {
          if (s.pigs.length >= PIG_LIMIT) s.pigs.pop();
          const pig = this.spawn('baby');
          events.push({ kind: 'babySpawn', pig });
        }
      }
      if (!s.events.halfChecked && s.time <= this.duration / 2) {
        s.events.halfChecked = true;
        if (this.rng() < .85) events.push(...this.startEvent(s.events.used.includes('scratch') ? 'moneyRain' : 'scratch'));
      }
    }
    return events;
  }

  hit(id, now = performanceNow(), options = {}) {
    const s = this.state;
    if (s.phase === 'settled' || s.events.active) return [];
    const pig = s.pigs.find(p => p.id === id);
    if (!pig) return [];
    if (pig.type === 'baby') return this.captureBaby(id, options.wallNow ?? Date.now());
    if (pig.status === 'hiding') return this.flushCover(pig.coverId, now, options);
    if (pig.exposedTimer > 0 && !options.ignoreExpose && s.fury <= 0 && s.fever <= 0) return [];
    if (s.phase === 'ready' && !this.startRound(options.wallNow ?? Date.now())) return [{ kind: 'staminaEmpty' }];
    if (pig.type === 'ghost' && pig.phased && s.fury <= 0 && s.fever <= 0) return [{ kind: 'phaseMiss', pig: { ...pig }, text: '溜了!' }];
    const crit = s.fury > 0 || pig.type === 'runner' || this.rng() < .08 + s.skills.crit * .055;
    const events = [];
    if (pig.shield > 0) {
      pig.shield = 0; pig.fear = 1.6;
      events.push({ kind: 'shieldBreak', pig: { ...pig }, hamster: !!options.hamster });
      if (!crit && !options.forceKill && s.fever <= 0) return events;
    }
    this.scareAt(pig.x, pig.z, 2);
    this.addCombo(now, events);
    s.charge = clamp(s.charge + (options.hamster ? 3 : 8), 0, 100);
    const damage = options.forceKill ? pig.hp : this.weaponDamage * (crit ? 2 : 1) * (s.fever > 0 ? 2 : 1);
    pig.hp -= damage;
    pig.impact = .22; pig.flash = .08;
    pig.fear = Math.max(pig.fear, pig.type === 'runner' ? 2.8 : 1.7);
    if (pig.type === 'gold' && damage >= 2) pig.tumble = .7;
    events.push({ kind: 'hit', pig: { ...pig }, crit, damage, hamster: !!options.hamster });
    if (pig.type === 'gold') this.award(Math.ceil(4 * this.multiplier() * this.stageCoinScale), events, pig);
    if (pig.type === 'boss') {
      const amount = this.award(Math.ceil(16 * this.stageCoinScale), events, null, true);
      events.push({ kind: 'bossPinata', pig: { ...pig }, amount });
    }
    if (pig.hp <= 0) this.destroy(pig, events, 0, crit, !options.hamster);
    return events;
  }

  multiplier() {
    return 1 + Math.min(3, Math.floor(this.state.combo / 5) * (.18 + this.state.skills.crit * .1));
  }

  award(amount, events, pig, pigIncome = !!pig) {
    const s = this.state;
    // Remove binary floating-point dust before rounding fractional coin awards up.
    amount = Math.ceil(Number((amount * (pig ? 1 + s.album.length * .05 + this.homeBonus : 1) * (pigIncome ? (this.hasPerk('coinMagnet') ? 1.35 : 1) * (s.fever > 0 ? 1.5 : 1) : 1)).toFixed(8)));
    s.earned += amount; s.wallet += amount; s.total += amount;
    events.push({ kind: 'coins', amount, pig: pig ? { ...pig } : null });
    return amount;
  }

  discoverPig(pig, events) {
    const s=this.state;
    if(!PIGS[pig.type]||s.album.includes(pig.type))return;
    s.album.push(pig.type);
    events.push({kind:'albumUnlock',type:pig.type,name:PIGS[pig.type].name,count:s.album.length});
  }

  // Called by a host only when the stage is actually visible. Hidden pigs and
  // the decorative cover never count as encounters; destruction remains a fallback.
  encounterVisiblePigs() {
    const events=[];
    if(this.state.phase==='settled'||this.state.events.active)return events;
    for(const pig of this.state.pigs)if(pig.status!=='hiding'&&!pig.phased)this.discoverPig(pig,events);
    return events;
  }

  destroy(pig, events, depth, crit = false, interactive = true) {
    const s = this.state;
    if (!s.pigs.some(p => p.id === pig.id)) return;
    // Alive means alive, even during a blast or a resonance chain.
    if (pig.type === 'baby') { events.push(...this.captureBaby(pig.id)); return; }
    s.pigs = s.pigs.filter(p => p.id !== pig.id);
    if (interactive && s.stage === 1 && s.tutorial.grassTapped) {
      s.tutorial.pigSmashed = true;
      s.tutorialPigId = null;
    }
    this.advanceDaily('smash');
    this.discoverPig(pig, events);
    const base = Math.ceil(PIGS[pig.type].reward * this.stageCoinScale * this.multiplier() * (s.fury > 0 ? 1.4 : 1) * (pig.type === 'ghost' && !pig.phased ? 3 : pig.type === 'runner' || pig.type === 'disguise' ? 2 : 1));
    const amount = this.award(base * (crit && this.hasPerk('critGoldRain') ? 1.3 : 1), events, pig);
    events.push({ kind: 'break', pig: { ...pig }, amount });
    if (pig.type === 'freezer') {
      s.time += 2.5;
      events.push({ kind: 'freezeTime', seconds: 2.5, pig: { ...pig } });
    }
    if (pig.type === 'magnet') {
      for (const hidden of s.pigs) if (hidden.status === 'hiding') {
        const cover = s.covers.find(c => c.id === hidden.coverId);
        hidden.status = 'running'; hidden.coverId = null; hidden.hideClock = 0;
        hidden.air = .72; hidden.fear = 2.4; hidden.exposedTimer = 0;
        if (cover) { cover.shake = .8; events.push({ kind: 'cover', cover: { ...cover } }); }
        events.push({ kind: 'flush', pig: { ...hidden }, cover: cover ? { ...cover } : null });
      }
      const extra = this.award(Math.ceil(45 * this.stageCoinScale), events, null, true);
      events.push({ kind: 'magnetBurst', pig: { ...pig }, amount: extra });
    }
    if (pig.type === 'boss') events.push({ kind: 'bossBreak', pig: { ...pig }, amount });
    if (depth === 0 && ['gold','runner','disguise'].includes(pig.type) && !s.events.rareChecked) {
      s.events.rareChecked = true;
      if (this.rng() < .28) events.push(...this.startEvent(this.rng() < .5 ? 'scratch' : 'moneyRain'));
    }
    if (pig.type === 'bomb') for (const cover of s.covers) {
      if (Math.hypot(cover.x-pig.x,cover.z-pig.z) <= 3) {
        cover.shake = .8; events.push({ kind: 'cover', cover: { ...cover } });
        for (const hidden of s.pigs) if (hidden.status === 'hiding' && hidden.coverId === cover.id) {
          hidden.status = 'running'; hidden.coverId = null; hidden.air = .65; hidden.fear = 2;
          events.push({ kind: 'flush', pig: { ...hidden }, cover: { ...cover } });
        }
      }
    }
    if (depth >= 2) return;
    const radius = pig.type === 'bomb' ? 2.8 : s.skills.resonance ? 1.2 + s.skills.resonance * .26 : 0;
    if (radius) {
      for (const other of [...s.pigs]) {
        if (Math.hypot(other.x - pig.x, other.z - pig.z) <= radius) {
          if (other.type === 'baby') { events.push(...this.captureBaby(other.id)); continue; }
          other.hp -= pig.type === 'bomb' ? 3 : Math.max(1, s.skills.resonance - 1);
          events.push({ kind: 'chain', pig: { ...other }, from: { ...pig } });
          if (other.hp <= 0) this.destroy(other, events, depth + 1, false, interactive);
        }
      }
    }
  }

  useSkill(which) {
    const s = this.state;
    if (s.phase === 'settled' || s.events.active) return [];
    if ((which === 'shock' || which === 'blast' && s.charge >= 100) && s.phase === 'ready' && !this.startRound())
      return [{ kind: 'staminaEmpty' }];
    if (which === 'paw') {
      if (s.charge < 55) return [];
      s.charge -= 55; s.fury = 10;
      return [{ kind: 'fury' }];
    }
    if (which === 'shock') {
      if (s.shockCooldown > 0) return [];
      s.shockCooldown = 12;
      const events = [{ kind: 'shock' }];
      for (const cover of s.covers) {
        cover.shake = 1.5; events.push({ kind: 'cover', cover: { ...cover } });
        for (const pig of s.pigs) if (pig.status === 'hiding' && pig.coverId === cover.id) {
          pig.status = 'running'; pig.coverId = null; pig.air = .85;
          events.push({ kind: 'flush', pig: { ...pig }, cover: { ...cover } });
        }
      }
      for (const pig of s.pigs) { pig.stun = 1.5; pig.status = 'stunned'; pig.air = .85; pig.fear = 0; events.push({ kind: 'shocked', pig: { ...pig } }); }
      return events;
    }
    if (which === 'blast') {
      if (s.charge < 100) return [];
      s.charge = 0;
      const events = [{ kind: 'blast' }];
      for (const trap of s.traps) events.push({ kind: 'trapClear', trap: { ...trap } });
      s.traps = [];
      for (const cover of s.covers) { cover.shake = 1.5; events.push({ kind: 'cover', cover: { ...cover } }); }
      for (const pig of [...s.pigs]) if (s.pigs.some(p => p.id === pig.id)) this.destroy(pig, events, 0);
      return events;
    }
    return [];
  }

  skillCost(id) {
    const spec = SKILLS.find(x => x.id === id);
    if (!spec) return Infinity;
    return Math.round(spec.base * Math.pow(1.92, this.state.skills[id]));
  }

  upgrade(id, now = Date.now()) {
    const spec = SKILLS.find(x => x.id === id);
    if (!spec || this.state.skills[id] >= spec.max) return false;
    const cost = this.skillCost(id);
    if (this.state.wallet < cost) return false;
    this.state.wallet -= cost;
    this.state.skills[id]++;
    this.advanceDaily('grow', now);
    return true;
  }

  settle(now = Date.now()) {
    const s = this.state;
    if (s.phase === 'settled') return { kind: 'settle', paid: resultWon(s.result), stars: s.result?.stars || 0 };
    this.accrueHome(now);
    const care = s.home.care;
    care.clean = clamp(care.clean - 6, 0, 100);
    care.hunger = clamp(care.hunger - 8, 0, 100);
    care.poopClock += 90;
    if (care.poopClock >= POOP_INTERVAL) { care.poopClock -= POOP_INTERVAL; this.addHomePoop(); }
    s.phase = 'settled'; s.time = 0; s.events.active = null; s.traps = []; s.trapClock = 0; s.trapInterval = 0;
    s.activePerks = []; s.perkChoices = []; s.perkPicked = false; s.fever = 0; s.feverCooldown = 0;
    const won = s.earned >= this.bill.target;
    const stars = won ? (s.earned >= this.bill.target * 1.75 || s.roundMaxCombo >= 15 ? 3 : s.earned >= this.bill.target * 1.35 ? 2 : 1) : 0;
    if (won) s.stageStars[s.stage] = Math.max(s.stageStars[s.stage] || 0, stars);
    s.result = { won, stars };
    s.maxStage = Math.max(s.maxStage, s.stage);
    if (resultWon(s.result)) {
      const parcel = s.home.parcel;
      parcel.stagesSince += 1;
      if (parcel.stagesSince >= PARCEL_STAGES_STEP) { parcel.ready = true; parcel.stagesSince = 0; }
    }
    if (resultWon(s.result) && s.roundPaid && s.stage <= 3) {
      this.recoverStamina(now);
      s.stamina = Math.max(s.stamina, Math.min(STAMINA_MAX, s.stamina + 1));
      if (s.stamina === STAMINA_MAX) s.staminaUpdatedAt = now;
    }
    return { kind: 'settle', paid: resultWon(s.result), stars: s.result?.stars || 0 };
  }

  extendReward() {
    const s = this.state;
    if (s.phase !== 'settled' || resultWon(s.result) || s.adExtended) return false;
    s.adExtended = true; s.phase = 'playing'; s.time = 8; s.fury = 10;
    return true;
  }

  nextStage(now = Date.now()) {
    const s = this.state;
    if (s.phase !== 'settled' || !this.spendStamina(now)) return false;
    const oldRank = rankFor(s.maxStage);
    if (resultWon(s.result)) s.stage++;
    s.maxStage = Math.max(s.maxStage, s.stage);
    s.rankPromotion = oldRank !== rankFor(s.maxStage) ? rankFor(s.maxStage) : null;
    s.phase = 'ready'; s.time = this.duration;
    s.earned = 0; s.combo = 0; s.roundMaxCombo = 0; s.lastHit = -999; s.charge = 0;
    s.fury = 0; s.shockCooldown = 0; s.adExtended = false; s.events = roundEvents();
    s.activePerks = []; s.perkChoices = []; s.perkPicked = false; s.fever = 0; s.feverCooldown = 0; s.adDoubled = false;
    s.pigs = []; s.traps = []; s.trapClock = 0; s.trapInterval = 0; s.covers = this.makeCovers(s.stage); s.spawnClock = 0; s.hamsterClock = 0;
    s.hamsterChaseId=null; s.hamsterChaseClock=0; s.result = null; s.roundPaid = true;
    this.fillTable();
    this.rollPerks();
    return true;
  }

  get nestRatePerMinute() { return this.state.home.nest.reduce((sum, level, i) => sum + (MERGE_PIGS[level-1]?.ratePerMinute || 0) * (this.state.home.shiny[i] ? 1.5 : 1), 0); }
  setProgress(themeId, home = this.state.home) {
    const items = FURNITURE.filter(f => f.themeId === themeId);
    const owned = items.filter(f => home.ownedItems.includes(f.id)).length;
    return { owned, total: items.length, complete: items.length > 0 && owned === items.length };
  }
  isThemeUnlocked(themeId) {
    const theme = HOME_THEMES.find(t => t.id === themeId);
    return !!theme && Math.max(this.state.stage, this.state.maxStage) >= theme.unlockStage;
  }
  get activeHomeThemes() { return HOME_THEMES.filter(t => this.setProgress(t.id).complete); }
  get homeRentMultiplier() { return Number((1 + this.activeHomeThemes.reduce((n, t) => n + (t.rentMultiplier - 1), 0)).toFixed(4)); }
  get homeSetBonus() { return this.activeHomeThemes.reduce((n,t) => n+t.smashBonus, 0); }
  get furnitureRatePerMinute() { return FURNITURE.filter(f => this.state.home.equipped[f.slot] === f.id).reduce((sum,f) => sum+f.ratePerMinute, 0); }
  get isHomeHappy() { const c = this.state.home.care; return c.clean >= 60 && c.hunger >= 60 && c.poops.length === 0; }
  get homeCareMultiplier() { return this.isHomeHappy ? 1.3 : 1; }
  get homeRatePerMinute() { return Number(((this.nestRatePerMinute + this.furnitureRatePerMinute)*this.homeRentMultiplier*this.homeCareMultiplier).toFixed(6)); }
  // Sub-second accrual can land a few floating-point bits below a whole coin.
  get homeClaimable() { return Math.floor(Number(this.state.home.bank.toFixed(8))); }
  get homeBonus() { return Math.min(.35, this.state.home.highestLevel * .025 + this.nestRatePerMinute * .0005) + this.homeSetBonus; }
  get adoptionCost() { return Math.round(80 * Math.pow(1.28, Math.min(40, this.state.home.adopted))); }
  get isHomeUnlocked() { const s = this.state; return Math.max(s.stage, s.maxStage) >= HOME_UNLOCK_STAGE || (s.phase === 'settled' && resultWon(s.result) && s.stage >= 1); }
  markHomeVisited() { this.state.tutorial.homeVisited = true; }
  markHomeUnlockSeen() { this.state.tutorial.homeUnlockSeen = true; }
  claimHomeWelcome(now = Date.now()) {
    if (this.state.tutorial.homeWelcomed) return { ok: false, pigGranted: 0 };
    this.accrueHome(now);
    this.state.tutorial.homeWelcomed = true;
    const h = this.state.home;
    let pigGranted = 0;
    if (h.nest.every(lv => lv === 0)) {
      h.nest[0] = 1; h.pigNames[0] = ''; h.shiny[0] = false;
      h.highestLevel = Math.max(1, h.highestLevel);
      pigGranted = 1;
      if (h.care.clean < 30 && h.care.hunger < 30) {
        h.care.clean = 78; h.care.hunger = 72; h.care.poops = h.care.poops.slice(0, 1); h.care.lastCareAt = now;
      }
    }
    return { ok: true, pigGranted };
  }
  advanceHomeGuide() { if (this.isHomeUnlocked && !this.state.tutorial.homeVisited) this.state.tutorial.homeGuideStep = 1; }
  get homeAttention() {
    if (!this.isHomeUnlocked) return false;
    if (!this.state.tutorial.homeVisited) return true;
    const h = this.state.home;
    return h.parcel.ready || h.care.poops.length > 0 || h.care.clean < 50 || h.care.hunger < 50 || h.bank >= 1 || FURNITURE.some(f => !h.ownedItems.includes(f.id) && this.isThemeUnlocked(f.themeId) && this.state.wallet >= f.price)
      || h.nest.some((level,i) => level > 0 && level < MERGE_PIGS.length && h.nest.indexOf(level) !== i);
  }

  accrueHome(now = Date.now()) {
    const h = this.state.home;
    if (!Number.isFinite(now) || now < h.lastAccrualAt) return h.bank;
    if (!h.parcel.ready && now >= h.parcel.nextAt) h.parcel.ready = true;
    const elapsed = Math.min(HOME_CAP_SECONDS-h.bankSeconds, (now-h.lastAccrualAt)/1000);
    if (this.homeRatePerMinute > 0) { h.bank += elapsed/60*this.homeRatePerMinute; h.bankSeconds += elapsed; }
    h.lastAccrualAt = now;
    const care = h.care;
    if (now >= care.lastCareAt) {
      const seconds = Math.min(HOME_CAP_SECONDS, (now-care.lastCareAt)/1000);
      care.clean = clamp(care.clean - seconds/60*(.6 + care.poops.length*.4), 0, 100);
      care.hunger = clamp(care.hunger - seconds/60*.8, 0, 100);
      care.poopClock += Math.min(seconds, 600);
      // Consume whole intervals even at the cap: no backlog after scooping.
      while (care.poopClock >= POOP_INTERVAL) { care.poopClock -= POOP_INTERVAL; this.addHomePoop(); }
      care.lastCareAt = now;
    }
    return h.bank;
  }

  openParcel(now = Date.now()) {
    const s = this.state, h = s.home;
    if (!this.isHomeUnlocked || !h.parcel.ready || !Number.isFinite(now)) return null;
    // Credit rent at the old rate before a parcel introduces a new resident.
    this.accrueHome(now);
    h.parcel.ready = false; h.parcel.nextAt = now + PARCEL_COOLDOWN_MS;
    h.parcel.opened += 1; h.parcel.stagesSince = 0;
    const reward = PARCEL_REWARDS[Math.floor(this.rng() * PARCEL_REWARDS.length)];
    let { kind, title } = reward, amount, note;
    if (kind === 'stamina') {
      this.recoverStamina(now); amount = 2; s.stamina += amount; note = '体力 +2';
    } else if (kind === 'baby' && h.nest.includes(0)) {
      const slot = h.nest.indexOf(0);
      h.nest[slot] = 1; h.pigNames[slot] = ''; h.shiny[slot] = false;
      h.highestLevel = Math.max(1, h.highestLevel);
      amount = 1; note = `Lv.1 ${MERGE_PIGS[0].name}入住啦`;
    } else {
      amount = kind === 'rent' ? Math.max(80, Math.round(this.homeRatePerMinute * 30))
        : Math.round((kind === 'baby' ? 220 : 160) * this.stageCoinScale);
      const fullNest = kind === 'baby';
      if (fullNest) kind = 'coins';
      s.wallet += amount; s.total += amount;
      note = `${fullNest ? '猪窝满啦，换成红包 ' : kind === 'rent' ? '30分钟房租 ' : ''}+¥${amount.toLocaleString('zh-CN')}`;
    }
    return { kind, title, note, amount };
  }

  checkHomeDiary(now = Date.now()) {
    const h = this.state.home;
    if (h.diary.pending) return h.diary.pending;
    if (!this.isHomeUnlocked || !Number.isFinite(now) || now - h.diary.lastAt < DIARY_MIN_OFFLINE_MS) return null;
    const coins = Math.max(38, Math.round(68 * this.stageCoinScale));
    const slot = h.nest.findIndex(level => level > 0);
    const pig = slot < 0 ? MERGE_PIGS[0].name : h.pigNames[slot] || MERGE_PIGS[h.nest[slot]-1].name;
    const template = DIARY_TEMPLATES[Math.floor(this.rng() * DIARY_TEMPLATES.length)];
    const words = { home: h.name, pig, coins: coins.toLocaleString('zh-CN') };
    const text = template.replace(/\{(home|pig|coins)\}/g, (_, key) => words[key]);
    h.diary.pending = { text, coins, at: now }; h.diary.lastAt = now;
    return h.diary.pending;
  }

  claimHomeDiary() {
    const h = this.state.home, pending = h.diary.pending;
    if (!pending) return null;
    this.state.wallet += pending.coins; this.state.total += pending.coins;
    h.diary.pending = null;
    return { text: pending.text, coins: pending.coins };
  }

  addHomePoop() {
    const care = this.state.home.care;
    if (care.poops.length >= 3) return null;
    // Deterministic safe floor positions; care never consumes gameplay RNG.
    const spots = [{x:108,y:312},{x:264,y:384},{x:188,y:304},{x:112,y:392},{x:268,y:308},{x:192,y:384}];
    const start = care.nextPoopId % spots.length;
    for (let i=0;i<spots.length;i++) {
      const p = spots[(start+i)%spots.length];
      if (care.poops.every(other => Math.hypot(p.x-other.x,p.y-other.y) >= 36)) {
        const poop = {id:care.nextPoopId++,...p}; care.poops.push(poop); return poop;
      }
    }
    return null;
  }

  scoopPoop(id = null, now = Date.now()) {
    this.accrueHome(now); const care = this.state.home.care;
    const index = id === null ? 0 : care.poops.findIndex(p => p.id === id);
    if (!care.poops.length || index < 0) return {ok:false,reward:0,remaining:care.poops.length,clean:care.clean,happy:this.isHomeHappy};
    const [removed] = care.poops.splice(index,1);
    care.clean = clamp(care.clean+10,0,100); care.scoopCount++;
    this.advanceDaily('care', now); this.advanceHomeGuide();
    this.state.wallet += 15; this.state.total += 15;
    return {ok:true,...removed,reward:15,remaining:care.poops.length,clean:care.clean,happy:this.isHomeHappy};
  }

  batheResidents(amount = 34, now = Date.now()) {
    this.accrueHome(now); const care = this.state.home.care, before = care.clean;
    care.clean = clamp(care.clean+(Number.isFinite(amount)?Math.max(0,amount):0),0,100); care.bathCount++;
    if (Number.isFinite(amount) && amount > 0) { this.advanceDaily('care', now); this.advanceHomeGuide(); }
    const reward = before < 95 && care.clean >= 100 ? 10 : 0;
    this.state.wallet += reward; this.state.total += reward;
    return {ok:true,before,clean:care.clean,sparkling:care.clean>=100,reward,happy:this.isHomeHappy};
  }

  feedResidents(snackId = 'apple', now = Date.now()) {
    this.accrueHome(now); const care = this.state.home.care, before = care.hunger;
    if (!['apple','melon','tea'].includes(snackId)) snackId = 'apple';
    care.hunger = clamp(care.hunger+28,0,100); care.fedCount++;
    this.advanceDaily('care', now); this.advanceHomeGuide();
    const reward = before < 95 ? 8 : 0;
    this.state.wallet += reward; this.state.total += reward;
    return {ok:true,snackId,before,hunger:care.hunger,full:care.hunger>=100,reward,happy:this.isHomeHappy};
  }

  receiveBaby(now = Date.now()) {
    this.accrueHome(now);
    const h = this.state.home, slot = h.nest.indexOf(0);
    if (slot === -1) {
      const events = []; this.award(60, events);
      return [{ kind: 'nurseryFull', amount: 60 }, ...events];
    }
    h.nest[slot] = 1; h.highestLevel = Math.max(1,h.highestLevel);
    h.pigNames[slot] = ''; h.shiny[slot] = this.rng() < .1;
    return [{ kind: 'adopt', slot, level: 1, shiny: h.shiny[slot] }];
  }

  captureBaby(id = this.state.pigs.find(p => p.type === 'baby')?.id, now = Date.now()) {
    const s = this.state, pig = s.pigs.find(p => p.id === id && p.type === 'baby');
    if (!pig || s.phase === 'settled') return [];
    if (s.phase === 'ready' && !this.startRound(now)) return [{ kind: 'staminaEmpty' }];
    s.pigs = s.pigs.filter(p => p.id !== id);
    return [{ kind: 'capture', pig: { ...pig } }, ...this.receiveBaby(now)];
  }

  adoptBaby(now = Date.now()) {
    const h = this.state.home, cost = this.adoptionCost;
    if (!h.nest.includes(0) || this.state.wallet < cost) return [];
    this.state.wallet -= cost; h.adopted++;
    return this.receiveBaby(now);
  }

  mergePigs(from, to, now = Date.now()) {
    const h = this.state.home;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from === to || from < 0 || to < 0 || from >= h.nest.length || to >= h.nest.length) return [];
    const level = h.nest[from];
    if (!level || level >= MERGE_PIGS.length || h.nest[to] !== level) return [];
    this.accrueHome(now);
    h.pigNames[to] = h.pigNames[to] || h.pigNames[from]; h.pigNames[from] = '';
    h.shiny[to] = h.shiny[to] || h.shiny[from] || this.rng() < .1; h.shiny[from] = false;
    h.nest[from] = 0; h.nest[to] = level+1; h.highestLevel = Math.max(h.highestLevel,level+1);
    this.advanceDaily('grow', now);
    return [{ kind: 'merge', slot: to, level: level+1, shiny: h.shiny[to] }];
  }

  renamePig(slot, name) {
    const h = this.state.home, cleaned = cleanName(name);
    if (!Number.isInteger(slot) || slot < 0 || slot >= NEST_SLOTS || !h.nest[slot] || !cleaned) return false;
    h.pigNames[slot] = cleaned;
    return true;
  }

  renameHome(name) {
    const cleaned = cleanName(name, 10);
    if (!cleaned) return false;
    this.state.home.name = cleaned;
    return true;
  }

  buyFurniture(id, now = Date.now()) {
    const spec = FURNITURE.find(f => f.id === id), h = this.state.home;
    if (!spec || !this.isThemeUnlocked(spec.themeId) || h.ownedItems.includes(id) || this.state.wallet < spec.price) return false;
    this.accrueHome(now); this.state.wallet -= spec.price; h.ownedItems.push(id);
    h.equipped[spec.slot] = id;
    return true;
  }

  equipFurniture(id, now = Date.now()) {
    const spec = FURNITURE.find(f => f.id === id), h = this.state.home;
    if (!spec || !h.ownedItems.includes(id)) return false;
    this.accrueHome(now);
    h.equipped[spec.slot] = h.equipped[spec.slot] === id ? null : id;
    return true;
  }

  claimHome(multiplier = 1, now = Date.now()) {
    if (![1,2].includes(multiplier)) return 0;
    this.accrueHome(now);
    const h = this.state.home, amount = this.homeClaimable*multiplier;
    if (amount <= 0) return 0;
    h.bank = 0; h.bankSeconds = 0;
    this.state.wallet += amount; this.state.total += amount;
    return amount;
  }

  startEvent(type) {
    const s = this.state, e = s.events;
    if (s.phase !== 'playing' || e.active || e.used.length >= 2 || e.used.includes(type) || !['scratch','moneyRain'].includes(type)) return [];
    e.used.push(type);
    if (type === 'scratch') {
      const reward = SCRATCH_REWARDS[Math.min(3,Math.floor(this.rng()*4))].id;
      e.active = { type, reward };
    } else {
      const count = 12+Math.min(4,Math.floor(this.rng()*5)), bombs = 2+(this.rng()<.5?1:0);
      // Normalized positions are shared by rendering and segment hit detection.
      const items = Array.from({length:count+bombs},(_,i) => ({ id:i, bomb:i>=count,
        x:.08+this.rng()*.84, delay:(i%count)/count*2.2, speed:.26+this.rng()*.06,
        amount:18+Math.min(17,Math.floor(this.rng()*18)), collected:false, variant:i%3 }));
      e.active = { type, remaining:5, elapsed:0, items };
    }
    return [{ kind: 'eventStart', type }];
  }

  revealScratch() {
    const active = this.state.events.active;
    if (active?.type !== 'scratch') return [];
    const spec = SCRATCH_REWARDS.find(r => r.id === active.reward);
    this.state.events.active = null;
    const events = [{ kind: 'scratchReward', reward: spec.id, name: spec.name }];
    if (spec.id === 'coins') this.award(spec.amount,events);
    if (spec.id === 'fury') this.state.fury = Math.max(this.state.fury,spec.amount);
    if (spec.id === 'stamina') {
      this.recoverStamina(); this.state.stamina = Math.max(this.state.stamina,Math.min(STAMINA_MAX,this.state.stamina+1));
    }
    if (spec.id === 'baby') events.push(...this.receiveBaby());
    return events;
  }

  collectRain(id) {
    const rain = this.state.events.active;
    if (rain?.type !== 'moneyRain' || rain.remaining <= 0) return [];
    const item = rain.items.find(i => i.id === id);
    if (!item || item.collected) return [];
    const y = rainY(item,rain.elapsed);
    if (rain.elapsed < item.delay || y < 0 || y > 1.1) return [];
    item.collected = true;
    const events = [{ kind: item.bomb ? 'rainBomb' : 'rainCash', item: { ...item }, y }];
    if (item.bomb) rain.remaining = Math.max(0,rain.remaining-1);
    else this.award(item.amount,events);
    if (rain.remaining <= 0) { this.state.events.active = null; events.push({ kind: 'eventEnd' }); }
    return events;
  }

  sanitizeHome(raw, now) {
    const h = this.blank(now).home;
    if (!raw || typeof raw !== 'object') return h;
    h.name = cleanName(raw.name, 10) || DEFAULT_HOME_NAME;
    h.nest = Array.from({length:NEST_SLOTS},(_,i) => clamp(Math.floor(Number(raw.nest?.[i])||0),0,MERGE_PIGS.length));
    h.pigNames = h.nest.map((level,i) => level ? cleanName(raw.pigNames?.[i]) : '');
    h.shiny = h.nest.map((level,i) => !!level && raw.shiny?.[i] === true);
    h.adopted = clamp(Math.floor(Number(raw.adopted)||0),0,100000);
    const finite = (v,fallback=0) => Number.isFinite(Number(v)) ? Math.max(0,Number(v)) : fallback;
    const bounded = (value, fallback, max = Number.MAX_SAFE_INTEGER) => Number.isFinite(value) ? clamp(Math.floor(value), 0, max) : fallback;
    if (raw.parcel && typeof raw.parcel === 'object' && !Array.isArray(raw.parcel)) {
      const p = raw.parcel;
      h.parcel = { ready: typeof p.ready === 'boolean' ? p.ready : true,
        nextAt: bounded(p.nextAt, now, now + PARCEL_COOLDOWN_MS),
        opened: bounded(p.opened, 0), stagesSince: bounded(p.stagesSince, 0, PARCEL_STAGES_STEP - 1) };
    }
    if (raw.diary && typeof raw.diary === 'object' && !Array.isArray(raw.diary)) {
      h.diary.lastAt = bounded(raw.diary.lastAt, now, now);
      const p = raw.diary.pending;
      if (p && typeof p === 'object' && !Array.isArray(p) && typeof p.text === 'string' && p.text.trim()
        && Number.isSafeInteger(p.coins) && p.coins > 0 && Number.isFinite(p.at)) {
        h.diary.pending = { text: cleanName(p.text, 240), coins: p.coins, at: bounded(p.at, now, now) };
      }
    }
    const legacy = !Array.isArray(raw.ownedItems);
    const oldIds = [...new Set(Array.isArray(raw.furniture) ? raw.furniture.filter(id => Object.hasOwn(LEGACY_FURNITURE,id)) : [])];
    const ids = legacy ? oldIds.map(id => LEGACY_FURNITURE[id].id) : raw.ownedItems;
    h.ownedItems = [...new Set(ids.filter(id => FURNITURE.some(f => f.id === id)))];
    if (legacy) {
      // Purchase order resolves shared major slots; every old item remains owned.
      for (const id of h.ownedItems) { const item = FURNITURE.find(f => f.id === id); h.equipped[item.slot] = id; }
    } else {
      for (const slot of HOME_SLOTS) {
        const id = raw.equipped?.[slot];
        if (h.ownedItems.includes(id) && FURNITURE.some(f => f.id === id && f.slot === slot)) h.equipped[slot] = id;
      }
    }
    h.bankSeconds = Math.min(HOME_CAP_SECONDS,finite(raw.bankSeconds));
    // Earned money survives loadouts with a lower (even zero) rate.
    h.bank = finite(raw.bank);
    h.lastAccrualAt = Math.min(now,finite(raw.lastAccrualAt,now));
    // Keep existing savings intact; all pending time (including V7 imports) now
    // accrues at V7.6 minute rates in load(), never the retired second rates.
    h.highestLevel = Math.max(...h.nest,clamp(Math.floor(finite(raw.highestLevel)),0,MERGE_PIGS.length));
    if (raw.care && typeof raw.care === 'object' && !Array.isArray(raw.care)) {
      const c = raw.care, care = h.care;
      const bounded = (value,fallback,min,max) => Number.isFinite(value) ? clamp(value,min,max) : fallback;
      for (const key of ['clean','hunger']) care[key] = bounded(c[key],care[key],0,100);
      for (const key of ['fedCount','bathCount','scoopCount']) care[key] = Math.floor(bounded(c[key],0,0,1e9));
      care.lastCareAt = bounded(c.lastCareAt,now,0,now);
      care.poopClock = bounded(c.poopClock,0,0,POOP_INTERVAL-Number.EPSILON*POOP_INTERVAL);
      if (Array.isArray(c.poops)) {
        care.poops = [];
        for (const p of c.poops) {
          if (care.poops.length === 3) break;
          if (!p || !Number.isInteger(p.id) || p.id < 1 || p.id > 1e9 || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
          const spot = {id:p.id,x:clamp(p.x,92,282),y:clamp(p.y,296,396)};
          if (care.poops.every(other => other.id !== spot.id && Math.hypot(other.x-spot.x,other.y-spot.y) >= 36)) care.poops.push(spot);
        }
      }
      care.nextPoopId = Math.max(1,...care.poops.map(p=>p.id+1),Math.floor(bounded(c.nextPoopId,2,1,1e9)));
    }
    return h;
  }

  sanitizeEvents(raw) {
    const e = roundEvents();
    if (!raw || typeof raw !== 'object') return e;
    e.used = [...new Set((Array.isArray(raw.used)?raw.used:[]).filter(t=>['scratch','moneyRain'].includes(t)))];
    for (const key of ['halfChecked','rareChecked','babyChecked']) e[key] = raw[key] === true;
    const a = raw.active;
    if (a?.type === 'scratch' && SCRATCH_REWARDS.some(r => r.id === a.reward)) e.active = {type:a.type,reward:a.reward};
    if (a?.type === 'moneyRain' && Number.isFinite(a.remaining) && a.remaining > 0 && Number.isFinite(a.elapsed) && Array.isArray(a.items)) {
      e.active = {type:a.type, remaining:clamp(a.remaining,0,5), elapsed:clamp(a.elapsed,0,5), items:a.items.slice(0,19).filter(i => Number.isInteger(i.id) && [i.x,i.delay,i.speed,i.amount].every(Number.isFinite)).map(i => ({id:i.id,x:clamp(i.x,.08,.92),delay:clamp(i.delay,0,3),speed:clamp(i.speed,.26,.32),amount:clamp(Math.round(i.amount),18,35),bomb:i.bomb===true,collected:i.collected===true,variant:clamp(Number(i.variant)||0,0,2)}))};
    }
    if (e.active && !e.used.includes(e.active.type)) e.used.push(e.active.type);
    return e;
  }

  save() {
    return JSON.stringify({ version: 8, state: this.state });
  }

  load(raw, now = Date.now()) {
    try {
      const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (![1, 2, 3, 5, 6, 7, 7.5, 7.6, 8].includes(data?.version) || !data.state || !Number.isFinite(data.state.stage)) return false;
      const base = this.blank(now), incoming = data.state;
      const stage = Math.max(1, Math.floor(incoming.stage));
      const maxStage = Math.max(stage, Number.isFinite(Number(incoming.maxStage)) ? Math.floor(Number(incoming.maxStage)) : stage);
      const theme = THEMES[(stage-1)%THEMES.length];
      this.state = { ...base, ...incoming, stage, maxStage,
        skills: Object.fromEntries(SKILL_IDS.map(k => [k, clamp(Math.floor(Number(incoming.skills?.[k])) || 0, 0, SKILLS.find(x => x.id === k).max)])),
        pigs: Array.isArray(incoming.pigs) ? incoming.pigs.filter(p => species(p.type) && Number.isFinite(p.id)).slice(0, PIG_LIMIT).map(p => ({ ...p, shield: stage >= 3 && ['pink','disguise','gold'].includes(p.type) && p.shield === 1 ? 1 : 0, status: p.status || 'running', coverId: p.coverId ?? null })) : [],
        covers: data.version >= 6 && Array.isArray(incoming.covers) && incoming.covers.length === 9 && incoming.covers.every(c => SIZE_TIERS.includes(c.sizeTier) && Number.isFinite(c.x) && Number.isFinite(c.z)) ? incoming.covers.map((c,i) => ({ ...c, kind: theme.props[i] })) : this.makeCovers(stage),
        album: Array.isArray(incoming.album) ? [...new Set(incoming.album.filter(type => Object.hasOwn(PIGS, type)))] : [] };
      this.state.stageStars = Object.fromEntries(Object.entries(incoming.stageStars && typeof incoming.stageStars === 'object' && !Array.isArray(incoming.stageStars) ? incoming.stageStars : {})
        .filter(([key, stars]) => /^[1-9]\d*$/.test(key) && Number.isSafeInteger(Number(key)) && Number(key) <= maxStage && Number.isInteger(stars) && stars >= 1 && stars <= 3));
      this.state.starChestsClaimed = Number.isSafeInteger(incoming.starChestsClaimed)
        ? clamp(incoming.starChestsClaimed, 0, Math.floor(this.totalStars / this.starChestStep)) : 0;
      this.state.albumClaimed = [...new Set((Array.isArray(incoming.albumClaimed) ? incoming.albumClaimed : [])
        .filter(count => ALBUM_MILESTONES.some(m => m.count === count) && count <= this.state.album.length))];
      const cleanIds = (value, specs) => [...new Set((Array.isArray(value) ? value : []).filter(id => specs.some(spec => spec.id === id)))];
      this.state.meals = { dayKey: incoming.meals?.dayKey === '' ? '' : localDayKey(now), claimed: incoming.meals?.dayKey === localDayKey(now) ? cleanIds(incoming.meals.claimed, MEAL_SUBSIDIES) : [] };
      this.state.overtakeClaimed = cleanIds(incoming.overtakeClaimed, LEADERBOARD_RIVALS);
      this.state.bounty = this.blankBounty();
      const wanted = this.dailyBounty(now), savedBounty = incoming.bounty;
      if (wanted && savedBounty?.dayKey === wanted.dayKey) {
        this.state.bounty.cleared = savedBounty.cleared === true;
        if (savedBounty.specId === wanted.id && savedBounty.maxHp === Math.max(12, wanted.hp) && Number.isInteger(savedBounty.hp) && (savedBounty.hp > 0 || this.state.bounty.cleared && savedBounty.hp === 0) && savedBounty.hp <= savedBounty.maxHp && Number.isSafeInteger(savedBounty.reward) && savedBounty.reward >= 260 && savedBounty.reward <= wanted.reward) {
          Object.assign(this.state.bounty, { hp: savedBounty.hp, maxHp: savedBounty.maxHp, reward: savedBounty.reward, specId: wanted.id });
        }
      }
      if (savedBounty?.dayKey === '') this.state.bounty = this.blankBounty();
      this.state.weaponSkin = this.isSkinUnlocked(incoming.weaponSkin) ? incoming.weaponSkin : 'classic';
      this.state.roundMaxCombo = this.state.phase !== 'ready' && Number.isSafeInteger(incoming.roundMaxCombo) ? Math.max(0, incoming.roundMaxCombo) : 0;
      if (incoming.result && typeof incoming.result === 'object') {
        const won = incoming.result.won === true;
        this.state.result = { won, stars: won ? clamp(Number.isInteger(incoming.result.stars) ? incoming.result.stars : 1, 1, 3) : 0 };
      } else this.state.result = typeof incoming.result === 'boolean' ? incoming.result : null;
      let bossSeen = false;
      this.state.pigs = this.state.pigs.filter(p => {
        if (species(p.type).unlockStage > stage || p.type === 'boss' && bossSeen) return false;
        if (p.type === 'boss') { bossSeen = true; p.status = 'running'; p.coverId = null; }
        if (p.type === 'ghost') p.phased = ghostPhased(p.age);
        return true;
      });
      this.state.seenPigIntros = Array.isArray(incoming.seenPigIntros) ? [...new Set(incoming.seenPigIntros.filter(type => PIGS[type]?.unlockStage <= maxStage))] : [];
      this.state.rankPromotion = incoming.rankPromotion === rankFor(stage) ? incoming.rankPromotion : null;
      this.state.traps = [];
      this.state.trapClock = stage >= 2 && Number.isFinite(incoming.trapClock) ? clamp(incoming.trapClock,0,5.5) : 0;
      this.state.trapInterval = stage >= 2 && Number.isFinite(incoming.trapInterval) && incoming.trapInterval >= 4.2 && incoming.trapInterval <= 5.5 ? incoming.trapInterval : 0;
      if (stage >= 2 && this.state.phase === 'playing' && Array.isArray(incoming.traps)) for (const t of incoming.traps) {
        if (this.state.traps.length >= (stage >= 5 ? 2 : 1)) break;
        if (!t || t.kind !== 'pan' || !Number.isSafeInteger(t.id) || t.id < 1 || ![t.x,t.z,t.age].every(Number.isFinite) || t.age < 0 || t.age >= 3.8) continue;
        if (t.x < WORLD_BOUNDS.minX || t.x > WORLD_BOUNDS.maxX || t.z < WORLD_BOUNDS.minZ || t.z > WORLD_BOUNDS.maxZ || this.state.traps.some(other => other.id === t.id)) continue;
        this.state.traps.push({ id:t.id, x:t.x, z:t.z, age:t.age, life:3.8, kind:'pan' });
      }
      this.state.nextId = Math.max(Number.isSafeInteger(incoming.nextId) ? incoming.nextId : 1, ...this.state.pigs.map(p=>p.id+1), ...this.state.traps.map(t=>t.id+1));
      // Reattach legacy hidden pigs to the regenerated panorama without losing progression.
      for (const pig of this.state.pigs) {
        const cover = this.state.covers.find(c => c.id === pig.coverId);
        if (pig.status === 'hiding' && cover) { pig.x = cover.x; pig.z = cover.z; }
        else { pig.x = clamp(Number(pig.x) || 0, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX); pig.z = clamp(Number(pig.z) || 0, WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ); }
      }
      this.state.wallet = Math.max(0, Number(this.state.wallet) || 0);
      this.state.time = Math.max(0, Number(this.state.time) || 0);
      // Daily quests allow +2; parcels and claimed star chests each allow another +2.
      const opened = incoming.home?.parcel?.opened;
      const parcelStamina = Number.isSafeInteger(opened) ? clamp(opened, 0, 1e9) * 2 : 0;
      this.state.stamina = data.version === 1 ? STAMINA_MAX : clamp(Math.floor(Number(incoming.stamina) || 0), 0, STAMINA_MAX + 2 + parcelStamina + this.state.starChestsClaimed * 2 + this.state.meals.claimed.length * 2);
      this.state.staminaUpdatedAt = data.version === 1 || !Number.isFinite(Number(incoming.staminaUpdatedAt)) ? now : Math.min(now, Number(incoming.staminaUpdatedAt));
      this.state.roundPaid = data.version === 1 ? incoming.phase !== 'ready' : incoming.roundPaid === true;
      this.state.pendingFury = incoming.pendingFury === true;
      this.state.checkin = {
        days: Number.isFinite(incoming.checkin?.days) ? clamp(Math.floor(incoming.checkin.days),0,7) : 0,
        lastDayKey: typeof incoming.checkin?.lastDayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(incoming.checkin.lastDayKey) ? incoming.checkin.lastDayKey : ''
      };
      // Pre-V15 saves already experienced the one-step tour. Do not re-onboard
      // returning players; V15 partial progress resumes the remaining step.
      const tutorialDone = !Object.hasOwn(incoming.tutorial || {}, 'pigSmashed') || maxStage > 1 || incoming.tutorial?.pigSmashed === true;
      this.state.tutorial = { grassTapped: tutorialDone || incoming.tutorial?.grassTapped === true, pigSmashed: tutorialDone };
      this.state.tutorialPigId = !tutorialDone && this.state.pigs.some(p => p.id === incoming.tutorialPigId) ? incoming.tutorialPigId : null;
      const ids = value => [...new Set((Array.isArray(value) ? value : []).filter(id => PERKS.some(p => p.id === id)))].slice(0,3);
      const roundActive = stage >= 2 && this.state.phase !== 'settled';
      this.state.perkChoices = roundActive ? ids(incoming.perkChoices) : [];
      this.state.activePerks = roundActive ? ids(incoming.activePerks) : [];
      this.state.perkPicked = roundActive && incoming.perkPicked === true && this.state.activePerks.length > 0;
      if (!this.state.perkPicked) this.state.activePerks = [];
      for (const [key,max] of [['fever',4],['feverCooldown',10]]) this.state[key] = this.state.phase === 'playing' && Number.isFinite(incoming[key]) ? clamp(incoming[key],0,max) : 0;
      this.state.adDoubled = incoming.adDoubled === true;
      this.state.daily = { dayKey: localDayKey(now), progress: { smash: 0, care: 0, grow: 0 }, claimed: [] };
      if (incoming.daily?.dayKey === localDayKey(now)) {
        for (const q of DAILY_QUESTS) {
          const n = incoming.daily.progress?.[q.id];
          this.state.daily.progress[q.id] = Number.isFinite(n) ? clamp(Math.floor(n),0,q.target) : 0;
          if (this.state.daily.progress[q.id] >= q.target && Array.isArray(incoming.daily.claimed) && incoming.daily.claimed.includes(q.id)) this.state.daily.claimed.push(q.id);
        }
      }
      this.state.home = this.sanitizeHome(incoming.home, now);
      const h = this.state.home;
      this.state.tutorial.homeVisited = typeof incoming.tutorial?.homeVisited === 'boolean'
        ? incoming.tutorial.homeVisited
        : maxStage >= 3 || h.ownedItems.length > 0 || h.adopted > 0 || h.care.fedCount > 0 || h.care.bathCount > 0 || h.care.scoopCount > 0;
      this.state.tutorial.homeGuideStep = incoming.tutorial?.homeGuideStep === 1 ? 1 : 0;
      this.state.tutorial.homeWelcomed = typeof incoming.tutorial?.homeWelcomed === 'boolean'
        ? incoming.tutorial.homeWelcomed
        : this.state.tutorial.homeVisited || h.nest.some(lv => lv > 0) || maxStage >= 3;
      this.state.tutorial.homeUnlockSeen = typeof incoming.tutorial?.homeUnlockSeen === 'boolean'
        ? incoming.tutorial.homeUnlockSeen
        : this.state.tutorial.homeVisited || this.state.tutorial.homeWelcomed || maxStage >= 3 || h.ownedItems.length > 0 || h.adopted > 0;
      this.state.events = this.sanitizeEvents(data.version >= 7 ? incoming.events : null);
      if (this.state.phase !== 'playing') this.state.events.active = null;
      this.accrueHome(now);
      this.recoverStamina(now);
      return true;
    } catch { return false; }
  }

  reset() { this.state = this.blank(); this.fillTable(); }
}

function performanceNow() { return typeof performance === 'undefined' ? Date.now() : performance.now(); }

export const rainY = (item, elapsed) => -.08 + Math.max(0,elapsed-item.delay)*item.speed;
