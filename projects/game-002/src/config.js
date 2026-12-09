// Fill with the rewarded-video unit from the target platform console.
export const AD_UNIT_ID = '';
// Piggy Trot Theme: entirely local Web Audio synthesis.
export const BGM_TRACKS = { play: 'assets/audio/bgm_play.m4a', chill: 'assets/audio/bgm_chill.m4a' };
// Development only: never submit a build with simulated ad rewards enabled.
export const ENABLE_AD_PREVIEW = false;

export const PERKS = Object.freeze([
  { id: 'bigHammer', icon: 'mallet', name: '巨无霸锤头', note: '砸击范围 +45%'},
  { id: 'redbullHamster', icon: 'hamster', name: '仓鼠喝红牛', note: '仓鼠攻速 ×2 · 至少赠送 1 只'},
  { id: 'critGoldRain', icon: 'coin', name: '暴击爆金雨', note: '暴击金币 +30%'},
  { id: 'bossBuster', icon: 'shield', name: '老板克星', note: '黑锅直接反杀赚金币'},
  { id: 'comboFlow', icon: 'bolt', name: '闪电连击', note: '连击不易断 · 每次 +2'},
  { id: 'coinMagnet', icon: 'coin', name: '磁场吸金', note: '本局砸猪金币 +35%'}
].map(Object.freeze));
export const DAILY_QUESTS = Object.freeze([
  { id: 'smash', name: '砸碎 15 只猪', target: 15, coins: 180 },
  { id: 'care', name: '小屋照料 1 次', target: 1, stamina: 2 },
  { id: 'grow', name: '升级或合成 1 次', target: 1, coins: 260 }
].map(Object.freeze));

export const CHECKIN_REWARDS = Object.freeze([
  { name: '¥188 摸鱼启动金', coins: 188 },
  { name: 'Lv.2 摸鱼小猪仔', pigLevel: 2, fallbackCoins: 288 },
  { name: '¥488 奶茶补贴', coins: 488 },
  { name: '体力补满 + 开局暴走', staminaFull: true },
  { name: '¥1,200 暴富红包', coins: 1200 },
  { name: 'Lv.3 招财胖金猪', pigLevel: 3, fallbackCoins: 888 },
  { name: '¥3,888 逆袭大奖 + 暴走', coins: 3888, staminaFull: true }
].map(Object.freeze));

export const THEMES = [
  { id: 'jungle', icon: 'grass', name: '涂鸦丛林', props: ['palm','rock','bush','mushroom','hollow','fern','log','flowers','vine'] },
  { id: 'office', icon: 'office', name: '摸鱼办公桌', props: ['monitor','coffee','cactus','papers','boxes','stapler','keyboard','files','chair'] },
  { id: 'beach', icon: 'beach', name: '速写海岛滩', props: ['umbrella','coconuts','shell','ring','castle','bucket','starfish','cooler','surfboard'] },
  { id: 'store', icon: 'store', name: '深夜便利店', props: ['shelf','basket','noodles','crate','cat','bottle','snacks','register','fridge'] },
  { id: 'nightmarket', icon: 'pot', name: '街头涂鸦夜市', props: ['grill','stool','jellycart','ringstall','marketumbrella','beercrate','lanternpost','stewpot','menuboard'] },
  { id: 'subway', icon: 'train', name: '早高峰地铁站', props: ['traindoor','backpack','turnstile','bench','ticketmachine','briefcase','platformsign','stationbin','routeboard'] },
  { id: 'carnival', icon: 'wheel', name: '周末游乐场', props: ['carousel','gift','popcorn','balloonbooth','clawmachine','teddy','parksign','basketball','ticketbooth'] },
  { id: 'bathhouse', icon: 'tub', name: '东北大澡堂', props: ['tub','towel','duck','bed','basin','slipper','bottle','heater','sign'] },
  { id: 'mahjong', icon: 'tile', name: '奶奶麻将馆', props: ['mjtable','tile','mug','seeds','fan','stool','catstatue','thermos','lantern'] },
  { id: 'gym', icon: 'gym', name: '办卡不去年卡房', props: ['dumbbell','treadmill','yogaball','protein','scale','rope','rack','jug','sandbag'] },
  { id: 'hotpot', icon: 'pot', name: '凌晨海底捞', props: ['pot','beef','tripe','sauce','bench','apron','icejelly','chopsticks','neon'] },
  { id: 'moon', icon: 'moon', name: '梦想月球基地', props: ['rocket','meteor','rover','radar','moondome','spacebox','helmet','moonflag','solar'] }
];
export const BILLS = [
  { name: '本月奶茶续命债', target: 150 },
  { name: '老板画的大饼债', target: 420 },
  { name: '防晒霜分期账单', target: 1050 },
  { name: '凌晨三点关东煮债', target: 2400 },
  { name: '小龙虾啤酒局欠费', target: 5200 },
  { name: '迟到扣工资补差', target: 10500 },
  { name: '抓娃娃上头血本债', target: 20000 },
  { name: '搓澡加盐奶浴账单', target: 36000 },
  { name: '胡牌给红包应急债', target: 64000 },
  { name: '一年只去一次私教债', target: 110000 },
  { name: '甩面小哥加菜账单', target: 185000 },
  { name: '逃离地球船票尾款', target: 310000 },
  ...['丛林露营天幕债','人体工学椅分期债','马尔代夫VIP岛债','便利店包场宵夜债',
    '夜市龙虾王冠债','头等舱升舱账单','游乐场VIP免排队债','搓澡黄金包间债',
    '雀神锦标赛报名债','私教十年至尊卡债','火锅底料股东账单','火星买房首付账单']
    .map((name, i) => ({ name, target: Math.round(310000 * Math.pow(1.52, i+1) / 500) * 500 }))
];

export const RANK_TITLES = Object.freeze([
  { stage: 1, title: '吃土实习生'}, { stage: 4, title: '奶茶自由人'},
  { stage: 8, title: '摸鱼大师'}, { stage: 12, title: '拆迁暴发户'},
  { stage: 16, title: '月球包租公'}, { stage: 21, title: '宇宙猪皇首富'}
].map(Object.freeze));
export const rankFor = stage => RANK_TITLES.filter(rank => rank.stage <= stage).at(-1)?.title || RANK_TITLES[0].title;
export const PIG_NICKNAMES = Object.freeze(['暴富', '旺财', '摸鱼王', '小甜饼', '奶盖', '元宝']);
export const DEFAULT_HOME_NAME = '我的涂鸦小屋';
export const HOME_NAMES = Object.freeze(['我的涂鸦小屋', '暴富猪猪屋', '摸鱼避难所', '招财小金库', '快乐养猪场', '奶茶自由阁']);
export const SHINY_MESSAGE = '欧皇暴击！闪光限定猪！';

export function billFor(stage) {
  if (stage <= BILLS.length) return BILLS[Math.max(0, stage - 1)];
  return { name: `打工人第${stage}月生存账单`, target: Math.round(BILLS.at(-1).target * Math.pow(1.52, stage - BILLS.length) / 500) * 500 };
}
export const weaponTierFor = level => level >= 15 ? 5 : level >= 10 ? 4 : level >= 6 ? 3 : level >= 2 ? 2 : 1;
export const SKILLS = [
  { id: 'weapon', short: '武器进化', tag: '越砸越强', name: '武器进化', icon: 'mallet', note: '红木锤 → 黄金锤 → 猫爪 → 雷电彩虹 → 鎏金财神巨爪', base: 75, max: 18 },
  { id: 'resonance', short: '碎瓷共振', tag: '碎一震圈', name: '碎瓷共振波', icon: 'sparkle', note: '碎一只，震一圈', base: 110, max: 20 },
  { id: 'hamster', short: '打工仓鼠', tag: '自动敲罐', name: '打工仓鼠军团', icon: 'hamster', note: '召唤自动敲罐搭子', base: 130, max: 18 },
  { id: 'rare', short: '稀有雷达', tag: '稀有常来', name: '稀有猪雷达', icon: 'crown', note: '金猪、逃跑猪、炸弹猪更多', base: 100, max: 20 },
  { id: 'crit', short: '暴击狂潮', tag: '连击暴富', name: '暴击连击狂潮', icon: 'bolt', note: '暴击率与金币倍率飙升', base: 95, max: 20 },
  { id: 'time', short: '账单延期', tag: '多砸两秒', name: '账单延期券', icon: 'clock', note: '每级增加 2 秒 · 满级 +30 秒', base: 90, max: 15 }
];

export const PIGS = {
  pink: { name: '偷懒粉猪', hp: 2, reward: 18 },
  crystal: { name: '薄荷脆脆猪', hp: 1, reward: 30 },
  disguise: { name: '偷溜伪装猪', hp: 2, reward: 36 },
  runner: { name: '戏精长腿猪', hp: 2, reward: 54 },
  gold: { name: '皇冠肥金猪', hp: 7, reward: 120 },
  bomb: { name: '炸毛炸弹猪', hp: 2, reward: 24 },
  freezer: { name: '冰镇摸鱼猪', icon: 'sparkle', hp: 2, reward: 48, unlockStage: 5, note: '砸碎 +2.5 秒！'},
  magnet: { name: '吸金财神猪', icon: 'sparkle', hp: 3, reward: 68, unlockStage: 8, note: '砸碎惊出全场藏猪，再喷金币！'},
  ghost: { name: '摸鱼隐身猪', icon: 'sparkle', hp: 2, reward: 96, unlockStage: 11, note: '现身击碎金币 ×3，暴走可抓隐身！'},
  boss: { name: '巨型 BOSS 猪王', icon: 'sparkle', hp: 10, reward: 240, unlockStage: 15, note: '每砸一下喷金币，击碎爆大奖！'}
};

// Pig ratePerMinute values are coins/minute, never coins/second.
// Home merge levels remain separate from the ten-species smashing album.
export const BABY = { name: '幼崽奶猪', hp: 1, reward: 0, label: '带我回家!'};
// Eight slots make Lv.8 reachable from Lv.1 through two-to-one merges.
export const NEST_SLOTS = 8;
export const MERGE_PIGS = [
  { level: 1, name: '呆萌奶猪', ratePerMinute: 6 },
  { level: 2, name: '墨镜潮猪', ratePerMinute: 16 },
  { level: 3, name: '皇冠土豪猪', ratePerMinute: 42 },
  { level: 4, name: '火箭飞猪', ratePerMinute: 100 },
  { level: 5, name: '赛博财神猪', ratePerMinute: 220 },
  { level: 6, name: '夜市烤串猪', ratePerMinute: 480 },
  { level: 7, name: '游乐星光猪', ratePerMinute: 1050 },
  { level: 8, name: '月球亿万猪皇', ratePerMinute: 2400 }
];
// V7.6: all idle rates are coins/minute. Ownership unlocks bonds; equipped slots pay rent.
export const HOME_SLOTS = ['wall', 'floor', 'bed', 'decor', 'lamp', 'major'];
export const SLOT_NAMES = { wall: '墙纸', floor: '地板', bed: '床铺', decor: '摆件', lamp: '灯饰', major: '大件'};
export const HOME_THEMES = [
  { id: 'forest', name: '奶油森林', shortName: '奶油森林', unlockStage: 1, rentMultiplier: 1.25, smashBonus: 0, note: '房租 +25% · 房间裂纹完全修复'},
  { id: 'cat', name: '吸猫电竞', shortName: '吸猫电竞', unlockStage: 3, rentMultiplier: 1.30, smashBonus: .12, note: '房租 +30% · 砸猪金币 +12%'},
  { id: 'mansion', name: '暴富豪宅', shortName: '暴富豪宅', unlockStage: 5, rentMultiplier: 1.35, smashBonus: .18, note: '房租 +35% · 砸猪金币 +18% · 手绘金星'},
  { id: 'cyber', name: '发疯工位', shortName: '发疯工位', unlockStage: 8, rentMultiplier: 1.40, smashBonus: .15, note: '房租 +40% · 砸猪 +15%'},
  { id: 'bath', name: '东北搓澡', shortName: '东北搓澡', unlockStage: 12, rentMultiplier: 1.45, smashBonus: .18, note: '房租 +45% · 砸猪 +18%'},
  { id: 'abstract', name: '抽象宇宙', shortName: '抽象宇宙', unlockStage: 16, rentMultiplier: 1.50, smashBonus: .22, note: '房租 +50% · 砸猪 +22%'},
];
export const FURNITURE_ITEMS = [
  { id: 'forest-wall', themeId: 'forest', slot: 'wall', name: '奶油碎花墙纸', price: 350, ratePerMinute: 1, note: '把小花画满整面墙'},
  { id: 'forest-floor', themeId: 'forest', slot: 'floor', name: '暖木人字地板', price: 550, ratePerMinute: 2, note: '赤脚踩上去暖暖的'},
  { id: 'forest-bed', themeId: 'forest', slot: 'bed', name: '云朵软床', price: 800, ratePerMinute: 3, note: '纸箱床终于退休'},
  { id: 'forest-decor', themeId: 'forest', slot: 'decor', name: '不死绿植角', price: 1100, ratePerMinute: 4, note: '连仙人掌都在摸鱼'},
  { id: 'forest-lamp', themeId: 'forest', slot: 'lamp', name: '月亮落地灯', price: 1300, ratePerMinute: 5, note: '加班也有月光'},
  { id: 'forest-major', themeId: 'forest', slot: 'major', name: '躺平懒人沙发', price: 2100, ratePerMinute: 7, note: '窝着就能赚房租'},
  { id: 'cat-wall', themeId: 'cat', slot: 'wall', name: '薄荷手账格纹墙', price: 2400, ratePerMinute: 4, note: '猫爪偷偷按在格子里'},
  { id: 'cat-floor', themeId: 'cat', slot: 'floor', name: '棋盘格涂鸦地砖', price: 3800, ratePerMinute: 6, note: '黑白格子也要画歪一点'},
  { id: 'cat-bed', themeId: 'cat', slot: 'bed', name: '巨型猫窝床', price: 5400, ratePerMinute: 8, note: '今天轮到小猪吸猫'},
  { id: 'cat-decor', themeId: 'cat', slot: 'decor', name: '三层纸箱猫爬架', price: 7000, ratePerMinute: 10, note: '纸箱才是猫的豪宅'},
  { id: 'cat-lamp', themeId: 'cat', slot: 'lamp', name: '霓虹猫耳氛围灯', price: 7800, ratePerMinute: 12, note: '薄荷猫耳亮一整晚'},
  { id: 'cat-major', themeId: 'cat', slot: 'major', name: '复古双人街机台', price: 11600, ratePerMinute: 15, note: '和打工搭子一起摸鱼'},
  { id: 'mansion-wall', themeId: 'mansion', slot: 'wall', name: '鎏金星芒壁纸', price: 14000, ratePerMinute: 14, note: '每一颗星都是暴富愿望'},
  { id: 'mansion-floor', themeId: 'mansion', slot: 'floor', name: '大理石金边地板', price: 22000, ratePerMinute: 20, note: '金线沿着奶油石纹跑'},
  { id: 'mansion-bed', themeId: 'mansion', slot: 'bed', name: '皇冠丝绒猪床', price: 31000, ratePerMinute: 26, note: '今日起小猪正式登基'},
  { id: 'mansion-decor', themeId: 'mansion', slot: 'decor', name: '招财金猪展柜', price: 40000, ratePerMinute: 34, note: '财运也要好好收藏'},
  { id: 'mansion-lamp', themeId: 'mansion', slot: 'lamp', name: '浮空水晶吊灯', price: 45000, ratePerMinute: 40, note: '水晶把月光折成小星星'},
  { id: 'mansion-major', themeId: 'mansion', slot: 'major', name: '私人奶茶自助吧台', price: 68000, ratePerMinute: 46, note: '从此实现奶茶自由'},
  { id: 'cyber-wall', themeId: 'cyber', slot: 'wall', name: '吗喽便利贴墙', price: 80000, ratePerMinute: 50, note: '吗喽便利贴墙'},
  { id: 'cyber-floor', themeId: 'cyber', slot: 'floor', name: '防发疯拼接软垫', price: 140000, ratePerMinute: 75, note: '防发疯拼接软垫'},
  { id: 'cyber-bed', themeId: 'cyber', slot: 'bed', name: '工位行军折叠床', price: 200000, ratePerMinute: 95, note: '工位行军折叠床'},
  { id: 'cyber-decor', themeId: 'cyber', slot: 'decor', name: '电子木鱼功德柱', price: 260000, ratePerMinute: 120, note: '电子木鱼功德柱'},
  { id: 'cyber-lamp', themeId: 'cyber', slot: 'lamp', name: '禁止蕉绿香蕉灯', price: 300000, ratePerMinute: 145, note: '禁止蕉绿香蕉灯'},
  { id: 'cyber-major', themeId: 'cyber', slot: 'major', name: '全自动摸鱼工位舱', price: 420000, ratePerMinute: 165, note: '全自动摸鱼工位舱'},
  { id: 'bath-wall', themeId: 'bath', slot: 'wall', name: '复古搓澡瓷砖墙', price: 500000, ratePerMinute: 180, note: '复古搓澡瓷砖墙'},
  { id: 'bath-floor', themeId: 'bath', slot: 'floor', name: '防滑鹅卵石澡地', price: 850000, ratePerMinute: 270, note: '防滑鹅卵石澡地'},
  { id: 'bath-bed', themeId: 'bath', slot: 'bed', name: '东北大花热炕头', price: 1200000, ratePerMinute: 360, note: '东北大花热炕头'},
  { id: 'bath-decor', themeId: 'bath', slot: 'decor', name: '巨型枸杞保温杯', price: 1600000, ratePerMinute: 450, note: '巨型枸杞保温杯'},
  { id: 'bath-lamp', themeId: 'bath', slot: 'lamp', name: '浴霸四眼小太阳', price: 1850000, ratePerMinute: 520, note: '浴霸四眼小太阳'},
  { id: 'bath-major', themeId: 'bath', slot: 'major', name: '实木泡泡大澡盆', price: 2500000, ratePerMinute: 620, note: '实木泡泡大澡盆'},
  { id: 'abstract-wall', themeId: 'abstract', slot: 'wall', name: 'V我50星空墙', price: 3000000, ratePerMinute: 650, note: 'V我50星空墙'},
  { id: 'abstract-floor', themeId: 'abstract', slot: 'floor', name: '反重力云朵棋盘', price: 5200000, ratePerMinute: 1000, note: '反重力云朵棋盘'},
  { id: 'abstract-bed', themeId: 'abstract', slot: 'bed', name: '悬浮飞碟睡眠舱', price: 7400000, ratePerMinute: 1350, note: '悬浮飞碟睡眠舱'},
  { id: 'abstract-decor', themeId: 'abstract', slot: 'decor', name: '墨镜金香蕉雕塑', price: 9800000, ratePerMinute: 1700, note: '墨镜金香蕉雕塑'},
  { id: 'abstract-lamp', themeId: 'abstract', slot: 'lamp', name: '迪斯科炫彩灯球', price: 11600000, ratePerMinute: 2000, note: '迪斯科炫彩灯球'},
  { id: 'abstract-major', themeId: 'abstract', slot: 'major', name: '星际暴富印钞机', price: 15000000, ratePerMinute: 2300, note: '星际暴富印钞机'}
];
// Kept as an export alias for existing consumers; new saves use ownedItems/equipped.
export const FURNITURE = FURNITURE_ITEMS;
export const LEGACY_FURNITURE = {
  bed: { id: 'forest-bed'}, plant: { id: 'forest-decor'},
  lamp: { id: 'forest-lamp'}, sofa: { id: 'forest-major'},
  fridge: { id: 'mansion-major'}, arcade: { id: 'cat-major'}
};
export const SCRATCH_REWARDS = [
  { id: 'coins', name: '房东退押金 +¥188', amount: 188 },
  { id: 'fury', name: '猫爪暴走 10 秒', amount: 10 },
  { id: 'stamina', name: '续命体力 +1', amount: 1 },
  { id: 'baby', name: '领回一只奶猪', amount: 1 }
];

// Small Home surprises share one reward table across H5 and WeChat.
export const PARCEL_COOLDOWN_MS = 7_200_000;
export const PARCEL_STAGES_STEP = 2;
export const PARCEL_REWARDS = Object.freeze([
  { kind: 'coins', title: '摸鱼红包' },
  { kind: 'stamina', title: '元气补给' },
  { kind: 'baby', title: '奶猪来串门' },
  { kind: 'rent', title: '房租加餐' }
].map(Object.freeze));
export const DIARY_MIN_OFFLINE_MS = 600_000;
export const DIARY_TEMPLATES = Object.freeze([
  '{home}值班记录：{pig}把午睡算成加班，偷偷攒了¥{coins}。',
  '{pig}在{home}翻沙发，找到了¥{coins}，以及昨天的摸鱼计划。',
  '{home}今日会议：{pig}全票通过再睡五分钟，结余¥{coins}。',
  '{pig}给{home}的空气收了房租，居然收到了¥{coins}。',
  '{home}营业报告：{pig}负责可爱，私房钱负责长到¥{coins}。',
  '{pig}在{home}练习数羊，数着数着变成了¥{coins}。'
]);

// Cosmetic unlocks never affect weapon damage or earned coins.
export const WEAPON_SKINS = Object.freeze([
  { id: 'classic', name: '经典木锤', unlockType: 'free', unlockNeed: 0, note: '默认手绘武器' },
  { id: 'slipper', name: '魔法仙女棒', unlockType: 'album', unlockNeed: 3, note: '图鉴收集 3 种解锁' },
  { id: 'fish', name: '珍珠奶茶锤', unlockType: 'album', unlockNeed: 6, note: '图鉴收集 6 种解锁' },
  { id: 'pan', name: '彩虹棒棒糖', unlockType: 'stars', unlockNeed: 9, note: '累计 9 颗关卡星解锁' },
  { id: 'goldbrick', name: '暴富黄金砖', unlockType: 'album', unlockNeed: 10, note: '图鉴全收集解锁' }
].map(Object.freeze));
export const ALBUM_MILESTONES = Object.freeze([
  { count: 3, coins: 300, skinId: 'slipper', title: '图鉴 3/10' },
  { count: 6, coins: 1200, skinId: 'fish', title: '图鉴 6/10' },
  { count: 10, coins: 5000, skinId: 'goldbrick', title: '图鉴全满' }
].map(Object.freeze));
// Older saves and integrations can still supply the original boolean result.
export const resultWon = result => result === true || result?.won === true;
// Local-calendar rewards: no network clock or external assets required.
export const MEAL_SUBSIDIES = [
  { id: 'lunch', name: '午休补贴', startHour: 11, endHour: 14, stamina: 2, coins: 0, note: '11:00–14:00 领 +2 体力' },
  { id: 'offwork', name: '下班补贴', startHour: 17, endHour: 20, stamina: 2, coins: 0, note: '17:00–20:00 领 +2 体力' },
  { id: 'supper', name: '宵夜补贴', startHour: 20, endHour: 24, stamina: 2, coins: 188, note: '20:00–24:00 领 +2 体力 + ¥188' }
];
export const WANTED_BOUNTIES = [
  { id: 'boss', name: '卷款潜逃老板猪', tagline: '发薪日溜走，速来追债！', hp: 18, rewardMult: 2.2 },
  { id: 'v50', name: '周四V我50猪', tagline: '疯狂星期四，先砸为敬！', hp: 16, rewardMult: 2.0 },
  { id: 'landlord', name: '催租包租公猪', tagline: '拿着大串钥匙来收租啦！', hp: 20, rewardMult: 2.4 },
  { id: 'milktea', name: '深夜奶茶刺客猪', tagline: '一杯 ¥38，砸扁退差价！', hp: 16, rewardMult: 2.0 },
  { id: 'coupon', name: '满减凑单猪', tagline: '差 1 块满 300，气死个人！', hp: 18, rewardMult: 2.2 },
  { id: 'pie', name: '加班画饼猪', tagline: '明年给你涨薪？先吃我一锤！', hp: 20, rewardMult: 2.5 },
  { id: 'cart', name: '清空购物车猪', tagline: '月底零点冲动消费元凶！', hp: 18, rewardMult: 2.3 }
];
export const LEADERBOARD_RIVALS = [
  { id: 'wang', name: '攒钱买奶茶的小王', worth: 500, overtakeBonus: 88 },
  { id: 'li', name: '拒绝加班的老李', worth: 2000, overtakeBonus: 188 },
  { id: 'couponhero', name: '精打细算拼单侠', worth: 6000, overtakeBonus: 288 },
  { id: 'zhao', name: '全款买烤肠的赵哥', worth: 15000, overtakeBonus: 588 },
  { id: 'zhang', name: '已还清花呗的张总', worth: 50000, overtakeBonus: 1288 },
  { id: 'lin', name: '实现车厘子自由的林姐', worth: 150000, overtakeBonus: 2888 },
  { id: 'zhou', name: '买下楼下煎饼摊的周叔', worth: 500000, overtakeBonus: 5888 },
  { id: 'sun', name: '养了八只金猪的孙总', worth: 1500000, overtakeBonus: 12888 },
  { id: 'chen', name: '不看价格点外卖的陈董', worth: 5000000, overtakeBonus: 28888 },
  { id: 'liu', name: '包场洗浴中心的刘爷', worth: 10000000, overtakeBonus: 58888 },
  { id: 'wu', name: '买下整条涂鸦街的吴老板', worth: 25000000, overtakeBonus: 128888 },
  { id: 'ma', name: '月球买房的马总', worth: 50000000, overtakeBonus: 288888 }
];


// V23 previews remain separate from the playable economy and unlock tables.
export const STAGE_ENVIRONMENTS = Object.freeze({
  flicker: Object.freeze({ id: 'flicker', name: '忽明忽暗', tip: '灯光闪烁 · 留意暗处小猪' }),
  mist: Object.freeze({ id: 'mist', name: '阵风薄雾', tip: '薄雾飘动 · 敲击吹散视野' }),
  disco: Object.freeze({ id: 'disco', name: '霓虹节奏', tip: '灯光交替 · 紧跟节奏连砸' }),
  lowgrav: Object.freeze({ id: 'lowgrav', name: '低重力场', tip: '太空失重 · 小猪浮空弹跳' })
});
const ENVIRONMENT_STAGES = Object.freeze({4:'flicker',10:'flicker',16:'flicker',22:'flicker',8:'mist',15:'mist',20:'mist',5:'disco',9:'disco',17:'disco',21:'disco',12:'lowgrav',24:'lowgrav'});
export function environmentFor(stage) { return STAGE_ENVIRONMENTS[ENVIRONMENT_STAGES[stage]] || null; }
export const COMING_SOON_CHAPTER = Object.freeze({ title: '第 25–36 关（敬请期待）', subtitle: '奇幻宇宙篇 · 神秘新场景与机关施工中', stages: Object.freeze(['赛博猪城', '糖果云端', '恐龙公园', '海底龙宫', '黄金金字塔', '时空列车']) });
export const COMING_SOON_THEMES = Object.freeze([{ id: 'cyber_room', name: '赛博霓虹屋', note: '敬请期待' }, { id: 'cloud_room', name: '星际云端屋', note: '敬请期待' }].map(Object.freeze));
export const COMING_SOON_SKINS = Object.freeze([{ id: 'star_wand', name: '星月魔杖', note: '敬请期待' }, { id: 'koi_hammer', name: '锦鲤金锤', note: '敬请期待' }].map(Object.freeze));
